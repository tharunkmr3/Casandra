"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import ReactSelect, { ActionMeta, SelectInstance } from "react-select";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import type { ExtendedParticipant, ParticipantGroup } from "./types";

interface GroupOption {
  value: string;
  label: string;
  color: string;
}

interface GroupCellProps {
  participant: ExtendedParticipant;
  groups: ParticipantGroup[];
  onToggleGroup: (participant: ExtendedParticipant, group: ParticipantGroup, isInGroup: boolean) => void;
  onOpenManageGroups: () => void;
}

export function GroupCell({
  participant,
  groups,
  onToggleGroup,
  onOpenManageGroups,
}: GroupCellProps) {
  const selectRef = useRef<SelectInstance<GroupOption, true>>(null);
  const [menuIsOpen, setMenuIsOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const participantGroups = participant.groups || (participant.group ? [participant.group] : []);

  // Keep focus and menu open after state updates
  const keepFocus = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (selectRef.current) {
          selectRef.current.focus();
          if (!menuIsOpen) {
            setMenuIsOpen(true);
          }
        }
      });
    });
  }, [menuIsOpen]);

  // Convert groups to react-select options
  const options: GroupOption[] = useMemo(() =>
    groups.map(g => ({ value: g.id, label: g.name, color: g.color || "#3B82F6" })),
    [groups]
  );

  // Current selected values
  const selectedValues: GroupOption[] = useMemo(() =>
    participantGroups.map(g => ({ value: g.id, label: g.name, color: g.color || "#3B82F6" })),
    [participantGroups]
  );

  const handleChange = (newValue: readonly GroupOption[], actionMeta: ActionMeta<GroupOption>) => {
    setIsToggling(true);

    if ((actionMeta.action === "remove-value" || actionMeta.action === "pop-value") && actionMeta.removedValue) {
      const group = groups.find(g => g.id === actionMeta.removedValue?.value);
      if (group) {
        onToggleGroup(participant, group, true);
      }
    } else if (actionMeta.action === "select-option" && actionMeta.option) {
      const group = groups.find(g => g.id === actionMeta.option?.value);
      if (group) {
        onToggleGroup(participant, group, false);
      }
    } else if (actionMeta.action === "clear") {
      participantGroups.forEach(g => onToggleGroup(participant, g, true));
    }

    // Keep menu open and restore focus after a short delay
    setTimeout(() => {
      setIsToggling(false);
      keepFocus();
    }, 50);
  };

  // Refocus after state updates complete
  useEffect(() => {
    if (menuIsOpen && !isToggling) {
      keepFocus();
    }
  }, [selectedValues, menuIsOpen, isToggling, keepFocus]);

  return (
    <div className="h-full w-full" data-cell-interactive>
      <ReactSelect<GroupOption, true>
        ref={selectRef}
        isMulti
        value={selectedValues}
        options={options}
        onChange={handleChange}
        placeholder="Add group..."
        backspaceRemovesValue={true}
        isClearable={false}
        blurInputOnSelect={false}
        closeMenuOnSelect={false}
        menuIsOpen={menuIsOpen}
        onMenuOpen={() => {
          setMenuIsOpen(true);
          setIsToggling(false);
        }}
        onMenuClose={() => {
          if (!isToggling) {
            setMenuIsOpen(false);
          }
        }}
        onFocus={() => {
          setMenuIsOpen(true);
          setIsToggling(false);
        }}
        noOptionsMessage={() => (
          <button
            onClick={onOpenManageGroups}
            className="w-full flex items-center justify-center gap-1.5 py-1 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <HugeiconsIcon icon={Add01Icon} size={12} />
            Create group
          </button>
        )}
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
        menuPosition="fixed"
        unstyled
        classNames={{
          control: () => "min-h-[32px] cursor-text",
          valueContainer: () => "px-2 py-0.5 gap-1 flex flex-wrap",
          input: () => "text-[12px] text-foreground",
          placeholder: () => "text-[12px] text-muted-foreground",
          multiValue: () => "bg-foreground/10 rounded-[4px] flex items-center",
          multiValueLabel: () => "text-[11px] px-1.5 py-0.5 text-foreground",
          multiValueRemove: () => "px-1 text-muted-foreground hover:text-foreground cursor-pointer",
          menu: () => "bg-popover border border-border rounded-lg shadow-lg mt-1 overflow-hidden z-[100]",
          menuList: () => "p-1 bg-popover",
          menuPortal: () => "z-[100]",
          noOptionsMessage: () => "p-2 bg-popover",
          option: ({ isFocused }) => cn(
            "text-[12px] px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
            isFocused && "bg-muted"
          ),
        }}
        components={{
          IndicatorSeparator: () => null,
          DropdownIndicator: () => null,
          ClearIndicator: () => null,
          MultiValueLabel: ({ data, innerProps }) => (
            <div {...innerProps} className="flex items-center gap-1.5 text-[11px] px-1.5 py-0.5 text-foreground">
              <span
                className="size-1.5 rounded-full shrink-0"
                style={{ backgroundColor: data.color }}
              />
              <span className="truncate max-w-[80px]">{data.label}</span>
            </div>
          ),
          Option: ({ data, innerProps, isFocused }) => (
            <div
              {...innerProps}
              className={cn(
                "flex items-center gap-2 text-[12px] px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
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
    </div>
  );
}
