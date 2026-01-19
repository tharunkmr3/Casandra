"use client";

import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  ColumnDef,
  SortingState,
  RowSelectionState,
} from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUp01Icon,
  ArrowDown01Icon,
  Search01Icon,
  UserGroupIcon,
  Add01Icon,
  Mail01Icon,
  LinkSquare01Icon,
  Link04Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/shared";
import { cn } from "@/lib/utils";
import { EditableCell } from "./editable-cell";
import { GroupCell } from "./group-cell";
import type {
  ExtendedParticipant,
  ParticipantGroup,
  ParticipantCustomColumn,
  CellSelection,
} from "./types";
import { toast } from "sonner";

interface ParticipantsTableProps {
  participants: ExtendedParticipant[];
  groups: ParticipantGroup[];
  customColumns: ParticipantCustomColumn[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  activeFiltersCount: number;
  searchInput: string;
  onAddParticipant: () => void;
  onOpenManageGroups: () => void;
  onUpdateField: (participant: ExtendedParticipant, field: string, value: string) => void;
  onToggleGroup: (participant: ExtendedParticipant, group: ParticipantGroup, isInGroup: boolean) => void;
  onLoadMore: () => void;
  // Table state props
  columnSizing: Record<string, number>;
  setColumnSizing: (sizing: Record<string, number>) => void;
  columnVisibility: Record<string, boolean>;
  setColumnVisibility: (visibility: Record<string, boolean>) => void;
  columnOrder: string[];
  setColumnOrder: (order: string[]) => void;
  rowSelection: RowSelectionState;
  setRowSelection: (selection: RowSelectionState) => void;
  total: number;
}

export function ParticipantsTable({
  participants,
  groups,
  customColumns,
  isLoading,
  isLoadingMore,
  hasMore,
  activeFiltersCount,
  searchInput,
  onAddParticipant,
  onOpenManageGroups,
  onUpdateField,
  onToggleGroup,
  onLoadMore,
  columnSizing,
  setColumnSizing,
  columnVisibility,
  setColumnVisibility,
  columnOrder,
  setColumnOrder,
  rowSelection,
  setRowSelection,
  total,
}: ParticipantsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [draggedColumn, setDraggedColumn] = useState<string | null>(null);
  const [selectedCells, setSelectedCells] = useState<CellSelection[]>([]);
  const [selectionAnchor, setSelectionAnchor] = useState<CellSelection | null>(null);

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Cell selection handlers
  const handleCellClick = useCallback((rowIndex: number, columnId: string, e: React.MouseEvent) => {
    const newCell = { rowIndex, columnId };

    if (e.shiftKey && selectionAnchor) {
      const minRow = Math.min(selectionAnchor.rowIndex, rowIndex);
      const maxRow = Math.max(selectionAnchor.rowIndex, rowIndex);

      const newSelection: CellSelection[] = [];
      for (let r = minRow; r <= maxRow; r++) {
        newSelection.push({ rowIndex: r, columnId });
      }
      setSelectedCells(newSelection);
    } else if (e.metaKey || e.ctrlKey) {
      const isSelected = selectedCells.some(c => c.rowIndex === rowIndex && c.columnId === columnId);
      if (isSelected) {
        setSelectedCells(selectedCells.filter(c => !(c.rowIndex === rowIndex && c.columnId === columnId)));
      } else {
        setSelectedCells([...selectedCells, newCell]);
        setSelectionAnchor(newCell);
      }
    } else {
      setSelectedCells([newCell]);
      setSelectionAnchor(newCell);
    }
  }, [selectedCells, selectionAnchor]);

  const isCellSelected = useCallback((rowIndex: number, columnId: string) => {
    return selectedCells.some(c => c.rowIndex === rowIndex && c.columnId === columnId);
  }, [selectedCells]);

  // Handle paste event
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (selectedCells.length === 0) return;

      const pastedText = e.clipboardData?.getData("text");
      if (!pastedText) return;

      e.preventDefault();

      const rows = pastedText.split("\n").filter(r => r.trim());
      if (rows.length === 0) return;

      const sortedCells = [...selectedCells].sort((a, b) => a.rowIndex - b.rowIndex);
      const startRowIndex = sortedCells[0].rowIndex;
      const columnId = sortedCells[0].columnId;

      for (let i = 0; i < rows.length; i++) {
        const targetRowIndex = startRowIndex + i;
        if (targetRowIndex >= participants.length) break;

        const participant = participants[targetRowIndex];
        if (!participant) continue;

        const value = rows[i].trim();
        onUpdateField(participant, columnId, value);
      }

      setSelectedCells([]);
      setSelectionAnchor(null);
      toast.success(`Pasted data into ${Math.min(rows.length, participants.length - startRowIndex)} cell(s)`);
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [selectedCells, participants, onUpdateField]);

  // Clear cell selection when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-cell-selectable], [data-cell-interactive]")) {
        setSelectedCells([]);
        setSelectionAnchor(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isLoadingMore) {
          onLoadMore();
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
  }, [hasMore, isLoading, isLoadingMore, onLoadMore]);

  // Helper to get unique values for suggestions
  const getColumnSuggestions = useCallback((key: string, isCustomField = false): string[] => {
    const values = new Set<string>();
    for (const p of participants) {
      let val: unknown;
      if (isCustomField) {
        val = p.custom_fields?.[key];
      } else {
        val = (p as unknown as Record<string, unknown>)[key];
      }
      if (val !== null && val !== undefined && val !== "") {
        values.add(String(val));
      }
    }
    return Array.from(values).sort();
  }, [participants]);

  // Build columns
  const columns = useMemo<ColumnDef<ExtendedParticipant>[]>(() => {
    const statusConfig: Record<string, { label: string; bg: string; text: string; icon: typeof Mail01Icon }> = {
      pending_invitation: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
      linked: { label: "Linked", bg: "rgba(16, 185, 129, 0.15)", text: "#10B981", icon: LinkSquare01Icon },
      unlinked: { label: "Unlinked", bg: "rgba(107, 114, 128, 0.15)", text: "#9CA3AF", icon: Link04Icon },
      opted_out: { label: "Opted Out", bg: "rgba(239, 68, 68, 0.15)", text: "#EF4444", icon: Cancel01Icon },
      pending: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
      invited: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
      active: { label: "Linked", bg: "rgba(16, 185, 129, 0.15)", text: "#10B981", icon: LinkSquare01Icon },
      inactive: { label: "Unlinked", bg: "rgba(107, 114, 128, 0.15)", text: "#9CA3AF", icon: Link04Icon },
      blocked: { label: "Opted Out", bg: "rgba(239, 68, 68, 0.15)", text: "#EF4444", icon: Cancel01Icon },
    };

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
              data-cell-interactive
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
                data-cell-interactive
                className={cn(
                  "cursor-pointer absolute transition-all duration-150 active:scale-95",
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                )}
              />
            </div>
          );
        },
      },
      // Name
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
              onSave={(value) => onUpdateField(participant, "full_name", value)}
              placeholder={name}
              suggestions={getColumnSuggestions("full_name")}
              isSelected={isCellSelected(row.index, "full_name")}
              onCellClick={(e) => handleCellClick(row.index, "full_name", e)}
            />
          );
        },
      },
      // Email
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
      // Phone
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
              onSave={(value) => onUpdateField(participant, "phone", value)}
              placeholder="Add phone"
              suggestions={getColumnSuggestions("phone")}
              isSelected={isCellSelected(row.index, "phone")}
              onCellClick={(e) => handleCellClick(row.index, "phone", e)}
            />
          );
        },
      },
      // Status
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        size: 120,
        minSize: 100,
        cell: ({ row }) => {
          const status = row.original.status;
          const config = statusConfig[status] || { label: status, bg: "rgba(107, 114, 128, 0.15)", text: "#9CA3AF", icon: Mail01Icon };
          return (
            <div className="px-3 py-2">
              <span
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap"
                style={{ backgroundColor: config.bg, color: config.text }}
              >
                <HugeiconsIcon icon={config.icon} size={11} />
                {config.label}
              </span>
            </div>
          );
        },
      },
      // Groups
      {
        id: "group",
        accessorFn: (row) => row.groups?.map((g) => g.name).join(", ") || row.group?.name,
        header: "Groups",
        size: 200,
        minSize: 120,
        cell: ({ row }) => {
          const participant = row.original;
          return (
            <GroupCell
              participant={participant}
              groups={groups}
              onToggleGroup={onToggleGroup}
              onOpenManageGroups={onOpenManageGroups}
            />
          );
        },
      },
    ];

    // Add custom columns
    const visibleCustomColumns = customColumns.filter((col) => col.is_visible);

    for (const customCol of visibleCustomColumns) {
      const colKey = customCol.key;
      baseColumns.push({
        id: colKey,
        accessorFn: (row) => row.custom_fields?.[colKey] as string | number | null,
        header: customCol.name,
        size: 130,
        minSize: 80,
        cell: ({ row }) => {
          const participant = row.original;
          const value = participant.custom_fields?.[colKey] as string | number | null;

          return (
            <EditableCell
              value={value}
              onSave={(newValue) => onUpdateField(participant, colKey, newValue)}
              type={customCol.column_type}
              options={customCol.options}
              placeholder={`Add ${customCol.name.toLowerCase()}`}
              suggestions={customCol.column_type === "text" || customCol.column_type === "number"
                ? getColumnSuggestions(colKey, true)
                : undefined}
              isSelected={isCellSelected(row.index, colKey)}
              onCellClick={(e) => handleCellClick(row.index, colKey, e)}
            />
          );
        },
      });
    }

    // Add fixed end columns
    baseColumns.push(
      {
        id: "products",
        accessorFn: (row) => row.linked_products_count,
        header: "Products",
        size: 100,
        minSize: 80,
        cell: ({ row }) => (
          <span className="text-[13px] text-foreground/70 tabular-nums px-3">
            {row.original.linked_products_count || 0}
          </span>
        ),
      },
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
  }, [groups, customColumns, onUpdateField, onToggleGroup, onOpenManageGroups, getColumnSuggestions, isCellSelected, handleCellClick]);

  // Initialize table
  const table = useReactTable({
    data: participants,
    columns,
    state: {
      sorting,
      columnSizing,
      columnVisibility,
      columnOrder,
      rowSelection,
    },
    getRowId: (row) => row.id,
    enableRowSelection: true,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    onSortingChange: setSorting,
    onColumnSizingChange: setColumnSizing as (updater: unknown) => void,
    onColumnVisibilityChange: setColumnVisibility as (updater: unknown) => void,
    onColumnOrderChange: setColumnOrder as (updater: unknown) => void,
    onRowSelectionChange: setRowSelection as (updater: unknown) => void,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    pageCount: Math.ceil(total / 50),
  });

  if (participants.length === 0 && !isLoading && !searchInput && activeFiltersCount === 0) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <EmptyState
          icon={UserGroupIcon}
          title="No participants yet"
          description="Invite participants to your participant pool to include them in studies"
          action={{
            label: "Invite Participant",
            onClick: onAddParticipant,
            icon: Add01Icon,
          }}
        />
      </div>
    );
  }

  if (participants.length === 0 && !isLoading) {
    return (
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
    );
  }

  return (
    <div ref={tableContainerRef} className="flex-1 overflow-auto overscroll-contain min-w-0">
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
                const isDraggable = !isFirstColumn;
                const isDragTarget = draggedColumn === header.column.id;

                return (
                  <th
                    key={header.id}
                    draggable={isDraggable}
                    onDragStart={(e) => {
                      if (!isDraggable) return;
                      setDraggedColumn(header.column.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", header.column.id);
                    }}
                    onDragOver={(e) => {
                      if (!isDraggable || !draggedColumn || draggedColumn === header.column.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                    }}
                    onDragEnter={(e) => {
                      if (!isDraggable || !draggedColumn || draggedColumn === header.column.id) return;
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isDraggable || !draggedColumn) return;
                      e.preventDefault();

                      const fromColumnId = draggedColumn;
                      const toColumnId = header.column.id;

                      if (fromColumnId === toColumnId) return;

                      const currentOrder = columnOrder.length > 0
                        ? columnOrder
                        : table.getAllLeafColumns().map(c => c.id);

                      const fromIndex = currentOrder.indexOf(fromColumnId);
                      const toIndex = currentOrder.indexOf(toColumnId);

                      if (fromIndex === -1 || toIndex === -1) return;

                      const newOrder = [...currentOrder];
                      newOrder.splice(fromIndex, 1);
                      newOrder.splice(toIndex, 0, fromColumnId);

                      setColumnOrder(newOrder);
                      setDraggedColumn(null);
                    }}
                    onDragEnd={() => {
                      setDraggedColumn(null);
                    }}
                    className={cn(
                      "relative text-left text-xs font-medium text-muted-foreground",
                      "py-2 bg-muted",
                      isFirstColumn ? "px-0" : "px-3",
                      "border-b border-border",
                      !isLastHeader && "border-r border-border/60",
                      isFirstColumn && "sticky left-0 z-30 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                      canSort && "cursor-pointer select-none hover:bg-muted/50",
                      isDraggable && "cursor-grab active:cursor-grabbing",
                      isDragTarget && "opacity-50",
                      draggedColumn && draggedColumn !== header.column.id && isDraggable && "border-l-2 border-l-primary/50"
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
            {activeFiltersCount > 0
              ? `${participants.length} participant${participants.length !== 1 ? 's' : ''} matching filters`
              : `All ${participants.length} participants loaded`
            }
          </span>
        )}
      </div>
    </div>
  );
}
