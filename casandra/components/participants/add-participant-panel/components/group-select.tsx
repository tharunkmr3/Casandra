"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import ReactSelect, { ActionMeta, SelectInstance } from "react-select";
import type { ParticipantGroup } from "@/lib/api";
import { cn } from "@/lib/utils";

interface GroupOption {
  value: string;
  label: string;
  color: string;
}

interface GroupSelectProps {
  groups: ParticipantGroup[];
  selectedGroupIds: string[];
  onChange: (groupIds: string[]) => void;
}

export function GroupSelect({ groups, selectedGroupIds, onChange }: GroupSelectProps) {
  const groupSelectRef = useRef<SelectInstance<GroupOption, true>>(null);
  const [groupMenuIsOpen, setGroupMenuIsOpen] = useState(false);

  // Group options for react-select
  const groupOptions: GroupOption[] = useMemo(
    () => groups.map((g) => ({ value: g.id, label: g.name, color: g.color || "#3B82F6" })),
    [groups]
  );

  // Selected group values
  const selectedGroupValues: GroupOption[] = useMemo(
    () =>
      selectedGroupIds
        .map((id) => {
          const group = groups.find((g) => g.id === id);
          return group
            ? { value: group.id, label: group.name, color: group.color || "#3B82F6" }
            : { value: id, label: id, color: "#3B82F6" };
        })
        .filter(Boolean),
    [selectedGroupIds, groups]
  );

  const handleGroupChange = useCallback(
    (newValue: readonly GroupOption[], actionMeta: ActionMeta<GroupOption>) => {
      if (actionMeta.action === "select-option" && actionMeta.option) {
        onChange([...selectedGroupIds, actionMeta.option.value]);
      } else if (
        (actionMeta.action === "remove-value" || actionMeta.action === "pop-value") &&
        actionMeta.removedValue
      ) {
        onChange(selectedGroupIds.filter((id) => id !== actionMeta.removedValue?.value));
      } else if (actionMeta.action === "clear") {
        onChange([]);
      }
    },
    [selectedGroupIds, onChange]
  );

  return (
    <ReactSelect<GroupOption, true>
      ref={groupSelectRef}
      isMulti
      value={selectedGroupValues}
      options={groupOptions}
      onChange={handleGroupChange}
      placeholder="Search and add groups..."
      backspaceRemovesValue={true}
      isClearable={false}
      blurInputOnSelect={false}
      closeMenuOnSelect={false}
      menuIsOpen={groupMenuIsOpen}
      onMenuOpen={() => setGroupMenuIsOpen(true)}
      onMenuClose={() => setGroupMenuIsOpen(false)}
      noOptionsMessage={() => (
        <div className="text-center py-2 text-[12px] text-muted-foreground">No groups found</div>
      )}
      unstyled
      classNames={{
        control: () =>
          cn(
            "min-h-[36px] px-2 py-1 rounded-md cursor-text",
            "border-[0.5px] border-border bg-muted/40 dark:bg-white/5",
            "focus-within:ring-1 focus-within:ring-ring"
          ),
        valueContainer: () => "gap-1 flex flex-wrap",
        input: () => "text-xs text-foreground",
        placeholder: () => "text-xs text-muted-foreground",
        multiValue: () => "bg-foreground/10 rounded-[4px] flex items-center",
        multiValueLabel: () => "text-[11px] px-1.5 py-0.5 text-foreground",
        multiValueRemove: () =>
          "px-1 text-muted-foreground hover:text-foreground cursor-pointer",
        menu: () =>
          "bg-popover border border-border rounded-lg shadow-lg mt-1 overflow-hidden z-[100]",
        menuList: () => "p-1 bg-popover max-h-[200px] overflow-auto",
        option: ({ isFocused }) =>
          cn(
            "text-xs px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
            isFocused && "bg-muted"
          ),
      }}
      components={{
        IndicatorSeparator: () => null,
        DropdownIndicator: () => null,
        ClearIndicator: () => null,
        MultiValueLabel: ({ data, innerProps }) => (
          <div
            {...innerProps}
            className="flex items-center gap-1.5 text-[11px] px-1.5 py-0.5 text-foreground"
          >
            <span
              className="size-1.5 rounded-full shrink-0"
              style={{ backgroundColor: data.color }}
            />
            <span className="truncate max-w-[100px]">{data.label}</span>
          </div>
        ),
        Option: ({ data, innerProps, isFocused }) => (
          <div
            {...innerProps}
            className={cn(
              "flex items-center gap-2 text-xs px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
              isFocused && "bg-muted"
            )}
          >
            <span
              className="size-2 rounded-full shrink-0"
              style={{ backgroundColor: data.color }}
            />
            <span className="truncate">{data.label}</span>
          </div>
        ),
      }}
    />
  );
}
