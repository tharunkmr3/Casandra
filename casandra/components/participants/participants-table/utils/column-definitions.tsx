"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { EditableCell } from "../../editable-cell";
import { GroupCell } from "../../group-cell";
import type { ExtendedParticipant, ParticipantGroup, ParticipantCustomColumn } from "../types";

interface BuildColumnsOptions {
  groups: ParticipantGroup[];
  customColumns: ParticipantCustomColumn[];
  onUpdateField: (participant: ExtendedParticipant, field: string, value: string) => void;
  onToggleGroup: (
    participant: ExtendedParticipant,
    group: ParticipantGroup,
    isInGroup: boolean
  ) => void;
  onToggleReward: (participant: ExtendedParticipant, enabled: boolean) => void;
  onOpenManageGroups: () => void;
  getColumnSuggestions: (key: string, isCustomField?: boolean) => string[];
  isCellSelected: (rowIndex: number, columnId: string) => boolean;
  handleCellClick: (rowIndex: number, columnId: string, e: React.MouseEvent) => void;
}

export function buildColumns({
  groups,
  customColumns,
  onUpdateField,
  onToggleGroup,
  onToggleReward,
  onOpenManageGroups,
  getColumnSuggestions,
  isCellSelected,
  handleCellClick,
}: BuildColumnsOptions): ColumnDef<ExtendedParticipant>[] {
  const baseColumns: ColumnDef<ExtendedParticipant>[] = [
    // Row number with checkbox
    {
      id: "rowNumber",
      size: 48,
      minSize: 48,
      maxSize: 48,
      enableResizing: false,
      header: ({ table }) => (
        <div className="flex items-center justify-center w-full">
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
            data-cell-interactive
            className="cursor-pointer transition-transform duration-150 active:scale-95"
          />
        </div>
      ),
      cell: ({ row }) => {
        const rowNumber = row.original._rowNumber || row.index + 1;
        const isSelected = row.getIsSelected();
        return (
          <div className="flex items-center justify-center relative">
            <span
              className={cn(
                "text-xs text-muted-foreground/50 tabular-nums transition-opacity duration-150",
                "group-hover:opacity-0",
                isSelected && "opacity-0"
              )}
            >
              {rowNumber}
            </span>
            <Checkbox
              checked={isSelected}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Select row"
              data-cell-interactive
              className={cn(
                "cursor-pointer absolute transition-all duration-150 active:scale-95",
                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
            />
          </div>
        );
      },
    },
    // Name
    {
      id: "full_name",
      accessorKey: "full_name",
      header: "Name",
      size: 180,
      minSize: 120,
      cell: ({ row }) => {
        const participant = row.original;
        const name =
          participant.full_name ||
          `${participant.first_name || ""} ${participant.last_name || ""}`.trim() ||
          participant.email.split("@")[0];
        return (
          <EditableCell
            value={participant.full_name}
            onSave={(value) => onUpdateField(participant, "full_name", value)}
            placeholder={name}
            suggestions={getColumnSuggestions("full_name")}
            isSelected={isCellSelected(row.index, "full_name")}
            onCellClick={(e) => handleCellClick(row.index, "full_name", e)}
          />
        );
      },
    },
    // Email
    {
      id: "email",
      accessorKey: "email",
      header: "Email",
      size: 220,
      minSize: 150,
      cell: ({ row }) => {
        const participant = row.original;
        return (
          <EditableCell
            value={participant.email}
            onSave={(value) => onUpdateField(participant, "email", value)}
            placeholder="Add email"
            suggestions={getColumnSuggestions("email")}
            isSelected={isCellSelected(row.index, "email")}
            onCellClick={(e) => handleCellClick(row.index, "email", e)}
          />
        );
      },
    },
    // Phone
    {
      id: "phone",
      accessorKey: "phone",
      header: "Phone",
      size: 140,
      minSize: 100,
      cell: ({ row }) => {
        const participant = row.original;
        return (
          <EditableCell
            value={participant.phone}
            onSave={(value) => onUpdateField(participant, "phone", value)}
            placeholder="Add phone"
            suggestions={getColumnSuggestions("phone")}
            isSelected={isCellSelected(row.index, "phone")}
            onCellClick={(e) => handleCellClick(row.index, "phone", e)}
          />
        );
      },
    },
    // Groups
    {
      id: "group",
      accessorFn: (row) => row.groups?.map((g) => g.name).join(", ") || row.group?.name,
      header: "Groups",
      size: 200,
      minSize: 120,
      cell: ({ row }) => {
        const participant = row.original;
        return (
          <GroupCell
            participant={participant}
            groups={groups}
            onToggleGroup={onToggleGroup}
            onOpenManageGroups={onOpenManageGroups}
          />
        );
      },
    },
    // Reward
    {
      id: "reward_enabled",
      accessorKey: "reward_enabled",
      header: "Reward",
      size: 80,
      minSize: 60,
      cell: ({ row }) => {
        const participant = row.original;
        const isEnabled = participant.reward_enabled !== false;
        return (
          <div className="flex items-center justify-center px-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={(checked) => onToggleReward(participant, checked)}
                    className="cursor-pointer scale-75"
                    data-cell-interactive
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>{isEnabled ? "Eligible for rewards" : "Not eligible for rewards"}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        );
      },
    },
  ];

  // Add custom columns
  const visibleCustomColumns = customColumns.filter((col) => col.is_visible);

  for (const customCol of visibleCustomColumns) {
    const colKey = customCol.key;
    baseColumns.push({
      id: colKey,
      accessorFn: (row) => row.custom_fields?.[colKey] as string | number | null,
      header: customCol.name,
      size: 130,
      minSize: 80,
      cell: ({ row }) => {
        const participant = row.original;
        const value = participant.custom_fields?.[colKey] as string | number | null;

        return (
          <EditableCell
            value={value}
            onSave={(newValue) => onUpdateField(participant, colKey, newValue)}
            type={customCol.column_type}
            options={customCol.options}
            placeholder={`Add ${customCol.name.toLowerCase()}`}
            suggestions={
              customCol.column_type === "text" || customCol.column_type === "number"
                ? getColumnSuggestions(colKey, true)
                : undefined
            }
            isSelected={isCellSelected(row.index, colKey)}
            onCellClick={(e) => handleCellClick(row.index, colKey, e)}
          />
        );
      },
    });
  }

  // Add fixed end columns
  baseColumns.push(
    {
      id: "products",
      accessorFn: (row) => row.linked_products_count,
      header: "Products",
      size: 100,
      minSize: 80,
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground/70 tabular-nums px-3">
          {row.original.linked_products_count || 0}
        </span>
      ),
    },
    {
      id: "tests",
      accessorKey: "total_tests_completed",
      header: "Tests",
      size: 80,
      minSize: 60,
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground/70 tabular-nums px-3">
          {row.original.total_tests_completed}
        </span>
      ),
    }
  );

  return baseColumns;
}
