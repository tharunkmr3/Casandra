"use client";

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { VisibilityState } from "@tanstack/react-table";
import { useManageColumns, type ColumnType } from "./hooks";
import { StandardColumnsSection } from "./standard-columns-section";
import { CustomColumnsSection } from "./custom-columns-section";
import { DeleteColumnDialog } from "./delete-column-dialog";

interface ManageColumnsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ParticipantCustomColumn[];
  onColumnsChange: () => void;
  columnVisibility: VisibilityState;
  onColumnVisibilityChange: (columnId: string, isVisible: boolean) => void;
}

export function ManageColumnsDialog({
  isOpen,
  onClose,
  columns,
  onColumnsChange,
  columnVisibility,
  onColumnVisibilityChange,
}: ManageColumnsDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  const {
    localColumns,
    isAddingColumn,
    newColumn,
    newOptionValue,
    isSaving,
    deleteColumnId,
    draggedId,
    setIsAddingColumn,
    setNewColumn,
    setNewOptionValue,
    setDeleteColumnId,
    handleToggleVisibility,
    handleToggleStandardColumnVisibility,
    handleAddColumn,
    handleDeleteColumn,
    handleAddOption,
    handleRemoveOption,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    resetNewColumnForm,
  } = useManageColumns({
    isOpen,
    columns,
    onColumnsChange,
    columnVisibility,
    onColumnVisibilityChange,
  });

  return (
    <>
      <div
        ref={panelRef}
        className={cn(
          "shrink-0 border-l border-border bg-background overflow-hidden text-[13px] relative transition-[width,opacity] duration-300 ease-out flex flex-col",
          isOpen ? "opacity-100 w-[360px]" : "opacity-0 w-0 pointer-events-none border-l-0"
        )}
      >
        {/* Panel Header */}
        <div className="shrink-0 h-12 px-5 border-b-[0.5px] border-border bg-background flex items-center justify-between">
          <h2 className="text-sm font-semibold">Manage Columns</h2>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 cursor-pointer"
            onClick={onClose}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={14} />
          </Button>
        </div>

        {/* Panel Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <StandardColumnsSection
            columnVisibility={columnVisibility}
            onToggleVisibility={handleToggleStandardColumnVisibility}
          />

          <Separator />

          <CustomColumnsSection
            columns={localColumns}
            isAddingColumn={isAddingColumn}
            newColumn={newColumn}
            newOptionValue={newOptionValue}
            isSaving={isSaving}
            draggedId={draggedId}
            onToggleVisibility={handleToggleVisibility}
            onDelete={setDeleteColumnId}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onStartAddColumn={() => setIsAddingColumn(true)}
            onCancelAddColumn={resetNewColumnForm}
            onAddColumn={handleAddColumn}
            onNewColumnChange={setNewColumn}
            onNewColumnTypeChange={(value: ColumnType) =>
              setNewColumn((prev) => ({
                ...prev,
                column_type: value,
                options: value === "select" ? prev.options : [],
              }))
            }
            onNewOptionValueChange={setNewOptionValue}
            onAddOption={handleAddOption}
            onRemoveOption={handleRemoveOption}
          />
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <DeleteColumnDialog
        open={!!deleteColumnId}
        onOpenChange={(open) => !open && setDeleteColumnId(null)}
        onConfirm={handleDeleteColumn}
      />
    </>
  );
}
