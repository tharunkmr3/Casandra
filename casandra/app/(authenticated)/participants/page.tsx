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
} from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Search01Icon,
  UserGroupIcon,
  ArrowUp01Icon,
  ArrowDown01Icon,
  Delete02Icon,
  Download01Icon,
  Settings01Icon,
  Cancel01Icon,
  RefreshIcon,
  CircleArrowUp02Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmptyState } from "@/components/shared";
import { api, type Participant, type TesterGroup, type ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AddParticipantPanel, ManageColumnsDialog, ImportDialog } from "@/components/participants";

// Extended participant type with additional fields
interface ExtendedParticipant extends Participant {
  linked_products_count?: number;
  _rowNumber?: number;
}

// Editable cell component
function EditableCell({
  value: initialValue,
  onSave,
  type = "text",
  options,
  placeholder,
}: {
  value: string | number | null;
  onSave: (value: string) => void;
  type?: "text" | "select" | "number" | "date" | "boolean";
  options?: { value: string; label: string }[];
  placeholder?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(String(initialValue || ""));
  const inputRef = useRef<HTMLInputElement>(null);

  const startEditing = () => {
    setValue(String(initialValue || ""));
    setIsEditing(true);
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    setIsEditing(false);
    if (value !== String(initialValue || "")) {
      onSave(value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      setValue(String(initialValue || ""));
      setIsEditing(false);
    }
  };

  if (isEditing) {
    if (type === "select" && options) {
      return (
        <Select
          value={value}
          onValueChange={(v) => {
            setValue(v);
            onSave(v);
            setIsEditing(false);
          }}
          open={true}
          onOpenChange={(open) => {
            if (!open) setIsEditing(false);
          }}
        >
          <SelectTrigger className="h-full w-full text-xs px-3 py-2 rounded-none border-2 border-blue-500 shadow-none bg-background focus:ring-0 focus:ring-offset-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    if (type === "boolean") {
      return (
        <Select
          value={value}
          onValueChange={(v) => {
            setValue(v);
            onSave(v);
            setIsEditing(false);
          }}
          open={true}
          onOpenChange={(open) => {
            if (!open) setIsEditing(false);
          }}
        >
          <SelectTrigger className="h-full w-full text-xs px-3 py-2 rounded-none border-2 border-blue-500 shadow-none bg-background focus:ring-0 focus:ring-offset-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="true">Yes</SelectItem>
            <SelectItem value="false">No</SelectItem>
          </SelectContent>
        </Select>
      );
    }

    return (
      <input
        ref={inputRef}
        type={type === "number" ? "number" : type === "date" ? "date" : "text"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className="h-full w-full px-3 py-2 text-[13px] bg-background border-2 border-blue-500 rounded-none outline-none"
        placeholder={placeholder}
      />
    );
  }

  // Display value
  let displayValue = initialValue;
  if (type === "select" && options && initialValue) {
    const option = options.find((o) => o.value === initialValue);
    displayValue = option?.label || initialValue;
  } else if (type === "boolean") {
    displayValue = String(initialValue) === "true" ? "Yes" : String(initialValue) === "false" ? "No" : null;
  }

  return (
    <div
      onClick={startEditing}
      className="cursor-text h-full w-full flex items-center px-3 py-2 hover:bg-muted/50 transition-colors"
    >
      <span className={cn("text-[13px]", !displayValue && "text-muted-foreground/50")}>
        {displayValue || placeholder || "—"}
      </span>
    </div>
  );
}

export default function ParticipantsPage() {
  const [participants, setParticipants] = useState<ExtendedParticipant[]>([]);
  const [groups, setGroups] = useState<TesterGroup[]>([]);
  const [customColumns, setCustomColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const initialLoadDone = useRef(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<ExtendedParticipant | null>(null);
  const [isManageColumnsOpen, setIsManageColumnsOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Table state
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [tablePrefsLoaded, setTablePrefsLoaded] = useState(false);

  const tablePrefsKey = "participants-table-prefs";
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await api.getTesterGroups();
      if (response.success && response.data) {
        setGroups(response.data);
      }
    } catch {
      // Handle error
    }
  }, []);

  const fetchCustomColumns = useCallback(async () => {
    try {
      const response = await api.getParticipantCustomColumns();
      if (response.success && response.data) {
        setCustomColumns(response.data);
      }
    } catch {
      // Handle error
    }
  }, []);

  const fetchParticipants = useCallback(async (loadMore = false) => {
    if (!loadMore) {
      if (!initialLoadDone.current) {
        setIsLoading(true);
      } else {
        setIsLoading(true);
      }
    } else {
      setIsLoadingMore(true);
    }

    const currentPage = loadMore ? page : 1;

    try {
      const response = await api.getParticipants({
        page: currentPage,
        limit: pageSize,
        status: statusFilter === "all" ? undefined : statusFilter,
        group_id: groupFilter === "all" ? undefined : groupFilter,
        search: searchQuery || undefined,
      });

      if (response.success && response.data) {
        const startingRowNumber = (currentPage - 1) * pageSize + 1;
        
        const extendedParticipants: ExtendedParticipant[] = response.data.items.map((p, index) => ({
          ...p,
          linked_products_count: p.linked_products_count,
          _rowNumber: startingRowNumber + index,
        }));
        
        if (loadMore) {
          setParticipants((prev) => [...prev, ...extendedParticipants]);
        } else {
          setParticipants(extendedParticipants);
        }
        
        setTotal(response.data.total);
        setHasMore(currentPage * pageSize < response.data.total);
        
        if (loadMore) {
          setPage(currentPage + 1);
        } else {
          setPage(2);
        }
      }
      initialLoadDone.current = true;
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [page, pageSize, statusFilter, groupFilter, searchQuery]);

  useEffect(() => {
    fetchGroups();
    fetchCustomColumns();
  }, [fetchGroups, fetchCustomColumns]);

  useEffect(() => {
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, groupFilter, searchQuery]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isLoadingMore) {
          fetchParticipants(true);
        }
      },
      { threshold: 0.1 }
    );

    const loadMoreElement = loadMoreRef.current;
    if (loadMoreElement) {
      observer.observe(loadMoreElement);
    }

    return () => {
      if (loadMoreElement) {
        observer.unobserve(loadMoreElement);
      }
    };
  }, [hasMore, isLoading, isLoadingMore, fetchParticipants]);

  const updateParticipantField = useCallback(async (
    participant: ExtendedParticipant,
    field: string,
    value: string
  ) => {
    try {
      const updateData: Partial<Participant> = {};
      
      if (["full_name", "email", "phone", "location", "status"].includes(field)) {
        (updateData as Record<string, string>)[field] = value;
      } else if (field === "group_id") {
        updateData.group_id = value || null;
      } else {
        // Custom fields
        updateData.custom_fields = {
          ...participant.custom_fields,
          [field]: value,
        };
      }

      await api.updateParticipant(participant.id, updateData);
      
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;
          
          if (field === "group_id") {
            return { ...p, group_id: value || null, group: groups.find((g) => g.id === value) };
          } else if (["full_name", "email", "phone", "location", "status"].includes(field)) {
            return { ...p, [field]: value };
          } else {
            return {
              ...p,
              custom_fields: { ...p.custom_fields, [field]: value },
            };
          }
        })
      );
    } catch {
      setPage(1);
      setHasMore(true);
      fetchParticipants(false);
    }
  }, [groups, fetchParticipants]);

  // Build columns dynamically
  const columns = useMemo<ColumnDef<ExtendedParticipant>[]>(() => {
    const statusOptions = [
      { value: "pending", label: "Pending" },
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "blocked", label: "Blocked" },
    ];

    const baseColumns: ColumnDef<ExtendedParticipant>[] = [
      // Row number with checkbox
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
              className="cursor-pointer transition-transform duration-150 active:scale-95"
            />
          </div>
        ),
        cell: ({ row }) => {
          const rowNumber = row.original._rowNumber || row.index + 1;
          const isSelected = row.getIsSelected();
          return (
            <div className="flex items-center justify-center relative">
              <span
                className={cn(
                  "text-xs text-muted-foreground/50 tabular-nums transition-opacity duration-150",
                  "group-hover:opacity-0",
                  isSelected && "opacity-0"
                )}
              >
                {rowNumber}
              </span>
              <Checkbox
                checked={isSelected}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
                className={cn(
                  "cursor-pointer absolute transition-all duration-150 active:scale-95",
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                )}
              />
            </div>
          );
        },
      },
      // Name column
      {
        id: "full_name",
        accessorKey: "full_name",
        header: "Name",
        size: 180,
        minSize: 120,
        cell: ({ row }) => {
          const participant = row.original;
          const name = participant.full_name || 
            `${participant.first_name || ""} ${participant.last_name || ""}`.trim() ||
            participant.email.split("@")[0];
          return (
            <EditableCell
              value={participant.full_name}
              onSave={(value) => updateParticipantField(participant, "full_name", value)}
              placeholder={name}
            />
          );
        },
      },
      // Email column
      {
        id: "email",
        accessorKey: "email",
        header: "Email",
        size: 220,
        minSize: 150,
        cell: ({ row }) => (
          <span className="text-[13px] text-foreground/70 truncate px-3">
            {row.original.email}
          </span>
        ),
      },
      // Phone column
      {
        id: "phone",
        accessorKey: "phone",
        header: "Phone",
        size: 140,
        minSize: 100,
        cell: ({ row }) => {
          const participant = row.original;
          return (
            <EditableCell
              value={participant.phone}
              onSave={(value) => updateParticipantField(participant, "phone", value)}
              placeholder="Add phone"
            />
          );
        },
      },
      // Status column
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        size: 110,
        minSize: 90,
        cell: ({ row }) => {
          const participant = row.original;
          const status = participant.status;
          const statusConfig = {
            pending: {
              bg: "bg-[#fef3c7] dark:bg-amber-900/40",
              text: "text-[#92400e] dark:text-amber-300",
            },
            active: {
              bg: "bg-[#d1fae5] dark:bg-emerald-900/40",
              text: "text-[#065f46] dark:text-emerald-300",
            },
            inactive: {
              bg: "bg-[#f3f4f6] dark:bg-slate-900/40",
              text: "text-[#4b5563] dark:text-slate-300",
            },
            blocked: {
              bg: "bg-[#fee2e2] dark:bg-red-900/40",
              text: "text-[#991b1b] dark:text-red-300",
            },
          };
          const config = statusConfig[status];
          return (
            <Select
              value={status}
              onValueChange={(value) => updateParticipantField(participant, "status", value)}
            >
              <SelectTrigger 
                className={cn(
                  "h-full w-full gap-1 border-0 px-3 py-2 text-xs font-medium shadow-none rounded-none hover:bg-muted/50 focus:border-2 focus:border-blue-500 focus:ring-0 focus:ring-offset-0",
                  config.bg,
                  config.text
                )}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        },
      },
      // Group column
      {
        id: "group",
        accessorFn: (row) => row.group?.name,
        header: "Group",
        size: 150,
        minSize: 100,
        cell: ({ row }) => {
          const participant = row.original;
          return (
            <Select
              value={participant.group_id || "none"}
              onValueChange={(value) =>
                updateParticipantField(participant, "group_id", value === "none" ? "" : value)
              }
            >
              <SelectTrigger className="h-full w-full text-xs border-0 shadow-none rounded-none px-3 py-2 hover:bg-muted/50 focus:border-2 focus:border-blue-500 focus:ring-0 focus:ring-offset-0">
                <SelectValue placeholder="Select group">
                  {participant.group ? (
                    <div className="flex items-center gap-2">
                      <div
                        className="size-2 rounded-full"
                        style={{ backgroundColor: participant.group.color || "#3B82F6" }}
                      />
                      <span>{participant.group.name}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className="size-2 rounded-full"
                        style={{ backgroundColor: group.color || "#3B82F6" }}
                      />
                      {group.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        },
      },
    ];

    // Add dynamic custom columns
    const visibleCustomColumns = customColumns.filter((col) => col.is_visible);
    
    for (const customCol of visibleCustomColumns) {
      baseColumns.push({
        id: customCol.key,
        accessorFn: (row) => row.custom_fields?.[customCol.key] as string | number | null,
        header: customCol.name,
        size: 130,
        minSize: 80,
        cell: ({ row }) => {
          const participant = row.original;
          const value = participant.custom_fields?.[customCol.key] as string | number | null;
          
          return (
            <EditableCell
              value={value}
              onSave={(newValue) => updateParticipantField(participant, customCol.key, newValue)}
              type={customCol.column_type}
              options={customCol.options}
              placeholder={`Add ${customCol.name.toLowerCase()}`}
            />
          );
        },
      });
    }

    // Add fixed columns at the end
    baseColumns.push(
      // Products column
      {
        id: "products",
        accessorFn: (row) => row.linked_products_count,
        header: "Products",
        size: 100,
        minSize: 80,
        cell: ({ row }) => {
          const count = row.original.linked_products_count || 0;
          return (
            <span className="text-[13px] text-foreground/70 tabular-nums px-3">
              {count}
            </span>
          );
        },
      },
      // Tests completed column
      {
        id: "tests",
        accessorKey: "total_tests_completed",
        header: "Tests",
        size: 80,
        minSize: 60,
        cell: ({ row }) => (
          <span className="text-[13px] text-foreground/70 tabular-nums px-3">
            {row.original.total_tests_completed}
          </span>
        ),
      },
      // Earnings column
      {
        id: "earnings",
        accessorKey: "total_earnings",
        header: "Earnings",
        size: 100,
        minSize: 80,
        cell: ({ row }) => (
          <span className="text-[13px] text-foreground/70 tabular-nums px-3">
            ${(row.original.total_earnings || 0).toFixed(2)}
          </span>
        ),
      }
    );

    return baseColumns;
  }, [groups, customColumns, updateParticipantField]);

  // Load table preferences
  useEffect(() => {
    if (columns.length === 0) return;

    try {
      const savedPrefs = localStorage.getItem(tablePrefsKey);
      if (savedPrefs) {
        const prefs = JSON.parse(savedPrefs);
        if (prefs.columnSizing) setColumnSizing(prefs.columnSizing);
        if (prefs.columnVisibility) setColumnVisibility(prefs.columnVisibility);
      }
    } catch {
      // Ignore
    }
    setTablePrefsLoaded(true);
  }, [columns]);

  // Save table preferences
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!tablePrefsLoaded) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      const prefs = { columnSizing, columnVisibility };
      localStorage.setItem(tablePrefsKey, JSON.stringify(prefs));
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [columnSizing, columnVisibility, tablePrefsLoaded]);

  // Initialize table
  const table = useReactTable({
    data: participants,
    columns,
    state: {
      sorting,
      columnSizing,
      columnVisibility,
      rowSelection,
    },
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    onSortingChange: setSorting,
    onColumnSizingChange: setColumnSizing,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    pageCount: Math.ceil(total / pageSize),
  });

  // Handle bulk delete
  const handleBulkDelete = async () => {
    const selectedIds = Object.keys(rowSelection)
      .map((index) => participants[parseInt(index)]?.id)
      .filter(Boolean);

    if (!confirm(`Delete ${selectedIds.length} participant(s)?`)) return;

    for (const id of selectedIds) {
      await api.deleteParticipant(id);
    }
    setRowSelection({});
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
  };

  // Export to CSV
  const handleExport = () => {
    // Build headers: standard fields + custom columns
    const standardHeaders = ["Name", "Email", "Phone", "Status", "Group"];
    const customHeaders = customColumns.filter((c) => c.is_visible).map((c) => c.name);
    const fixedHeaders = ["Products", "Tests Completed", "Earnings"];
    const headers = [...standardHeaders, ...customHeaders, ...fixedHeaders];

    const rows = participants.map((p) => {
      const standardValues = [
        p.full_name || `${p.first_name || ""} ${p.last_name || ""}`.trim() || "",
        p.email,
        p.phone || "",
        p.status,
        p.group?.name || "",
      ];
      
      const customValues = customColumns
        .filter((c) => c.is_visible)
        .map((c) => {
          const val = p.custom_fields?.[c.key];
          return val !== undefined && val !== null ? String(val) : "";
        });
      
      const fixedValues = [
        p.linked_products_count || 0,
        p.total_tests_completed,
        p.total_earnings || 0,
      ];

      return [...standardValues, ...customValues, ...fixedValues];
    });

    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join(
      "\n"
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "participants.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedCount = Object.keys(rowSelection).length;

  const handleAddParticipant = () => {
    setEditingParticipant(null);
    setIsPanelOpen(true);
  };

  const handlePanelClose = () => {
    setIsPanelOpen(false);
    setEditingParticipant(null);
  };

  const handleParticipantSaved = () => {
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
    handlePanelClose();
  };

  const handleColumnsChange = () => {
    fetchCustomColumns();
  };

  const handleImportSuccess = () => {
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
    fetchCustomColumns(); // Refresh columns in case new ones were created
  };

  if (isLoading && participants.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Participants">
          <Button 
            size="lg"
            className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
            Add Participant
          </Button>
        </PageHeader>
        <MainPanel noPadding>
          <div className="h-full flex flex-col">
            <div className="p-4 border-b-[0.5px] border-border flex items-center gap-3">
              <Skeleton className="h-9 w-64" />
              <Skeleton className="h-9 w-32" />
            </div>
            <div className="flex-1 p-4">
              <Skeleton className="h-12 w-full mb-2" />
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full mb-1" />
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Participants">
        <div className="flex items-center gap-2">
          <Button 
            variant="outline"
            size="lg"
            className="cursor-pointer rounded-sm"
            onClick={() => setIsImportOpen(true)}
          >
            <HugeiconsIcon icon={CircleArrowUp02Icon} size={16} />
            Upload
          </Button>
          <Button 
            size="lg"
            className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
            onClick={handleAddParticipant}
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
            Add Participant
          </Button>
        </div>
      </PageHeader>

      <MainPanel noPadding>
        <div className="h-full w-full flex overflow-hidden overscroll-contain min-w-0">
          {/* Main table area */}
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

                    if (searchDebounceRef.current) {
                      clearTimeout(searchDebounceRef.current);
                    }
                    searchDebounceRef.current = setTimeout(() => {
                      setSearchQuery(value);
                    }, 300);
                  }}
                  className="bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground ml-1.5 w-full"
              />
            </div>

              {/* Status filter tabs */}
              <div className="flex items-center">
                {[
                  { value: "all", label: "All status" },
                  { value: "active", label: "Active" },
                  { value: "pending", label: "Pending" },
                  { value: "inactive", label: "Inactive" },
                  { value: "blocked", label: "Blocked" },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setStatusFilter(tab.value)}
                    className={cn(
                      "px-3 py-1 text-xs rounded-sm transition-colors cursor-pointer",
                      statusFilter === tab.value
                        ? "bg-foreground/10 text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

            {/* Group filter */}
              <Select value={groupFilter} onValueChange={setGroupFilter}>
                <SelectTrigger className="h-8 w-36 text-xs">
                <SelectValue placeholder="All Groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className="size-2 rounded-full"
                        style={{ backgroundColor: group.color || "#3B82F6" }}
                      />
                      {group.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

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
                <span className="text-sm text-muted-foreground tabular-nums">
                  {participants.length} of {total}
                </span>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 cursor-pointer"
                      onClick={() => {
                        setPage(1);
                        setHasMore(true);
                        fetchParticipants(false);
                      }}
                    >
                      <HugeiconsIcon
                        icon={RefreshIcon}
                        size={18}
                        className={isLoading || isLoadingMore ? "animate-spin" : ""}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Refresh</TooltipContent>
                </Tooltip>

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

                {/* Column settings */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 cursor-pointer"
                      onClick={() => setIsManageColumnsOpen(!isManageColumnsOpen)}
                    >
                      <HugeiconsIcon icon={Settings01Icon} size={18} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Manage Columns</TooltipContent>
                </Tooltip>
              </div>
            </div>

            {/* Table container - scrollable */}
            <div ref={tableContainerRef} className="flex-1 overflow-auto overscroll-contain min-w-0">
              {participants.length === 0 && !isLoading && !searchInput && statusFilter === "all" && groupFilter === "all" ? (
                <div className="flex items-center justify-center h-full p-8">
          <EmptyState
            icon={UserGroupIcon}
                    title="No participants yet"
                    description="Add participants to your tester pool to invite them to studies"
                    action={{
                    label: "Add Participant",
                      onClick: handleAddParticipant,
                    icon: Add01Icon,
                    }}
                  />
                        </div>
              ) : participants.length === 0 && !isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="text-center">
                    <HugeiconsIcon
                      icon={Search01Icon}
                      size={32}
                      className="mx-auto text-muted-foreground mb-2"
                    />
                    <p className="text-sm text-muted-foreground">
                      No participants match your filters
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <table
                    className="w-full border-separate border-spacing-0"
                    style={{ minWidth: table.getTotalSize() }}
                  >
                    <thead className="sticky top-0 z-20 shadow-[0_1px_3px_0_rgba(0,0,0,0.1),0_1px_2px_-1px_rgba(0,0,0,0.1)] dark:shadow-[0_1px_3px_0_rgba(0,0,0,0.3),0_1px_2px_-1px_rgba(0,0,0,0.2)]">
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
                                  "py-2 bg-muted",
                                  isFirstColumn ? "px-0" : "px-3",
                                  "border-b border-border",
                                  !isLastHeader && "border-r border-border/60",
                                  isFirstColumn && "sticky left-0 z-30 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                                  canSort && "cursor-pointer select-none hover:bg-muted/50"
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
                              const isEditableCell = !["rowNumber", "email", "products", "tests", "earnings"].includes(cell.column.id);
                              return (
                                <td
                                  key={cell.id}
                                  className={cn(
                                    "transition-colors duration-150 border-b border-border/40",
                                    isEditableCell ? "p-0" : "py-2",
                                    isFirstColumn ? "px-0" : (!isEditableCell && "px-3"),
                                    !isLastColumn && "border-r border-border/50",
                                    isFirstColumn && "sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                                    isSelected 
                                      ? "bg-blue-50 dark:bg-blue-950/30" 
                                      : "bg-background group-hover:bg-[#252525]"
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
                  
                  {/* Infinite scroll sentinel */}
                  <div
                    ref={loadMoreRef}
                    className="h-12 flex items-center justify-center"
                  >
                    {isLoadingMore && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <div className="size-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
                        Loading more...
                      </div>
                    )}
                    {!hasMore && participants.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        All {total} participants loaded
                      </span>
                    )}
                  </div>
                </>
              )}
          </div>
          </div>

          {/* Slide-in Panel */}
          <AddParticipantPanel
            isOpen={isPanelOpen}
            onClose={handlePanelClose}
            onSuccess={handleParticipantSaved}
            groups={groups}
            participant={editingParticipant}
          />

          {/* Manage Columns Panel */}
          <ManageColumnsDialog
            isOpen={isManageColumnsOpen}
            onClose={() => setIsManageColumnsOpen(false)}
            columns={customColumns}
            onColumnsChange={handleColumnsChange}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={(columnId, isVisible) => {
              setColumnVisibility((prev) => ({ ...prev, [columnId]: isVisible }));
            }}
          />
        </div>
      </MainPanel>

      {/* Import Dialog */}
      <ImportDialog
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </div>
  );
}
