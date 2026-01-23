"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Delete02Icon, Tick01Icon } from "@hugeicons/core-free-icons";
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
import type { NewColumnForm as NewColumnFormType, ColumnType } from "./hooks";

const COLUMN_TYPE_OPTIONS = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "select", label: "Dropdown" },
  { value: "date", label: "Date" },
  { value: "boolean", label: "Yes/No" },
];

interface NewColumnFormProps {
  newColumn: NewColumnFormType;
  newOptionValue: string;
  isSaving: boolean;
  onNewColumnChange: (data: NewColumnFormType) => void;
  onNewColumnTypeChange: (value: ColumnType) => void;
  onNewOptionValueChange: (value: string) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export function NewColumnForm({
  newColumn,
  newOptionValue,
  isSaving,
  onNewColumnChange,
  onNewColumnTypeChange,
  onNewOptionValueChange,
  onAddOption,
  onRemoveOption,
  onCancel,
  onSubmit,
}: NewColumnFormProps) {
  const inputClassName = "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5";

  return (
    <div className="mt-3 space-y-3 p-3 rounded-lg border border-border bg-muted/20">
      {/* Column Name */}
      <div className="grid grid-cols-[80px_1fr] gap-3 items-center">
        <Label className="text-xs text-muted-foreground">Name</Label>
        <Input
          value={newColumn.name}
          onChange={(e) => onNewColumnChange({ ...newColumn, name: e.target.value })}
          placeholder="e.g. Company, Age"
          className={inputClassName}
        />
      </div>

      {/* Column Type */}
      <div className="grid grid-cols-[80px_1fr] gap-3 items-center">
        <Label className="text-xs text-muted-foreground">Type</Label>
        <Select value={newColumn.column_type} onValueChange={onNewColumnTypeChange}>
          <SelectTrigger className={inputClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COLUMN_TYPE_OPTIONS.map((opt) => (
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
                  onClick={() => onRemoveOption(index)}
                >
                  <HugeiconsIcon icon={Delete02Icon} size={10} />
                </Button>
              </div>
            ))}
            <div className="flex gap-1.5">
              <Input
                value={newOptionValue}
                onChange={(e) => onNewOptionValueChange(e.target.value)}
                placeholder="Add option"
                className={inputClassName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddOption();
                  }
                }}
              />
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2 cursor-pointer"
                onClick={onAddOption}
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
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          className="cursor-pointer text-xs h-8"
          onClick={onSubmit}
          disabled={isSaving || !newColumn.name.trim()}
        >
          <HugeiconsIcon icon={Tick01Icon} size={12} className="mr-1" />
          {isSaving ? "Adding..." : "Add Column"}
        </Button>
      </div>
    </div>
  );
}
