"use client";

import { useState, useCallback } from "react";
import { flexRender, HeaderGroup, Table } from "@tanstack/react-table";
import { ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExtendedParticipant } from "../types";

interface TableHeaderProps {
  headerGroups: HeaderGroup<ExtendedParticipant>[];
  draggedColumn: string | null;
  columnOrder: string[];
  table: Table<ExtendedParticipant>;
  onDragStart: (columnId: string, e: React.DragEvent) => void;
  onDrop: (toColumnId: string) => void;
  onDragEnd: () => void;
}

export function TableHeader({
  headerGroups,
  draggedColumn,
  columnOrder,
  table,
  onDragStart,
  onDrop,
  onDragEnd,
}: TableHeaderProps) {
  const [dropTargetColumnId, setDropTargetColumnId] = useState<string | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    if (!draggedColumn || draggedColumn === columnId || columnId === "rowNumber") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTargetColumnId(columnId);
  }, [draggedColumn]);

  const handleDragLeave = useCallback(() => {
    setDropTargetColumnId(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    setDropTargetColumnId(null);
    onDrop(columnId);
  }, [onDrop]);

  const handleDragEnd = useCallback(() => {
    setDropTargetColumnId(null);
    onDragEnd();
  }, [onDragEnd]);

  return (
    <thead className="sticky top-0 z-20 shadow-[0_1px_3px_0_rgba(0,0,0,0.1),0_1px_2px_-1px_rgba(0,0,0,0.1)] dark:shadow-[0_1px_3px_0_rgba(0,0,0,0.3),0_1px_2px_-1px_rgba(0,0,0,0.2)]">
      {headerGroups.map((headerGroup) => (
        <tr key={headerGroup.id}>
          {headerGroup.headers.map((header, headerIndex) => {
            const canSort = header.column.getCanSort();
            const isSorted = header.column.getIsSorted();
            const isLastHeader = headerIndex === headerGroup.headers.length - 1;
            const isFirstColumn = header.column.id === "rowNumber";
            const isDraggable = !isFirstColumn;
            const isDragging = draggedColumn === header.column.id;
            const isDropTarget = dropTargetColumnId === header.column.id;

            return (
              <th
                key={header.id}
                draggable={isDraggable}
                onDragStart={(e) => {
                  if (!isDraggable) return;
                  onDragStart(header.column.id, e);
                  e.currentTarget.style.opacity = "0.5";
                }}
                onDragOver={(e) => handleDragOver(e, header.column.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => {
                  if (!isDraggable || !draggedColumn) return;
                  handleDrop(e, header.column.id);
                }}
                onDragEnd={(e) => {
                  e.currentTarget.style.opacity = "1";
                  handleDragEnd();
                }}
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
  );
}
