"use client";

import { useMemo, useRef, useState, useCallback } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  SortingState,
  RowSelectionState,
} from "@tanstack/react-table";
import type { ExtendedParticipant, ParticipantGroup, ParticipantCustomColumn } from "./types";
import { useCellSelection, useInfiniteScroll } from "./hooks";
import { buildColumns } from "./utils";
import {
  TableHeader,
  TableBody,
  NoParticipantsEmpty,
  NoMatchingFiltersEmpty,
  LoadMoreSentinel,
} from "./components";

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
  onToggleGroup: (
    participant: ExtendedParticipant,
    group: ParticipantGroup,
    isInGroup: boolean
  ) => void;
  onToggleReward: (participant: ExtendedParticipant, enabled: boolean) => void;
  onLoadMore: () => void;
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
  onToggleReward,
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

  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Cell selection hook
  const { handleCellClick, isCellSelected } = useCellSelection({
    participants,
    onUpdateField,
  });

  // Infinite scroll hook
  const { loadMoreRef } = useInfiniteScroll({
    hasMore,
    isLoading,
    isLoadingMore,
    onLoadMore,
  });

  // Helper to get unique values for suggestions
  const getColumnSuggestions = useCallback(
    (key: string, isCustomField = false): string[] => {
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
    },
    [participants]
  );

  // Build columns
  const columns = useMemo(
    () =>
      buildColumns({
        groups,
        customColumns,
        onUpdateField,
        onToggleGroup,
        onToggleReward,
        onOpenManageGroups,
        getColumnSuggestions,
        isCellSelected,
        handleCellClick,
      }),
    [
      groups,
      customColumns,
      onUpdateField,
      onToggleGroup,
      onToggleReward,
      onOpenManageGroups,
      getColumnSuggestions,
      isCellSelected,
      handleCellClick,
    ]
  );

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

  // Drag and drop handlers
  const handleDragStart = useCallback((columnId: string, e: React.DragEvent) => {
    setDraggedColumn(columnId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", columnId);
  }, []);

  const handleDrop = useCallback(
    (toColumnId: string) => {
      if (!draggedColumn || draggedColumn === toColumnId) return;

      const currentOrder =
        columnOrder.length > 0
          ? columnOrder
          : table.getAllLeafColumns().map((c) => c.id);

      const fromIndex = currentOrder.indexOf(draggedColumn);
      const toIndex = currentOrder.indexOf(toColumnId);

      if (fromIndex === -1 || toIndex === -1) return;

      const newOrder = [...currentOrder];
      newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, draggedColumn);

      setColumnOrder(newOrder);
      setDraggedColumn(null);
    },
    [draggedColumn, columnOrder, table, setColumnOrder]
  );

  const handleDragEnd = useCallback(() => {
    setDraggedColumn(null);
  }, []);

  // Empty states
  if (participants.length === 0 && !isLoading && !searchInput && activeFiltersCount === 0) {
    return <NoParticipantsEmpty onAddParticipant={onAddParticipant} />;
  }

  if (participants.length === 0 && !isLoading) {
    return <NoMatchingFiltersEmpty />;
  }

  return (
    <div ref={tableContainerRef} className="flex-1 overflow-auto overscroll-contain min-w-0">
      <table
        className="w-full border-separate border-spacing-0"
        style={{ minWidth: table.getTotalSize() }}
      >
        <TableHeader
          headerGroups={table.getHeaderGroups()}
          draggedColumn={draggedColumn}
          columnOrder={columnOrder}
          table={table}
          onDragStart={handleDragStart}
          onDrop={handleDrop}
          onDragEnd={handleDragEnd}
        />
        <TableBody rows={table.getRowModel().rows} />
      </table>

      <LoadMoreSentinel
        ref={loadMoreRef}
        isLoadingMore={isLoadingMore}
        hasMore={hasMore}
        participantsCount={participants.length}
        activeFiltersCount={activeFiltersCount}
      />
    </div>
  );
}
