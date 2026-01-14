"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface EditableCellProps {
  value: string | number | null;
  onSave: (value: string) => void;
  type?: "text" | "select" | "number" | "date" | "boolean";
  options?: { value: string; label: string }[];
  placeholder?: string;
  suggestions?: string[];
  isSelected?: boolean;
  onCellClick?: (e: React.MouseEvent) => void;
}

export function EditableCell({
  value: initialValue,
  onSave,
  type = "text",
  options,
  placeholder,
  suggestions = [],
  isSelected = false,
  onCellClick,
}: EditableCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(String(initialValue || ""));
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const startEditing = () => {
    setValue(String(initialValue || ""));
    setIsEditing(true);
    setShowSuggestions(true);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      e.preventDefault();
      onCellClick?.(e);
    } else {
      startEditing();
    }
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Filter suggestions based on current value
  const filteredSuggestions = useMemo(() => {
    if (!suggestions || suggestions.length === 0) return [];
    const searchValue = value.toLowerCase();
    return suggestions
      .filter(s => s && s.toLowerCase().includes(searchValue) && s !== String(initialValue))
      .slice(0, 8);
  }, [suggestions, value, initialValue]);

  const handleSave = () => {
    setIsEditing(false);
    setShowSuggestions(false);
    if (value !== String(initialValue || "")) {
      onSave(value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      setValue(String(initialValue || ""));
      setIsEditing(false);
      setShowSuggestions(false);
    }
  };

  const handleSelectSuggestion = (suggestion: string) => {
    setValue(suggestion);
    onSave(suggestion);
    setIsEditing(false);
    setShowSuggestions(false);
  };

  if (isEditing) {
    if (type === "select" && options) {
      return (
        <Select
          value={value}
          onValueChange={(v) => {
            setValue(v);
            onSave(v);
            setIsEditing(false);
          }}
          open={true}
          onOpenChange={(open) => {
            if (!open) setIsEditing(false);
          }}
        >
          <SelectTrigger className="h-full w-full text-xs px-3 py-2 rounded-none border-2 border-blue-500 shadow-none !bg-transparent bg-transparent dark:!bg-transparent dark:bg-transparent focus:ring-0 focus:ring-offset-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    if (type === "boolean") {
      return (
        <Select
          value={value}
          onValueChange={(v) => {
            setValue(v);
            onSave(v);
            setIsEditing(false);
          }}
          open={true}
          onOpenChange={(open) => {
            if (!open) setIsEditing(false);
          }}
        >
          <SelectTrigger className="h-full w-full text-xs px-3 py-2 rounded-none border-2 border-blue-500 shadow-none !bg-transparent bg-transparent dark:!bg-transparent dark:bg-transparent focus:ring-0 focus:ring-offset-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="true">Yes</SelectItem>
            <SelectItem value="false">No</SelectItem>
          </SelectContent>
        </Select>
      );
    }

    // Text/number/date input with suggestions
    const shouldShowSuggestions = showSuggestions &&
      filteredSuggestions.length > 0 &&
      type !== "date";

    return (
      <div ref={containerRef} className="relative h-full w-full">
        <input
          ref={inputRef}
          type={type === "number" ? "text" : type === "date" ? "date" : "text"}
          inputMode={type === "number" ? "decimal" : undefined}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setShowSuggestions(true);
          }}
          onBlur={() => {
            // Delay to allow clicking on suggestions
            setTimeout(() => {
              if (!containerRef.current?.contains(document.activeElement)) {
                handleSave();
              }
            }, 150);
          }}
          onKeyDown={handleKeyDown}
          className="h-full w-full px-3 py-2 text-[13px] bg-background border-2 border-blue-500 rounded-none outline-none"
          placeholder={placeholder}
        />
        {shouldShowSuggestions && (
          <div className="absolute top-full left-0 right-0 z-50 mt-0.5 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
            {filteredSuggestions.map((suggestion, index) => (
              <button
                key={index}
                type="button"
                className="w-full px-3 py-1.5 text-[13px] text-left hover:bg-muted transition-colors"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectSuggestion(suggestion);
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Display value
  let displayValue = initialValue;
  if (type === "select" && options && initialValue) {
    const option = options.find((o) => o.value === initialValue);
    displayValue = option?.label || initialValue;
  } else if (type === "boolean") {
    displayValue = String(initialValue) === "true" ? "Yes" : String(initialValue) === "false" ? "No" : null;
  }

  return (
    <div
      onClick={handleClick}
      data-cell-selectable
      className={cn(
        "cursor-text h-full w-full flex items-center px-3 py-2 hover:bg-muted/50 transition-colors",
        isSelected && "bg-blue-500/20 ring-2 ring-blue-500 ring-inset"
      )}
    >
      <span className={cn("text-[13px]", !displayValue && "text-muted-foreground/50")}>
        {displayValue || placeholder || "—"}
      </span>
    </div>
  );
}
