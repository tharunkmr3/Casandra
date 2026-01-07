"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  ColumnDef,
  SortingState,
  ColumnSizingState,
  VisibilityState,
  RowSelectionState,
  ColumnOrderState,
} from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  UserIcon,
  Search01Icon,
  ArrowUp01Icon,
  ArrowDown01Icon,
  Delete02Icon,
  Download01Icon,
  Settings01Icon,
  ArrowLeft01Icon,
  Cancel01Icon,
  RefreshIcon,
  SidebarRight01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmptyState } from "@/components/shared";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { api, type Study, type StudyResponse } from "@/lib/api";

// Generate response data for the chart based on study data
function generateResponseData(study: Study) {
  const createdDate = new Date(study.created_at);
  const today = new Date();
  const daysDiff = Math.max(1, Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)));
  const totalResponses = study.total_responses || 0;
  
  const data = [];
  let cumulative = 0;
  
  for (let i = 0; i <= Math.min(daysDiff, 30); i++) {
    const date = new Date(createdDate);
    date.setDate(date.getDate() + i);
    
    if (i < daysDiff && totalResponses > 0) {
      const progress = i / daysDiff;
      cumulative = Math.round(totalResponses * Math.pow(progress, 0.7));
    } else if (i === daysDiff) {
      cumulative = totalResponses;
    }
    
    data.push({
      date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      responses: cumulative,
    });
  }
  
  return data;
}

interface ResponsesTabProps {
  study: Study;
}

// Question info extracted from task flow
interface QuestionInfo {
  taskId: string;
  taskLabel: string;
  questionId: string;
  questionText: string;
  questionType: string;
}

export function ResponsesTab({ study }: ResponsesTabProps) {
  const [responses, setResponses] = useState<StudyResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const initialLoadDone = useRef(false);
  const [totalResponses, setTotalResponses] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [panelWidth, setPanelWidth] = useState(320);
  const isResizing = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  
  const chartData = useMemo(() => generateResponseData(study), [study]);
  
  // Panel resize handlers
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing.current || !panelRef.current) return;
    const containerRect = panelRef.current.parentElement?.getBoundingClientRect();
    if (!containerRect) return;
    const newWidth = containerRect.right - e.clientX;
    setPanelWidth(Math.min(Math.max(280, newWidth), 500)); // min 280, max 500
  }, []);
  
  const handleMouseUp = useCallback(() => {
    isResizing.current = false;
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);
  
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    isResizing.current = true;
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    e.preventDefault();
  }, [handleMouseMove, handleMouseUp]);

  // Table state
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [tablePrefsLoaded, setTablePrefsLoaded] = useState(false);

  // Storage key for table preferences
  const tablePrefsKey = `responses-table-prefs-${study.id}`;

  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Fetch responses and task flow
  const fetchData = useCallback(async () => {
    // Only show skeleton on initial load, use subtle indicator for search/filter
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
        }),
        api.getTaskFlow(study.id),
      ]);

      if (responsesRes.success && responsesRes.data) {
        setResponses(responsesRes.data.items);
        setTotalResponses(responsesRes.data.total);
      }

      if (taskFlowRes.success && taskFlowRes.data) {
        // Extract questions from task flow
        const extractedQuestions: QuestionInfo[] = [];
        const flowNodes = taskFlowRes.data.nodes
          .filter((n) => n.type === "flowNode")
          .sort((a, b) => a.position.x - b.position.x);

        flowNodes.forEach((node) => {
          const nodeData = node.data as {
            label: string;
            questions?: Array<{ id: string; text: string; type: string }>;
          };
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
  }, [study.id, page, pageSize, statusFilter, searchQuery]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);


  // Format helpers
  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "—";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (dateStr: string | null) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  // Get display name for response
  const getDisplayName = (response: StudyResponse) => {
    if (response.tester?.full_name) return response.tester.full_name;
    if (response.tester?.first_name || response.tester?.last_name) {
      return `${response.tester.first_name || ""} ${response.tester.last_name || ""}`.trim();
    }
    if (response.participant_name) return response.participant_name;
    if (response.tester?.email) return response.tester.email;
    if (response.participant_email) return response.participant_email;
    return "Anonymous";
  };

  // Get answer for a question
  const getAnswer = (response: StudyResponse, taskId: string, questionId: string) => {
    const taskAnswers = response.answers?.[taskId];
    if (!taskAnswers) return null;
    const answer = taskAnswers[questionId];
    if (!answer) return null;

    const { value, type } = answer;
    if (type === "rating") return `★ ${value}`;
    if (type === "choice" && Array.isArray(value)) return value.join(", ");
    return String(value);
  };

  // Define columns
  const columns = useMemo<ColumnDef<StudyResponse>[]>(() => {
    const baseColumns: ColumnDef<StudyResponse>[] = [
      // Row number column with checkbox
      {
        id: "rowNumber",
        size: 48,
        minSize: 48,
        maxSize: 48,
        enableResizing: false,
        header: ({ table }) => (
          <div className="flex items-center justify-center w-full">
            <Checkbox
              checked={
                table.getIsAllPageRowsSelected() ||
                (table.getIsSomePageRowsSelected() && "indeterminate")
              }
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
              aria-label="Select all"
              className="cursor-pointer"
            />
          </div>
        ),
        cell: ({ row }) => {
          const rowIndex = row.index + 1;
          const isSelected = row.getIsSelected();
          return (
            <div className="flex items-center justify-center relative">
              <span className={cn(
                "text-xs text-muted-foreground/50 tabular-nums transition-opacity",
                "group-hover:opacity-0",
                isSelected && "opacity-0"
              )}>
                {rowIndex}
              </span>
              <Checkbox
                checked={isSelected}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
                className={cn(
                  "cursor-pointer absolute transition-opacity",
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                )}
              />
            </div>
          );
        },
      },
      // Participant column - primary column with bright text
      {
        id: "participant",
        accessorFn: (row) => getDisplayName(row),
        header: "Name",
        size: 220,
        minSize: 150,
        cell: ({ row }) => {
          const response = row.original;
          const name = getDisplayName(response);
          return (
            <span className="text-[13px] text-foreground font-normal truncate">
              {name}
            </span>
          );
        },
      },
      // Status column - soft pastel badges like Airtable
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        size: 110,
        minSize: 90,
        cell: ({ row }) => {
          const status = row.original.status;
          // Soft pastel colors inspired by Airtable
          const statusConfig = {
            completed: { 
              bg: "bg-[#d1fae5] dark:bg-emerald-900/40", 
              text: "text-[#065f46] dark:text-emerald-300", 
              label: "Complete" 
            },
            in_progress: { 
              bg: "bg-[#fef3c7] dark:bg-amber-900/40", 
              text: "text-[#92400e] dark:text-amber-300", 
              label: "In Progress" 
            },
            abandoned: { 
              bg: "bg-[#fee2e2] dark:bg-red-900/40", 
              text: "text-[#991b1b] dark:text-red-300", 
              label: "Abandoned" 
            },
          };
          const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.abandoned;
          return (
            <span className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium",
              config.bg, 
              config.text
            )}>
              {config.label}
            </span>
          );
        },
      },
      // Duration column
      {
        id: "duration",
        accessorKey: "time_spent",
        header: "Duration",
        size: 90,
        minSize: 80,
        cell: ({ row }) => (
          <span className="text-[13px] text-foreground/70 tabular-nums">
            {formatDuration(row.original.time_spent)}
          </span>
        ),
      },
      // Date column
      {
        id: "completed_at",
        accessorKey: "completed_at",
        header: "Completed",
        size: 200,
        minSize: 180,
        cell: ({ row }) => {
          const date = row.original.completed_at || row.original.created_at;
          return (
            <span className="text-[13px] text-foreground/70 whitespace-nowrap">
              {formatDate(date)} · {formatTime(date)}
            </span>
          );
        },
      },
    ];

    // Add interview availability column if enabled
    if (study.ask_for_availability) {
      baseColumns.push({
        id: "interview_availability",
        accessorKey: "interview_interested",
        header: "Availability for Interview",
        size: 200,
        minSize: 150,
        cell: ({ row }) => {
          const interested = row.original.interview_interested;
          const availability = row.original.interview_availability;

          // Not answered
          if (interested === null || interested === undefined) {
            return <span className="text-muted-foreground/40">—</span>;
          }

          // Not interested
          if (!interested) {
            return (
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-muted text-muted-foreground">
                No
              </span>
            );
          }

          // Interested but no dates
          if (!availability || availability.length === 0) {
            return (
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#dbeafe] dark:bg-blue-900/40 text-[#1e40af] dark:text-blue-300">
                Yes
              </span>
            );
          }

          // Has dates - show them as tags
          return (
            <div className="flex flex-wrap gap-1">
              {availability.slice(0, 3).map((slot, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#dbeafe] dark:bg-blue-900/40 text-[#1e40af] dark:text-blue-300"
                >
                  {new Date(slot.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  {slot.time && ` ${slot.time}`}
                </span>
              ))}
              {availability.length > 3 && (
                <span className="text-[11px] text-muted-foreground">
                  +{availability.length - 3}
                </span>
              )}
            </div>
          );
        },
      });
    }

    // Soft pastel color palette for answer badges (inspired by Airtable)
    const answerColors = [
      { bg: "bg-[#dbeafe] dark:bg-blue-900/40", text: "text-[#1e40af] dark:text-blue-300" },
      { bg: "bg-[#f3e8ff] dark:bg-purple-900/40", text: "text-[#6b21a8] dark:text-purple-300" },
      { bg: "bg-[#fce7f3] dark:bg-pink-900/40", text: "text-[#9d174d] dark:text-pink-300" },
      { bg: "bg-[#ccfbf1] dark:bg-teal-900/40", text: "text-[#115e59] dark:text-teal-300" },
      { bg: "bg-[#fef3c7] dark:bg-amber-900/40", text: "text-[#92400e] dark:text-amber-300" },
    ];

    // Add question columns dynamically
    const questionColumns: ColumnDef<StudyResponse>[] = questions.map((q, qIndex) => ({
      id: `q_${q.questionId}`,
      accessorFn: (row) => getAnswer(row, q.taskId, q.questionId),
      header: () => (
        <div className="min-w-0">
          <p className="text-[10px] text-muted-foreground/60 truncate uppercase tracking-wider">{q.taskLabel}</p>
          <p className="font-medium truncate text-xs text-muted-foreground">{q.questionText}</p>
        </div>
      ),
      size: 180,
      minSize: 120,
      cell: ({ row }) => {
        const answer = getAnswer(row.original, q.taskId, q.questionId);
        if (!answer) return <span className="text-muted-foreground/40">—</span>;
        
        // Rating gets special yellow/amber badge
        if (q.questionType === "rating") {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#fef3c7] dark:bg-amber-900/40 text-[#92400e] dark:text-amber-300">
              {answer}
            </span>
          );
        }

        // Choice answers get colored badges
        if (q.questionType === "choice") {
          const colorIndex = qIndex % answerColors.length;
          const color = answerColors[colorIndex];
          return (
            <span className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium",
              color.bg,
              color.text
            )}>
              {answer}
            </span>
          );
        }
        
        // Text answers
        return (
          <p className="text-[13px] text-foreground/70 truncate" title={answer}>
            {answer}
          </p>
        );
      },
    }));

    return [...baseColumns, ...questionColumns];
  }, [questions, study.ask_for_availability]);

  // Helper to set default column order
  const setDefaultColumnOrder = useCallback(() => {
    if (columns.length === 0) return;
    const newOrder = columns.map((c) => c.id as string);
    // Ensure rowNumber is always first
    const rowNumberIndex = newOrder.indexOf("rowNumber");
    if (rowNumberIndex > 0) {
      newOrder.splice(rowNumberIndex, 1);
      newOrder.unshift("rowNumber");
    }
    setColumnOrder(newOrder);
  }, [columns]);

  // Load table preferences from localStorage on mount
  useEffect(() => {
    if (columns.length === 0) return;
    
    try {
      const savedPrefs = localStorage.getItem(tablePrefsKey);
      if (savedPrefs) {
        const prefs = JSON.parse(savedPrefs);
        if (prefs.columnSizing) setColumnSizing(prefs.columnSizing);
        if (prefs.columnVisibility) setColumnVisibility(prefs.columnVisibility);
        if (prefs.columnOrder && prefs.columnOrder.length > 0) {
          // Merge saved order with current columns (handle new/removed columns)
          const currentColumnIds = columns.map((c) => c.id as string);
          const validSavedOrder = prefs.columnOrder.filter((id: string) => currentColumnIds.includes(id));
          const newColumns = currentColumnIds.filter((id) => !prefs.columnOrder.includes(id));
          
          // Ensure rowNumber is first
          const mergedOrder = [...validSavedOrder, ...newColumns];
          const rowNumberIndex = mergedOrder.indexOf("rowNumber");
          if (rowNumberIndex > 0) {
            mergedOrder.splice(rowNumberIndex, 1);
            mergedOrder.unshift("rowNumber");
          }
          setColumnOrder(mergedOrder);
        } else {
          // No saved order, set default
          setDefaultColumnOrder();
        }
      } else {
        // No saved prefs, set default order
        setDefaultColumnOrder();
      }
    } catch {
      setDefaultColumnOrder();
    }
    setTablePrefsLoaded(true);
  }, [columns, tablePrefsKey, setDefaultColumnOrder]);

  // Auto-save table preferences when they change
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  useEffect(() => {
    if (!tablePrefsLoaded) return;
    
    // Debounce save to avoid too many writes
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(() => {
      const prefs = {
        columnSizing,
        columnVisibility,
        columnOrder,
      };
      localStorage.setItem(tablePrefsKey, JSON.stringify(prefs));
    }, 500);
    
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [columnSizing, columnVisibility, columnOrder, tablePrefsKey, tablePrefsLoaded]);

  // Initialize table
  const table = useReactTable({
    data: responses,
    columns,
    state: {
      sorting,
      columnSizing,
      columnVisibility,
      rowSelection,
      columnOrder,
    },
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    onSortingChange: setSorting,
    onColumnSizingChange: setColumnSizing,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onColumnOrderChange: setColumnOrder,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    pageCount: Math.ceil(totalResponses / pageSize),
  });

  // Handle bulk delete
  const handleBulkDelete = async () => {
    const selectedIds = Object.keys(rowSelection).map(
      (index) => responses[parseInt(index)]?.id
    ).filter(Boolean);
    
    for (const id of selectedIds) {
      await api.deleteStudyResponse(study.id, id);
    }
    setRowSelection({});
    fetchData();
  };

  // Export to CSV
  const handleExport = () => {
    const headers = ["Participant", "Email", "Status", "Duration", "Completed At"];
    questions.forEach((q) => headers.push(`${q.taskLabel}: ${q.questionText}`));

    const rows = responses.map((response) => {
      const row = [
        getDisplayName(response),
        response.tester?.email || response.participant_email || "",
        response.status,
        formatDuration(response.time_spent),
        response.completed_at || response.created_at,
      ];
      questions.forEach((q) => {
        row.push(getAnswer(response, q.taskId, q.questionId) || "");
      });
      return row;
    });

    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${study.name}-responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedCount = Object.keys(rowSelection).length;
  const totalPages = Math.ceil(totalResponses / pageSize);

  if (isLoading && responses.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-4 border-b-[0.5px] border-border flex items-center gap-3">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-9 w-32" />
        </div>
        <div className="flex-1 p-4">
          <Skeleton className="h-12 w-full mb-2" />
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-14 w-full mb-1" />
          ))}
        </div>
      </div>
    );
  }

  const hasResponses = responses.length > 0 || searchInput || statusFilter !== "all";

  return (
    <div className="h-full w-full flex overflow-hidden overscroll-contain min-w-0">
      {/* Left side: Toolbar + Table */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Toolbar */}
        <div className="shrink-0 h-12 px-3 border-b-[0.5px] border-border bg-background flex items-center gap-3">
        {/* Search */}
        <div className="relative flex items-center bg-foreground/10 rounded-sm px-2 py-1 min-w-[180px]">
          <HugeiconsIcon
            icon={Search01Icon}
            size={14}
            className="text-muted-foreground shrink-0"
          />
          <input
            type="text"
            placeholder="Search participants..."
            value={searchInput}
            onChange={(e) => {
              const value = e.target.value;
              setSearchInput(value);
              
              // Debounce the actual search query
              if (searchDebounceRef.current) {
                clearTimeout(searchDebounceRef.current);
              }
              searchDebounceRef.current = setTimeout(() => {
                setSearchQuery(value);
                setPage(1);
              }, 300);
            }}
            className="bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground ml-1.5 w-full"
          />
        </div>

        {/* Tab-style status filter */}
        <div className="flex items-center">
          {[
            { value: "all", label: "All status" },
            { value: "completed", label: "Completed" },
            { value: "in_progress", label: "In Progress" },
            { value: "abandoned", label: "Abandoned" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
            setPage(1);
          }}
              className={cn(
                "px-3 py-1 text-xs rounded-sm transition-colors cursor-pointer animate-in fade-in-0 zoom-in-95",
                statusFilter === tab.value
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Selected actions */}
        {selectedCount > 0 && (
          <div className="flex items-center gap-2 px-2 py-1 bg-muted rounded-lg">
            <span className="text-sm font-medium">{selectedCount} selected</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-destructive hover:text-destructive cursor-pointer"
              onClick={handleBulkDelete}
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-1" />
              Delete
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 cursor-pointer"
              onClick={() => setRowSelection({})}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} />
            </Button>
          </div>
        )}

        <div className="flex-1" />

        {/* Right side actions */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {totalResponses} {totalResponses === 1 ? "response" : "responses"}
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={() => fetchData()}
              >
                <HugeiconsIcon icon={RefreshIcon} size={18} className={isLoading || isSearching ? "animate-spin" : ""} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh</TooltipContent>
          </Tooltip>

          {hasResponses && (
            <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={handleExport}
              >
                <HugeiconsIcon icon={Download01Icon} size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Export CSV</TooltipContent>
          </Tooltip>

          {/* Column visibility */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 cursor-pointer">
                <HugeiconsIcon icon={Settings01Icon} size={18} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 max-h-80 overflow-auto">
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  const headerContent = column.columnDef.header;
                  let displayName = column.id;
                  
                  if (typeof headerContent === "string") {
                    displayName = headerContent;
                  } else if (column.id.startsWith("q_")) {
                    const q = questions.find((q) => `q_${q.questionId}` === column.id);
                    displayName = q ? q.questionText : column.id;
                  }
                  
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="cursor-pointer capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    >
                      <span className="truncate">{displayName}</span>
                    </DropdownMenuCheckboxItem>
                  );
                })}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Stats panel toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isPanelOpen ? "secondary" : "ghost"}
                size="icon"
                className="size-8 cursor-pointer"
                onClick={() => setIsPanelOpen(!isPanelOpen)}
              >
                <HugeiconsIcon icon={SidebarRight01Icon} size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Statistics Panel</TooltipContent>
          </Tooltip>
            </>
          )}
        </div>
        </div>

        {/* Table container */}
        <div ref={tableContainerRef} className="flex-1 overflow-auto overscroll-contain min-w-0">
          {responses.length === 0 && !isSearching && !searchInput && statusFilter === "all" ? (
            <div className="flex items-center justify-center h-full p-8">
              <EmptyState
                icon={UserIcon}
                title="No responses yet"
                description="Responses will appear here when participants complete your study."
              />
            </div>
          ) : responses.length === 0 && !isSearching && (searchInput || statusFilter !== "all") ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-center">
                <HugeiconsIcon icon={Search01Icon} size={32} className="mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No responses match your filters</p>
              </div>
            </div>
          ) : (
          <table
            className="w-full border-collapse"
            style={{ minWidth: table.getTotalSize() }}
          >
            <thead className="sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="group">
                  {headerGroup.headers.map((header, headerIndex) => {
                    const canSort = header.column.getCanSort();
                    const isSorted = header.column.getIsSorted();
                    const isLastHeader = headerIndex === headerGroup.headers.length - 1;
                    const isFirstColumn = header.column.id === "rowNumber";
                    
                    return (
                      <th
                        key={header.id}
                        className={cn(
                          "relative text-left text-xs font-medium text-muted-foreground",
                            "py-2",
                            isFirstColumn ? "px-0" : "px-3",
                            "border-b border-border",
                            !isLastHeader && "border-r border-border/60",
                          isFirstColumn 
                              ? "sticky left-0 z-20 bg-background shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]" 
                            : "bg-muted/20 dark:bg-muted/10",
                          canSort && "cursor-pointer select-none hover:bg-muted/40"
                        )}
                        style={{ width: header.getSize() }}
                        onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      >
                        <div className="flex items-center gap-1">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort && isSorted && (
                            <HugeiconsIcon
                              icon={isSorted === "asc" ? ArrowUp01Icon : ArrowDown01Icon}
                              size={12}
                              className="text-foreground"
                            />
                          )}
                        </div>
                        {/* Resize handle */}
                        {header.column.getCanResize() && (
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            onDoubleClick={() => header.column.resetSize()}
                            className={cn(
                              "absolute right-0 top-0 h-full w-[3px] cursor-col-resize select-none touch-none",
                              "hover:bg-primary/50",
                              header.column.getIsResizing() && "bg-primary"
                            )}
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => {
                const visibleCells = row.getVisibleCells();
                const isSelected = row.getIsSelected();
                return (
                  <tr
                    key={row.id}
                    className={cn(
                      "group transition-colors",
                        "border-b border-border/60",
                      isSelected 
                        ? "bg-blue-50/50 dark:bg-blue-950/20" 
                        : "bg-background hover:bg-muted/20"
                    )}
                  >
                    {visibleCells.map((cell, cellIndex) => {
                      const isFirstColumn = cell.column.id === "rowNumber";
                      const isLastColumn = cellIndex === visibleCells.length - 1;
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                              "py-2",
                              isFirstColumn ? "px-0" : "px-3",
                              !isLastColumn && "border-r border-border/50",
                              isFirstColumn && "sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                              isFirstColumn && isSelected && "bg-blue-50 dark:bg-blue-950/30",
                              isFirstColumn && !isSelected && "bg-background group-hover:bg-muted/30"
                          )}
                          style={{ width: cell.column.getSize() }}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="shrink-0 p-3 border-t-[0.5px] border-border bg-background flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Rows per page:</span>
              <Select
                value={pageSize.toString()}
                onValueChange={(v) => {
                  setPageSize(parseInt(v));
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-16 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0 cursor-pointer"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0 cursor-pointer"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Statistics Panel */}
      <div 
        ref={panelRef}
        className={cn(
          "shrink-0 border-l border-border bg-background overflow-hidden text-[13px] relative transition-[width,opacity] duration-300 ease-out flex flex-col",
          isPanelOpen ? "opacity-100" : "opacity-0 pointer-events-none",
          !isPanelOpen && "border-l-0"
        )}
        style={{ width: isPanelOpen ? panelWidth : 0 }}
      >
        {/* Resize handle */}
        <div
          onMouseDown={handleMouseDown}
          className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50 transition-colors z-10"
        />
        
        {/* Panel Header */}
        <div 
          className={cn(
            "shrink-0 h-12 px-5 border-b-[0.5px] border-border bg-background flex items-center justify-between transition-opacity duration-300 ease-out",
            isPanelOpen ? "opacity-100" : "opacity-0"
          )}
          style={{ width: panelWidth }}
        >
          <h2 className="text-sm font-semibold">Statistics</h2>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 cursor-pointer"
            onClick={() => setIsPanelOpen(false)}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={14} />
          </Button>
        </div>
        
        {/* Panel Content */}
        <div 
          className={cn(
            "flex-1 p-5 space-y-8 overflow-y-auto transition-opacity duration-300 ease-out",
            isPanelOpen ? "opacity-100" : "opacity-0"
          )}
          style={{ width: panelWidth }}
        >
          {/* Progress Section */}
          <section>
            <div className="mb-2 pb-3">
              <h2 className="text-base font-semibold">Progress</h2>
            </div>
            <Separator className="mb-5" />
                
                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-4 mb-5">
                  <div>
                    <p className="text-muted-foreground mb-1">Responses</p>
                    <p className="text-xl font-semibold">{study.total_responses || 0}</p>
                  </div>
                  
                  <div>
                    <p className="text-muted-foreground mb-1">Target</p>
                    <p className="text-xl font-semibold">{study.target_responses || "—"}</p>
                  </div>
                  
                  <div>
                    <p className="text-muted-foreground mb-1">Done</p>
                    <p className="text-xl font-semibold">
                      {study.target_responses 
                        ? `${Math.min(100, Math.round((study.total_responses / study.target_responses) * 100))}%`
                        : "—"}
                    </p>
                  </div>
                </div>

                {/* Response Chart */}
                <div>
                  <p className="text-muted-foreground mb-3">Response Growth</p>
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="panelResponseGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis 
                          dataKey="date" 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "#9ca3af" }}
                          interval="preserveStartEnd"
                          ticks={chartData.length > 1 ? [chartData[0].date, chartData[chartData.length - 1].date] : undefined}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#222222",
                            border: "none",
                            borderRadius: "8px",
                            fontSize: "12px",
                          }}
                          labelStyle={{ color: "#d1d5db" }}
                          itemStyle={{ color: "#93c5fd" }}
                          cursor={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="responses"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          fill="url(#panelResponseGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              {/* Performance Section */}
              <section>
                <div className="mb-2 pb-3">
                  <h2 className="text-base font-semibold">Performance</h2>
                </div>
                <Separator className="mb-5" />
                
                <div className="space-y-3">
                  <div className="flex items-center py-1.5">
                    <span className="text-muted-foreground w-36 shrink-0">Avg. Time</span>
                    <span className="font-medium">
                      {study.average_completion_time
                        ? `${Math.round(study.average_completion_time / 60)} min`
                        : "—"}
                    </span>
                  </div>
                  
                  <div className="flex items-center py-1.5">
                    <span className="text-muted-foreground w-36 shrink-0">Completion</span>
                    <span className="font-medium">
                      {study.target_responses 
                        ? `${Math.min(100, Math.round((study.total_responses / study.target_responses) * 100))}%`
                        : "—"}
                    </span>
                  </div>
                  
                  <div className="flex items-center py-1.5">
                    <span className="text-muted-foreground w-36 shrink-0">Days Active</span>
                    <span className="font-medium">
                      {Math.ceil((new Date().getTime() - new Date(study.created_at).getTime()) / (1000 * 60 * 60 * 24))}
                    </span>
                  </div>
                </div>
            </section>

            {/* Timeline Section */}
            <section>
              <div className="mb-2 pb-3">
                <h2 className="text-base font-semibold">Timeline</h2>
              </div>
              <Separator className="mb-5" />
              
              <div className="space-y-3">
                <div className="flex items-center py-1.5">
                  <span className="text-muted-foreground w-36 shrink-0">Started</span>
                  <span className="font-medium">
                    {study.status === "draft" 
                      ? "Not started" 
                      : new Date(study.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>
                
                <div className="flex items-center py-1.5">
                  <span className="text-muted-foreground w-36 shrink-0">End Date</span>
                  <span className="font-medium">
                    {study.end_date 
                      ? new Date(study.end_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                      : "—"}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
    </div>
  );
}
