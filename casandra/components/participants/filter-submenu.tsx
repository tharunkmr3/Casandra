"use client";

import { useState, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { iconMap } from "./types";

interface FilterSubmenuProps {
  option: {
    key: string;
    label: string;
    icon: string | null;
    options: Array<{ value: string; label: string; color?: string }>;
    multiSelect: boolean;
  };
  onSelect: (value: string, isSelected: boolean) => void;
  activeValues: string[];
}

export function FilterSubmenu({ option, onSelect, activeValues }: FilterSubmenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const IconComponent = option.icon && iconMap[option.icon] ? iconMap[option.icon] : null;

  const filteredOptions = option.options.filter(opt =>
    !searchQuery ||
    opt.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <div
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors cursor-pointer"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {IconComponent && (
            <HugeiconsIcon icon={IconComponent} size={14} className="text-muted-foreground shrink-0" />
          )}
          <span className="text-[13px] flex-1">{option.label}</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="text-muted-foreground shrink-0" />
        </div>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        className="min-w-[160px] max-w-[200px] p-0"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="px-4 py-2 border-b border-border">
          <span className="text-[13px] font-medium">{option.label}</span>
        </div>
        <div className="p-1 px-2">
          <Input
            placeholder="Filter..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-[13px] h-6 mb-1 -mt-4! border-none rounded-sm focus:ring-0 focus:border-none"
          />
          <div className="max-h-64 overflow-y-auto">
            {filteredOptions.length === 0 ? (
              <div className="px-2 py-4 text-center text-[13px] text-muted-foreground">
                No options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = activeValues.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    onClick={() => {
                      onSelect(opt.value, isSelected);
                      // Only close the popover for single-select filters
                      if (!option.multiSelect) {
                        setIsOpen(false);
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors",
                      isSelected && "bg-muted"
                    )}
                  >
                    {option.key === "group_id" && opt.color && (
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
              })
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
