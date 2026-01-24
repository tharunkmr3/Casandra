"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  SortingState,
  ColumnSizingState,
  VisibilityState,
  RowSelectionState,
  ColumnOrderState,
  ColumnDef,
} from "@tanstack/react-table";
import { api, type Study, type StudyResponse } from "@/lib/api";
import { toast } from "sonner";

export interface QuestionInfo {
  taskId: string;
  taskLabel: string;
  questionId: string;
  questionText: string;
  questionType: string;
}

interface UseResponsesProps {
  study: Study;
}

export function useResponses({ study }: UseResponsesProps) {
  const [responses, setResponses] = useState<StudyResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isApprovingRewards, setIsApprovingRewards] = useState(false);
  const initialLoadDone = useRef(false);
  const [totalResponses, setTotalResponses] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [responseTypeFilter, setResponseTypeFilter] = useState<"all" | "participant" | "test">(() => {
    if (typeof window === "undefined") return "participant";
    try {
      const savedPrefs = localStorage.getItem(tablePrefsKey);
      if (savedPrefs) {
        const prefs = JSON.parse(savedPrefs);
        if (prefs.responseTypeFilter && ["all", "participant", "test"].includes(prefs.responseTypeFilter)) {
          return prefs.responseTypeFilter;
        }
      }
    } catch {
      // Ignore parsing errors
    }
    return "participant";
  });
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Table state
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [tablePrefsLoaded, setTablePrefsLoaded] = useState(false);

  const tablePrefsKey = `responses-table-prefs-${study.id}`;

  // Fetch responses and task flow
  const fetchData = useCallback(async () => {
    if (!initialLoadDone.current) {
      setIsLoading(true);
    } else {
      setIsSearching(true);
    }

    try {
      const [responsesRes, taskFlowRes] = await Promise.all([
        api.getStudyResponses(study.id, {
          page,
          limit: pageSize,
          status: statusFilter !== "all" ? statusFilter : undefined,
          search: searchQuery || undefined,
          is_preview: responseTypeFilter === "test" ? true : responseTypeFilter === "participant" ? false : undefined,
        }),
        api.getTaskFlow(study.id),
      ]);

      if (responsesRes.success && responsesRes.data) {
        setResponses(responsesRes.data.items);
        setTotalResponses(responsesRes.data.total);
      }

      if (taskFlowRes.success && taskFlowRes.data) {
        const extractedQuestions: QuestionInfo[] = [];
        const flowNodes = taskFlowRes.data.nodes
          .filter((n) => n.type === "flowNode")
          .sort((a, b) => a.position.x - b.position.x);

        flowNodes.forEach((node) => {
          const nodeData = node.data as {
            label: string;
            layout?: "form" | "split" | "media";
            questions?: Array<{ id: string; text: string; type: string }>;
          };
          // Skip fullwidth slides - they don't show questions in responses
          if (nodeData.layout === "media") {
            return;
          }
          if (nodeData.questions && nodeData.questions.length > 0) {
            nodeData.questions.forEach((q) => {
              extractedQuestions.push({
                taskId: node.id,
                taskLabel: nodeData.label || "Untitled Task",
                questionId: q.id,
                questionText: q.text,
                questionType: q.type,
              });
            });
          }
        });
        setQuestions(extractedQuestions);
      }

      initialLoadDone.current = true;
    } catch {
      // Error handling
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  }, [study.id, page, pageSize, statusFilter, searchQuery, responseTypeFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle search input with debounce
  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      setSearchQuery(value);
      setPage(1);
    }, 300);
  }, []);

  // Handle status filter change
  const handleStatusChange = useCallback((status: string) => {
    setStatusFilter(status);
    setPage(1);
  }, []);

  // Handle response type filter change
  const handleResponseTypeChange = useCallback((type: "all" | "participant" | "test") => {
    setResponseTypeFilter(type);
    setPage(1);
  }, []);

  // Handle bulk delete
  const handleBulkDelete = useCallback(async () => {
    const selectedResponses = Object.keys(rowSelection)
      .map((index) => responses[parseInt(index)])
      .filter(Boolean);

    // Separate responses with rewards (cannot delete) from those without
    const deletableResponses = selectedResponses.filter(
      (r) => !r.reward_status || r.reward_status === "none"
    );
    const protectedResponses = selectedResponses.filter(
      (r) => r.reward_status && r.reward_status !== "none"
    );

    // Show warning if some responses cannot be deleted
    if (protectedResponses.length > 0 && deletableResponses.length === 0) {
      toast.error(
        "Cannot delete responses with rewards. Rewards are immutable financial transactions."
      );
      return;
    }

    if (protectedResponses.length > 0) {
      toast.warning(
        `${protectedResponses.length} response(s) with rewards cannot be deleted. Deleting ${deletableResponses.length} other response(s).`
      );
    }

    // Delete only the responses without rewards
    for (const response of deletableResponses) {
      await api.deleteStudyResponse(study.id, response.id);
    }

    if (deletableResponses.length > 0) {
      toast.success(`${deletableResponses.length} response(s) deleted successfully.`);
    }

    setRowSelection({});
    fetchData();
  }, [rowSelection, responses, study.id, fetchData]);

  // Handle approve rewards
  const handleApproveRewards = useCallback(async () => {
    const selectedIds = Object.keys(rowSelection)
      .map((index) => responses[parseInt(index)]?.id)
      .filter(Boolean);

    // Filter to only responses with "locked" reward status
    const pendingRewardIds = selectedIds.filter((id) => {
      const response = responses.find((r) => r.id === id);
      return response?.reward_status === "locked";
    });

    if (pendingRewardIds.length === 0) return;

    setIsApprovingRewards(true);
    try {
      await api.approveRewards(study.id, pendingRewardIds);
      setRowSelection({});
      fetchData();
    } catch {
      // Error handling
    } finally {
      setIsApprovingRewards(false);
    }
  }, [rowSelection, responses, study.id, fetchData]);

  // Check if selected rows have pending rewards
  const selectedHavePendingRewards = Object.keys(rowSelection).some((index) => {
    const response = responses[parseInt(index)];
    return response?.reward_status === "locked";
  });

  // Check if any selected responses have rewards (non-deletable)
  const selectedHaveRewards = Object.keys(rowSelection).some((index) => {
    const response = responses[parseInt(index)];
    return response?.reward_status && response.reward_status !== "none";
  });

  // Check if all selected responses have rewards (all non-deletable)
  const allSelectedHaveRewards = Object.keys(rowSelection).length > 0 &&
    Object.keys(rowSelection).every((index) => {
      const response = responses[parseInt(index)];
      return response?.reward_status && response.reward_status !== "none";
    });

  // Load table preferences
  const loadTablePrefs = useCallback(
    <T,>(columns: ColumnDef<T>[]) => {
      if (columns.length === 0) return;

      try {
        const savedPrefs = localStorage.getItem(tablePrefsKey);
        if (savedPrefs) {
          const prefs = JSON.parse(savedPrefs);
          if (prefs.columnSizing) setColumnSizing(prefs.columnSizing);
          if (prefs.columnVisibility) setColumnVisibility(prefs.columnVisibility);
          if (prefs.columnOrder && prefs.columnOrder.length > 0) {
            const currentColumnIds = columns.map((c) => c.id as string);
            const validSavedOrder = prefs.columnOrder.filter((id: string) =>
              currentColumnIds.includes(id)
            );
            const newColumns = currentColumnIds.filter(
              (id) => !prefs.columnOrder.includes(id)
            );

            const mergedOrder = [...validSavedOrder, ...newColumns];
            const rowNumberIndex = mergedOrder.indexOf("rowNumber");
            if (rowNumberIndex > 0) {
              mergedOrder.splice(rowNumberIndex, 1);
              mergedOrder.unshift("rowNumber");
            }
            setColumnOrder(mergedOrder);
          } else {
            setDefaultColumnOrder(columns);
          }
        } else {
          setDefaultColumnOrder(columns);
        }
      } catch {
        setDefaultColumnOrder(columns);
      }
      setTablePrefsLoaded(true);
    },
    [tablePrefsKey]
  );

  const setDefaultColumnOrder = <T,>(columns: ColumnDef<T>[]) => {
    if (columns.length === 0) return;
    const newOrder = columns.map((c) => c.id as string);
    const rowNumberIndex = newOrder.indexOf("rowNumber");
    if (rowNumberIndex > 0) {
      newOrder.splice(rowNumberIndex, 1);
      newOrder.unshift("rowNumber");
    }
    setColumnOrder(newOrder);
  };

  // Save table preferences
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!tablePrefsLoaded) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      const prefs = { columnSizing, columnVisibility, columnOrder, responseTypeFilter };
      localStorage.setItem(tablePrefsKey, JSON.stringify(prefs));
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [columnSizing, columnVisibility, columnOrder, responseTypeFilter, tablePrefsKey, tablePrefsLoaded]);

  return {
    // Data
    responses,
    questions,
    totalResponses,
    isLoading,
    isSearching,
    isApprovingRewards,
    // Pagination
    page,
    pageSize,
    setPage,
    setPageSize,
    totalPages: Math.ceil(totalResponses / pageSize),
    // Search & Filter
    searchInput,
    statusFilter,
    responseTypeFilter,
    handleSearchChange,
    handleStatusChange,
    handleResponseTypeChange,
    // Table state
    sorting,
    setSorting,
    columnSizing,
    setColumnSizing,
    columnVisibility,
    setColumnVisibility,
    rowSelection,
    setRowSelection,
    columnOrder,
    setColumnOrder,
    tablePrefsLoaded,
    loadTablePrefs,
    // Computed
    selectedHavePendingRewards,
    selectedHaveRewards,
    allSelectedHaveRewards,
    // Actions
    fetchData,
    handleBulkDelete,
    handleApproveRewards,
  };
}
