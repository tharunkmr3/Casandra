"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Delete02Icon,
  DragDropVerticalIcon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import type { ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import { NewColumnForm } from "./new-column-form";
import type { NewColumnForm as NewColumnFormType, ColumnType } from "./hooks";

interface CustomColumnsSectionProps {
  columns: ParticipantCustomColumn[];
  isAddingColumn: boolean;
  newColumn: NewColumnFormType;
  newOptionValue: string;
  isSaving: boolean;
  draggedId: string | null;
  onToggleVisibility: (column: ParticipantCustomColumn) => void;
  onDelete: (columnId: string) => void;
  onDragStart: (id: string) => void;
  onDragOver: (e: React.DragEvent, targetId: string) => void;
  onDragEnd: () => void;
  onStartAddColumn: () => void;
  onCancelAddColumn: () => void;
  onAddColumn: () => void;
  onNewColumnChange: (data: NewColumnFormType) => void;
  onNewColumnTypeChange: (value: ColumnType) => void;
  onNewOptionValueChange: (value: string) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
}

export function CustomColumnsSection({
  columns,
  isAddingColumn,
  newColumn,
  newOptionValue,
  isSaving,
  draggedId,
  onToggleVisibility,
  onDelete,
  onDragStart,
  onDragOver,
  onDragEnd,
  onStartAddColumn,
  onCancelAddColumn,
  onAddColumn,
  onNewColumnChange,
  onNewColumnTypeChange,
  onNewOptionValueChange,
  onAddOption,
  onRemoveOption,
}: CustomColumnsSectionProps) {
  return (
    <section>
      <h3 className="text-xs font-medium mb-3 text-muted-foreground uppercase tracking-wider">
        Custom Columns
      </h3>

      {columns.length === 0 && !isAddingColumn && (
        <p className="text-sm text-muted-foreground py-3 text-center">
          No custom columns yet
        </p>
      )}

      <div className="space-y-1">
        {columns.map((column) => (
          <div
            key={column.id}
            draggable
            onDragStart={() => onDragStart(column.id)}
            onDragOver={(e) => onDragOver(e, column.id)}
            onDragEnd={onDragEnd}
            className={cn(
              "flex items-center gap-2 px-2 py-2 rounded-md border border-transparent hover:bg-muted/50 cursor-move transition-colors",
              draggedId === column.id && "opacity-50 border-dashed border-border"
            )}
          >
            <HugeiconsIcon
              icon={DragDropVerticalIcon}
              size={14}
              className="text-muted-foreground shrink-0"
            />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{column.name}</p>
              <p className="text-xs text-muted-foreground capitalize">{column.column_type}</p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-7 w-7 cursor-pointer shrink-0",
                column.is_visible ? "text-foreground" : "text-muted-foreground"
              )}
              onClick={() => onToggleVisibility(column)}
            >
              <HugeiconsIcon icon={column.is_visible ? ViewIcon : ViewOffIcon} size={14} />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer shrink-0"
              onClick={() => onDelete(column.id)}
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} />
            </Button>
          </div>
        ))}
      </div>

      {isAddingColumn ? (
        <NewColumnForm
          newColumn={newColumn}
          newOptionValue={newOptionValue}
          isSaving={isSaving}
          onNewColumnChange={onNewColumnChange}
          onNewColumnTypeChange={onNewColumnTypeChange}
          onNewOptionValueChange={onNewOptionValueChange}
          onAddOption={onAddOption}
          onRemoveOption={onRemoveOption}
          onCancel={onCancelAddColumn}
          onSubmit={onAddColumn}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="w-full mt-3 cursor-pointer text-xs h-8"
          onClick={onStartAddColumn}
        >
          <HugeiconsIcon icon={Add01Icon} size={14} className="mr-1.5" />
          Add Custom Column
        </Button>
      )}
    </section>
  );
}
