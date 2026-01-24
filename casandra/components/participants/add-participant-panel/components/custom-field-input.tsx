"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ParticipantCustomColumn } from "@/lib/api";

interface CustomFieldInputProps {
  column: ParticipantCustomColumn;
  value: string;
  onChange: (value: string) => void;
  inputClassName: string;
  selectTriggerClassName: string;
  selectContentClassName?: string;
}

export function CustomFieldInput({
  column,
  value,
  onChange,
  inputClassName,
  selectTriggerClassName,
  selectContentClassName,
}: CustomFieldInputProps) {
  switch (column.column_type) {
    case "select":
      return (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className={selectTriggerClassName}>
            <SelectValue placeholder={`Select ${column.name.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent className={selectContentClassName}>
            {column.options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "boolean":
      return (
        <div className="flex items-center gap-2">
          <Checkbox
            id={column.key}
            checked={value === "true"}
            onCheckedChange={(checked) => onChange(checked ? "true" : "false")}
            className="cursor-pointer"
          />
          <Label htmlFor={column.key} className="text-xs cursor-pointer">
            Yes
          </Label>
        </div>
      );

    case "number":
      return (
        <Input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${column.name.toLowerCase()}`}
          className={inputClassName}
        />
      );

    case "date":
      return (
        <Input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClassName}
        />
      );

    default:
      return (
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${column.name.toLowerCase()}`}
          className={inputClassName}
        />
      );
  }
}
