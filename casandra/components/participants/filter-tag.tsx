"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { iconMap, type FilterOption, type ParticipantGroup } from "./types";

interface FilterTagProps {
  filter: { id: string; key: string; values: string[]; operator?: string; icon?: string };
  filterOptions: FilterOption[];
  groups: ParticipantGroup[];
  onRemove: () => void;
  onEditKey: (newKey: string, icon?: string) => void;
  onEditValue: (newValues: string[]) => void;
  onEditIcon: (icon: string) => void;
  getFilterLabel: (key: string, value: string) => string;
}

export function FilterTag({
  filter,
  filterOptions,
  groups: _groups,
  onRemove,
  onEditKey,
  onEditValue,
  onEditIcon: _onEditIcon,
  getFilterLabel,
}: FilterTagProps) {
  void _groups;
  void _onEditIcon;
  const [editingKey, setEditingKey] = useState(false);
  const [editingValue, setEditingValue] = useState(false);
  const [keySearchQuery, setKeySearchQuery] = useState("");
  const [valueSearchQuery, setValueSearchQuery] = useState("");
  const filterOption = filterOptions.find(f => f.key === filter.key);
  const currentIcon = filter.icon || filterOption?.icon || null;
  const IconComponent = currentIcon && iconMap[currentIcon] ? iconMap[currentIcon] : null;

  const displayValue = filter.values.length === 0
    ? "—"
    : filter.values.length === 1
    ? getFilterLabel(filter.key, filter.values[0])
    : `${filter.values.length} ${filterOption?.label.toLowerCase() || "items"}`;

  const filteredKeyOptions = filterOptions.filter(opt =>
    !keySearchQuery ||
    opt.label.toLowerCase().includes(keySearchQuery.toLowerCase())
  );

  const filteredValueOptions = filterOption?.options.filter(opt =>
    !valueSearchQuery ||
    opt.label.toLowerCase().includes(valueSearchQuery.toLowerCase())
  ) || [];

  return (
    <div className="flex items-center gap-1 bg-foreground/10 hover:bg-foreground/15 rounded-sm px-0.5 py-0.5 h-6 text-[12px]">
      {/* Icon + Key combined */}
      <Popover open={editingKey} onOpenChange={setEditingKey}>
        <PopoverTrigger asChild>
          <button
            onClick={() => setEditingKey(true)}
            className="flex cursor-pointer items-center gap-1 px-1.5 py-0.5 rounded hover:bg-foreground/20 text-foreground/70 hover:text-foreground transition-colors"
          >
            {IconComponent && (
              <HugeiconsIcon icon={IconComponent} size={12} className="text-foreground/70 shrink-0" />
            )}
            <span>{filterOption?.label || filter.key}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="min-w-[180px] max-w-[200px] p-0" align="start">
          <div className="p-1">
            <Input
              placeholder="Filter..."
              value={keySearchQuery}
              onChange={(e) => setKeySearchQuery(e.target.value)}
              className="text-[13px] h-7 mb-1"
            />
            <div className="max-h-64 overflow-y-auto">
              {filteredKeyOptions.map((opt) => {
                const OptIconComponent = opt.icon && iconMap[opt.icon] ? iconMap[opt.icon] : null;
                return (
                  <button
                    key={opt.key}
                    onClick={() => {
                      onEditKey(opt.key, opt.icon || undefined);
                      setEditingKey(false);
                      setKeySearchQuery("");
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors"
                  >
                    {OptIconComponent && (
                      <HugeiconsIcon icon={OptIconComponent} size={14} className="text-muted-foreground shrink-0" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <span className="text-muted-foreground px-0.5">is</span>

      {/* Value part */}
      <Popover open={editingValue} onOpenChange={setEditingValue}>
        <PopoverTrigger asChild>
          <button
            onClick={() => setEditingValue(true)}
            className="px-1.5 cursor-pointer py-0.5 rounded hover:bg-foreground/15 text-foreground transition-colors"
          >
            {displayValue}
          </button>
        </PopoverTrigger>
        <PopoverContent className="min-w-[160px] max-w-[200px] p-0" align="start">
          <div className="p-1">
            <Input
              placeholder="Filter..."
              value={valueSearchQuery}
              onChange={(e) => setValueSearchQuery(e.target.value)}
              className="text-[13px] h-7 mb-1"
            />
            <div className="max-h-64 overflow-y-auto">
              {filteredValueOptions.map((opt) => {
                const isSelected = filter.values.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    onClick={() => {
                      const newValues = isSelected
                        ? filter.values.filter((v: string) => v !== opt.value)
                        : [...filter.values, opt.value];
                      onEditValue(newValues);
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors",
                      isSelected && "bg-muted"
                    )}
                  >
                    {filter.key === "group_id" && opt.color && (
                      <div
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: opt.color }}
                      />
                    )}
                    <span className="flex-1">{opt.label}</span>
                    {isSelected && (
                      <HugeiconsIcon icon={Tick02Icon} size={14} className="text-foreground" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <button
        onClick={onRemove}
        className="ml-0.5 p-0.5 cursor-pointer rounded hover:bg-foreground/10 opacity-50 hover:opacity-100 transition-opacity"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={12} />
      </button>
    </div>
  );
}
