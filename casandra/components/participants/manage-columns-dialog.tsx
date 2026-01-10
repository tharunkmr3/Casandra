"use client";

import { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Delete02Icon,
  DragDropVerticalIcon,
  Tick01Icon,
  Cancel01Icon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { api, type ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { VisibilityState } from "@tanstack/react-table";

// Standard columns that cannot be deleted
const STANDARD_COLUMNS = [
  { id: "full_name", name: "Name", description: "Participant name" },
  { id: "email", name: "Email", description: "Email address" },
  { id: "phone", name: "Phone", description: "Phone number" },
  { id: "status", name: "Status", description: "Participant status" },
  { id: "group", name: "Group", description: "Assigned group" },
  { id: "products", name: "Products", description: "Linked products count" },
  { id: "tests", name: "Tests", description: "Tests completed" },
  { id: "earnings", name: "Earnings", description: "Total earnings" },
];

interface ManageColumnsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ParticipantCustomColumn[];
  onColumnsChange: () => void;
  columnVisibility: VisibilityState;
  onColumnVisibilityChange: (columnId: string, isVisible: boolean) => void;
}

type ColumnType = "text" | "number" | "select" | "date" | "boolean";

interface NewColumnForm {
  name: string;
  column_type: ColumnType;
  options: { value: string; label: string }[];
}

export function ManageColumnsDialog({
  isOpen,
  onClose,
  columns,
  onColumnsChange,
  columnVisibility,
  onColumnVisibilityChange,
}: ManageColumnsDialogProps) {
  const [localColumns, setLocalColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColumn, setNewColumn] = useState<NewColumnForm>({
    name: "",
    column_type: "text",
    options: [],
  });
  const [newOptionValue, setNewOptionValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deleteColumnId, setDeleteColumnId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setLocalColumns([...columns]);
    }
  }, [isOpen, columns]);

  const handleToggleVisibility = async (column: ParticipantCustomColumn) => {
    try {
      await api.updateParticipantCustomColumn(column.id, {
        is_visible: !column.is_visible,
      });
      setLocalColumns((prev) =>
        prev.map((c) =>
          c.id === column.id ? { ...c, is_visible: !c.is_visible } : c
        )
      );
      onColumnsChange();
    } catch (error) {
      console.error("Failed to update column:", error);
      toast.error("Failed to update column");
    }
  };

  const handleToggleStandardColumnVisibility = (columnId: string) => {
    const currentVisibility = columnVisibility[columnId] !== false;
    onColumnVisibilityChange(columnId, !currentVisibility);
  };

  const handleAddColumn = async () => {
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

      setNewColumn({
        name: "",
        column_type: "text",
        options: [],
      });
      setIsAddingColumn(false);
      onColumnsChange();
      toast.success("Column added successfully");
    } catch (error) {
      console.error("Failed to add column:", error);
      toast.error("Failed to add column");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteColumn = async () => {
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
  };

  const handleAddOption = () => {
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
  };

  const handleRemoveOption = (index: number) => {
    setNewColumn((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
  };

  const handleDragStart = (id: string) => {
    setDraggedId(id);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;

    const draggedIndex = localColumns.findIndex((c) => c.id === draggedId);
    const targetIndex = localColumns.findIndex((c) => c.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    const newColumns = [...localColumns];
    const [removed] = newColumns.splice(draggedIndex, 1);
    newColumns.splice(targetIndex, 0, removed);

    setLocalColumns(newColumns);
  };

  const handleDragEnd = async () => {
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
  };

  const columnTypeOptions = [
    { value: "text", label: "Text" },
    { value: "number", label: "Number" },
    { value: "select", label: "Dropdown" },
    { value: "date", label: "Date" },
    { value: "boolean", label: "Yes/No" },
  ];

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
          {/* Standard Columns */}
          <section>
            <h3 className="text-xs font-medium mb-3 text-muted-foreground uppercase tracking-wider">
              Standard Columns
            </h3>
            <div className="space-y-1">
              {STANDARD_COLUMNS.map((column) => {
                const isVisible = columnVisibility[column.id] !== false;
                return (
                  <div
                    key={column.id}
                    className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{column.name}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "h-7 w-7 cursor-pointer",
                        isVisible ? "text-foreground" : "text-muted-foreground"
                      )}
                      onClick={() => handleToggleStandardColumnVisibility(column.id)}
                    >
                      <HugeiconsIcon
                        icon={isVisible ? ViewIcon : ViewOffIcon}
                        size={14}
                      />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          <Separator />

          {/* Custom Columns */}
          <section>
            <h3 className="text-xs font-medium mb-3 text-muted-foreground uppercase tracking-wider">
              Custom Columns
            </h3>

            {localColumns.length === 0 && !isAddingColumn && (
              <p className="text-sm text-muted-foreground py-3 text-center">
                No custom columns yet
              </p>
            )}

            <div className="space-y-1">
              {localColumns.map((column) => (
                <div
                  key={column.id}
                  draggable
                  onDragStart={() => handleDragStart(column.id)}
                  onDragOver={(e) => handleDragOver(e, column.id)}
                  onDragEnd={handleDragEnd}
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
                    <p className="text-xs text-muted-foreground capitalize">
                      {column.column_type}
                    </p>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-7 w-7 cursor-pointer shrink-0",
                      column.is_visible ? "text-foreground" : "text-muted-foreground"
                    )}
                    onClick={() => handleToggleVisibility(column)}
                  >
                    <HugeiconsIcon
                      icon={column.is_visible ? ViewIcon : ViewOffIcon}
                      size={14}
                    />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer shrink-0"
                    onClick={() => setDeleteColumnId(column.id)}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                  </Button>
                </div>
              ))}
            </div>

            {/* Add new column form */}
            {isAddingColumn ? (
              <div className="mt-3 space-y-3 p-3 rounded-lg border border-border bg-muted/20">
                {/* Column Name */}
                <div className="grid grid-cols-[80px_1fr] gap-3 items-center">
                  <Label className="text-xs text-muted-foreground">Name</Label>
                  <Input
                    value={newColumn.name}
                    onChange={(e) =>
                      setNewColumn((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Company, Age"
                    className="h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5"
                  />
                </div>

                {/* Column Type */}
                <div className="grid grid-cols-[80px_1fr] gap-3 items-center">
                  <Label className="text-xs text-muted-foreground">Type</Label>
                  <Select
                    value={newColumn.column_type}
                    onValueChange={(value) =>
                      setNewColumn((prev) => ({
                        ...prev,
                        column_type: value as ColumnType,
                        options: value === "select" ? prev.options : [],
                      }))
                    }
                  >
                    <SelectTrigger className="h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {columnTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Options for select type */}
                {newColumn.column_type === "select" && (
                  <div className="grid grid-cols-[80px_1fr] gap-3 items-start">
                    <Label className="text-xs text-muted-foreground pt-2">Options</Label>
                    <div className="space-y-1.5">
                      {newColumn.options.map((opt, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2 text-xs bg-muted/50 px-2 py-1.5 rounded"
                        >
                          <span className="flex-1">{opt.label}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 cursor-pointer"
                            onClick={() => handleRemoveOption(index)}
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={10} />
                          </Button>
                        </div>
                      ))}
                      <div className="flex gap-1.5">
                        <Input
                          value={newOptionValue}
                          onChange={(e) => setNewOptionValue(e.target.value)}
                          placeholder="Add option"
                          className="h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddOption();
                            }
                          }}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2 cursor-pointer"
                          onClick={handleAddOption}
                        >
                          <HugeiconsIcon icon={Add01Icon} size={12} />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="cursor-pointer text-xs h-8"
                    onClick={() => {
                      setIsAddingColumn(false);
                      setNewColumn({
                        name: "",
                        column_type: "text",
                        options: [],
                      });
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    className="cursor-pointer text-xs h-8"
                    onClick={handleAddColumn}
                    disabled={isSaving || !newColumn.name.trim()}
                  >
                    <HugeiconsIcon icon={Tick01Icon} size={12} className="mr-1" />
                    {isSaving ? "Adding..." : "Add Column"}
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-3 cursor-pointer text-xs h-8"
                onClick={() => setIsAddingColumn(true)}
              >
                <HugeiconsIcon icon={Add01Icon} size={14} className="mr-1.5" />
                Add Custom Column
              </Button>
            )}
          </section>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={!!deleteColumnId}
        onOpenChange={(open) => !open && setDeleteColumnId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Column</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this column? This will remove the column
              definition but will not delete existing data in participants.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
              onClick={handleDeleteColumn}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
