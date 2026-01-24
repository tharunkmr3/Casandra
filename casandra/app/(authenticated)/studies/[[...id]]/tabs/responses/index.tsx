"use client";

import { useMemo, useRef, useEffect, useState, useCallback } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
} from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import { UserIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { ChevronUp, ChevronDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared";
import { cn } from "@/lib/utils";
import { type Study, type StudyResponse } from "@/lib/api";
import { useResponses } from "./use-responses";
import { ResponsesToolbar } from "./responses-toolbar";
import { ResponsesPagination } from "./responses-pagination";
import { createResponseColumns, getDisplayName, formatDuration, getAnswer } from "./responses-columns";
import { RecordingPlayerModal } from "./recording-player-modal";

interface ResponsesTabProps {
  study: Study;
}

export function ResponsesTab({ study }: ResponsesTabProps) {
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Recording player modal state
  const [recordingModalOpen, setRecordingModalOpen] = useState(false);
  const [selectedRecording, setSelectedRecording] = useState<{
    response: StudyResponse;
    type: "session" | "screen";
  } | null>(null);

  const handlePlayRecording = useCallback((response: StudyResponse, type: "session" | "screen") => {
    setSelectedRecording({ response, type });
    setRecordingModalOpen(true);
  }, []);

  const handleCloseRecordingModal = useCallback(() => {
    setRecordingModalOpen(false);
    setSelectedRecording(null);
  }, []);

  // Drag and drop state for column reordering
  const [draggedColumnId, setDraggedColumnId] = useState<string | null>(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState<string | null>(null);

  const {
    responses,
    questions,
    totalResponses,
    isLoading,
    isSearching,
    isApprovingRewards,
    page,
    pageSize,
    setPage,
    setPageSize,
    totalPages,
    searchInput,
    statusFilter,
    responseTypeFilter,
    handleSearchChange,
    handleStatusChange,
    handleResponseTypeChange,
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
    loadTablePrefs,
    selectedHavePendingRewards,
    selectedHaveRewards,
    allSelectedHaveRewards,
    fetchData,
    handleBulkDelete,
    handleApproveRewards,
  } = useResponses({ study });

  // Create columns
  const columns = useMemo(() => createResponseColumns(study, questions, handlePlayRecording), [study, questions, handlePlayRecording]);

  // Load table preferences when columns are ready
  useEffect(() => {
    if (columns.length > 0) {
      loadTablePrefs(columns);
    }
  }, [columns, loadTablePrefs]);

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
    pageCount: totalPages,
  });

  // Export to CSV
  const handleExport = () => {
    const headers = ["Participant", "Email", "Status", "Duration", "Completed At"];
    questions.forEach((q) => headers.push(`${q.taskLabel}: ${q.questionText}`));

    const rows = responses.map((response) => {
      const row = [
        getDisplayName(response),
        response.participant?.email || response.participant_email || "",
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

  // Column drag handlers
  const handleDragStart = useCallback((e: React.DragEvent<HTMLTableCellElement>, columnId: string) => {
    // Don't allow dragging the rowNumber column
    if (columnId === "rowNumber") {
      e.preventDefault();
      return;
    }
    setDraggedColumnId(columnId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", columnId);

    // Add some styling to the drag image
    const target = e.currentTarget;
    target.style.opacity = "0.5";
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent<HTMLTableCellElement>) => {
    e.currentTarget.style.opacity = "1";
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLTableCellElement>, columnId: string) => {
    e.preventDefault();
    // Don't allow dropping on the rowNumber column
    if (columnId === "rowNumber") return;
    e.dataTransfer.dropEffect = "move";
    if (draggedColumnId && columnId !== draggedColumnId) {
      setDropTargetColumnId(columnId);
    }
  }, [draggedColumnId]);

  const handleDragLeave = useCallback(() => {
    setDropTargetColumnId(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLTableCellElement>, targetColumnId: string) => {
    e.preventDefault();
    // Don't allow dropping on the rowNumber column
    if (targetColumnId === "rowNumber" || !draggedColumnId) return;

    const currentOrder = columnOrder.length > 0
      ? columnOrder
      : table.getAllLeafColumns().map(col => col.id);

    const draggedIndex = currentOrder.indexOf(draggedColumnId);
    const targetIndex = currentOrder.indexOf(targetColumnId);

    if (draggedIndex === -1 || targetIndex === -1 || draggedIndex === targetIndex) {
      setDraggedColumnId(null);
      setDropTargetColumnId(null);
      return;
    }

    const newOrder = [...currentOrder];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, draggedColumnId);

    // Ensure rowNumber stays first
    const rowNumberIndex = newOrder.indexOf("rowNumber");
    if (rowNumberIndex > 0) {
      newOrder.splice(rowNumberIndex, 1);
      newOrder.unshift("rowNumber");
    }

    setColumnOrder(newOrder);
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
  }, [draggedColumnId, columnOrder, setColumnOrder, table]);

  const selectedCount = Object.keys(rowSelection).length;
  const hasResponses = responses.length > 0 || !!searchInput || statusFilter !== "all";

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

  return (
    <div className="h-full w-full flex overflow-hidden overscroll-contain min-w-0">
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <ResponsesToolbar
          table={table}
          questions={questions}
          searchInput={searchInput}
          statusFilter={statusFilter}
          responseTypeFilter={responseTypeFilter}
          totalResponses={totalResponses}
          selectedCount={selectedCount}
          isLoading={isLoading}
          isSearching={isSearching}
          hasResponses={hasResponses}
          hasRewards={!!(study.reward_amount && study.reward_amount > 0)}
          selectedHavePendingRewards={selectedHavePendingRewards}
          selectedHaveRewards={selectedHaveRewards}
          allSelectedHaveRewards={allSelectedHaveRewards}
          isApprovingRewards={isApprovingRewards}
          onSearchChange={handleSearchChange}
          onStatusChange={handleStatusChange}
          onResponseTypeChange={handleResponseTypeChange}
          onBulkDelete={handleBulkDelete}
          onApproveRewards={handleApproveRewards}
          onClearSelection={() => setRowSelection({})}
          onRefresh={fetchData}
          onExport={handleExport}
        />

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
              className="w-full border-separate border-spacing-0"
              style={{ minWidth: table.getTotalSize() }}
            >
              <thead className="sticky top-0 z-20 shadow-[0_1px_3px_0_rgba(0,0,0,0.1),0_1px_2px_-1px_rgba(0,0,0,0.1)] dark:shadow-[0_1px_3px_0_rgba(0,0,0,0.3),0_1px_2px_-1px_rgba(0,0,0,0.2)]">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header, headerIndex) => {
                      const canSort = header.column.getCanSort();
                      const isSorted = header.column.getIsSorted();
                      const isLastHeader = headerIndex === headerGroup.headers.length - 1;
                      const isFirstColumn = header.column.id === "rowNumber";
                      const isDraggable = !isFirstColumn;
                      const isDragging = draggedColumnId === header.column.id;
                      const isDropTarget = dropTargetColumnId === header.column.id;

                      return (
                        <th
                          key={header.id}
                          draggable={isDraggable}
                          onDragStart={(e) => handleDragStart(e, header.column.id)}
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleDragOver(e, header.column.id)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDrop(e, header.column.id)}
                          className={cn(
                            "group/header relative text-left text-xs font-medium text-muted-foreground",
                            "py-2 bg-muted select-none",
                            isFirstColumn ? "px-0" : "px-3",
                            "border-b border-border",
                            !isLastHeader && "border-r border-border/60",
                            isFirstColumn && "sticky left-0 z-30 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                            isDraggable && "cursor-grab active:cursor-grabbing hover:bg-muted/50",
                            isDragging && "opacity-50",
                            isDropTarget && "bg-primary/10 border-l-2 border-l-primary"
                          )}
                          style={{ width: header.getSize() }}
                        >
                          <div className="flex items-center gap-1 justify-between">
                            <div className="flex items-center gap-1 min-w-0 flex-1">
                              {header.isPlaceholder
                                ? null
                                : flexRender(header.column.columnDef.header, header.getContext())}
                            </div>
                            {canSort && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  header.column.toggleSorting();
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className={cn(
                                  "flex-shrink-0 p-0.5 rounded hover:bg-foreground/10 cursor-pointer transition-all",
                                  isSorted
                                    ? "text-foreground opacity-100"
                                    : "text-muted-foreground/50 hover:text-muted-foreground opacity-0 group-hover/header:opacity-100"
                                )}
                              >
                                {isSorted === "asc" ? (
                                  <ChevronUp size={14} strokeWidth={2.5} />
                                ) : isSorted === "desc" ? (
                                  <ChevronDown size={14} strokeWidth={2.5} />
                                ) : (
                                  <ChevronUp size={14} strokeWidth={2} />
                                )}
                              </button>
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
                        return (
                          <td
                            key={cell.id}
                            className={cn(
                              "py-2 transition-colors duration-150 border-b border-border/40",
                              isFirstColumn ? "px-0" : "px-3",
                              !isLastColumn && "border-r border-border/50",
                              isFirstColumn &&
                                "sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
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
          )}
        </div>

        <ResponsesPagination
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </div>

      {/* Recording Player Modal */}
      <RecordingPlayerModal
        open={recordingModalOpen}
        onClose={handleCloseRecordingModal}
        response={selectedRecording?.response ?? null}
        type={selectedRecording?.type ?? "session"}
      />
    </div>
  );
}
