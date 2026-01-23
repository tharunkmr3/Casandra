"use client";

import { useState, useEffect, useCallback } from "react";
import { api, type ParticipantCustomColumn } from "@/lib/api";
import { toast } from "sonner";
import type { VisibilityState } from "@tanstack/react-table";

export type ColumnType = "text" | "number" | "select" | "date" | "boolean";

export interface NewColumnForm {
  name: string;
  column_type: ColumnType;
  options: { value: string; label: string }[];
}

const initialNewColumnForm: NewColumnForm = {
  name: "",
  column_type: "text",
  options: [],
};

interface UseManageColumnsProps {
  isOpen: boolean;
  columns: ParticipantCustomColumn[];
  onColumnsChange: () => void;
  columnVisibility: VisibilityState;
  onColumnVisibilityChange: (columnId: string, isVisible: boolean) => void;
}

export function useManageColumns({
  isOpen,
  columns,
  onColumnsChange,
  columnVisibility,
  onColumnVisibilityChange,
}: UseManageColumnsProps) {
  const [localColumns, setLocalColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColumn, setNewColumn] = useState<NewColumnForm>(initialNewColumnForm);
  const [newOptionValue, setNewOptionValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deleteColumnId, setDeleteColumnId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLocalColumns([...columns]);
    }
  }, [isOpen, columns]);

  const handleToggleVisibility = useCallback(
    async (column: ParticipantCustomColumn) => {
      try {
        await api.updateParticipantCustomColumn(column.id, {
          is_visible: !column.is_visible,
        });
        setLocalColumns((prev) =>
          prev.map((c) => (c.id === column.id ? { ...c, is_visible: !c.is_visible } : c))
        );
        onColumnsChange();
      } catch (error) {
        console.error("Failed to update column:", error);
        toast.error("Failed to update column");
      }
    },
    [onColumnsChange]
  );

  const handleToggleStandardColumnVisibility = useCallback(
    (columnId: string) => {
      const currentVisibility = columnVisibility[columnId] !== false;
      onColumnVisibilityChange(columnId, !currentVisibility);
    },
    [columnVisibility, onColumnVisibilityChange]
  );

  const handleAddColumn = useCallback(async () => {
    if (!newColumn.name.trim()) {
      toast.error("Column name is required");
      return;
    }

    setIsSaving(true);
    try {
      await api.createParticipantCustomColumn({
        name: newColumn.name,
        column_type: newColumn.column_type,
        options: newColumn.column_type === "select" ? newColumn.options : [],
      });

      setNewColumn(initialNewColumnForm);
      setIsAddingColumn(false);
      onColumnsChange();
      toast.success("Column added successfully");
    } catch (error) {
      console.error("Failed to add column:", error);
      toast.error("Failed to add column");
    } finally {
      setIsSaving(false);
    }
  }, [newColumn, onColumnsChange]);

  const handleDeleteColumn = useCallback(async () => {
    if (!deleteColumnId) return;

    try {
      await api.deleteParticipantCustomColumn(deleteColumnId);
      setLocalColumns((prev) => prev.filter((c) => c.id !== deleteColumnId));
      setDeleteColumnId(null);
      onColumnsChange();
      toast.success("Column deleted successfully");
    } catch (error) {
      console.error("Failed to delete column:", error);
      toast.error("Failed to delete column");
    }
  }, [deleteColumnId, onColumnsChange]);

  const handleAddOption = useCallback(() => {
    if (!newOptionValue.trim()) return;

    const value = newOptionValue
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    setNewColumn((prev) => ({
      ...prev,
      options: [...prev.options, { value, label: newOptionValue }],
    }));
    setNewOptionValue("");
  }, [newOptionValue]);

  const handleRemoveOption = useCallback((index: number) => {
    setNewColumn((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
  }, []);

  const handleDragStart = useCallback((id: string) => {
    setDraggedId(id);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, targetId: string) => {
      e.preventDefault();
      if (!draggedId || draggedId === targetId) return;

      const draggedIndex = localColumns.findIndex((c) => c.id === draggedId);
      const targetIndex = localColumns.findIndex((c) => c.id === targetId);

      if (draggedIndex === -1 || targetIndex === -1) return;

      const newColumns = [...localColumns];
      const [removed] = newColumns.splice(draggedIndex, 1);
      newColumns.splice(targetIndex, 0, removed);

      setLocalColumns(newColumns);
    },
    [draggedId, localColumns]
  );

  const handleDragEnd = useCallback(async () => {
    if (!draggedId) return;

    const reorderedColumns = localColumns.map((col, index) => ({
      id: col.id,
      order_index: index,
    }));

    try {
      await api.reorderParticipantCustomColumns(reorderedColumns);
      onColumnsChange();
    } catch (error) {
      console.error("Failed to reorder columns:", error);
      toast.error("Failed to reorder columns");
    }

    setDraggedId(null);
  }, [draggedId, localColumns, onColumnsChange]);

  const resetNewColumnForm = useCallback(() => {
    setIsAddingColumn(false);
    setNewColumn(initialNewColumnForm);
  }, []);

  return {
    // State
    localColumns,
    isAddingColumn,
    newColumn,
    newOptionValue,
    isSaving,
    deleteColumnId,
    draggedId,
    columnVisibility,

    // Setters
    setIsAddingColumn,
    setNewColumn,
    setNewOptionValue,
    setDeleteColumnId,

    // Handlers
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
  };
}
