"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  Delete02Icon,
  Download01Icon,
  Settings01Icon,
  Cancel01Icon,
  RefreshIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Table, Column } from "@tanstack/react-table";
import type { StudyResponse } from "@/lib/api";
import type { QuestionInfo } from "./use-responses";

interface ResponsesToolbarProps {
  table: Table<StudyResponse>;
  questions: QuestionInfo[];
  searchInput: string;
  statusFilter: string;
  responseTypeFilter: "all" | "participant" | "test";
  totalResponses: number;
  selectedCount: number;
  isLoading: boolean;
  isSearching: boolean;
  hasResponses: boolean;
  hasRewards: boolean;
  selectedHavePendingRewards: boolean;
  selectedHaveRewards: boolean;
  allSelectedHaveRewards: boolean;
  isApprovingRewards: boolean;
  onSearchChange: (value: string) => void;
  onStatusChange: (status: string) => void;
  onResponseTypeChange: (type: "all" | "participant" | "test") => void;
  onBulkDelete: () => void;
  onApproveRewards: () => void;
  onClearSelection: () => void;
  onRefresh: () => void;
  onExport: () => void;
}

const STATUS_TABS = [
  { value: "all", label: "All status" },
  { value: "completed", label: "Completed" },
  { value: "in_progress", label: "In Progress" },
  { value: "abandoned", label: "Abandoned" },
];

const RESPONSE_TYPE_TABS = [
  { value: "participant" as const, label: "Participants" },
  { value: "test" as const, label: "Test" },
  { value: "all" as const, label: "All" },
];

export function ResponsesToolbar({
  table,
  questions,
  searchInput,
  statusFilter,
  responseTypeFilter,
  totalResponses,
  selectedCount,
  isLoading,
  isSearching,
  hasResponses,
  hasRewards,
  selectedHavePendingRewards,
  selectedHaveRewards,
  allSelectedHaveRewards,
  isApprovingRewards,
  onSearchChange,
  onStatusChange,
  onResponseTypeChange,
  onBulkDelete,
  onApproveRewards,
  onClearSelection,
  onRefresh,
  onExport,
}: ResponsesToolbarProps) {
  const getColumnDisplayName = (column: Column<StudyResponse, unknown>) => {
    const headerContent = column.columnDef.header;
    let displayName = column.id;

    if (typeof headerContent === "string") {
      displayName = headerContent;
    } else if (column.id.startsWith("q_")) {
      const q = questions.find((q) => `q_${q.questionId}` === column.id);
      displayName = q ? q.questionText : column.id;
    }

    return displayName;
  };

  return (
    <div className="shrink-0 h-12 px-3 border-b-[0.5px] border-border bg-background flex items-center gap-3">
      {/* Search */}
      <div className="relative flex items-center bg-foreground/10 rounded-sm px-2 py-1 min-w-[180px]">
        <HugeiconsIcon icon={Search01Icon} size={14} className="text-muted-foreground shrink-0" />
        <input
          type="text"
          placeholder="Search participants..."
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          className="bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground ml-1.5 w-full"
        />
      </div>

      {/* Response type toggle */}
      <div className="flex items-center border-[0.5px] border-border rounded-sm overflow-hidden">
        {RESPONSE_TYPE_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => onResponseTypeChange(tab.value)}
            className={cn(
              "px-2.5 py-1 text-xs transition-colors cursor-pointer",
              responseTypeFilter === tab.value
                ? "bg-foreground/10 text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="h-5 w-px bg-border" />

      {/* Tab-style status filter */}
      <div className="flex items-center">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => onStatusChange(tab.value)}
            className={cn(
              "px-3 py-1 text-xs rounded-sm transition-colors cursor-pointer animate-in fade-in-0 zoom-in-95",
              statusFilter === tab.value
                ? "bg-foreground/10 text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Selected actions */}
      {selectedCount > 0 && (
        <div className="flex items-center gap-2 px-2 py-1 bg-muted rounded-lg">
          <span className="text-sm font-medium">{selectedCount} selected</span>
          {hasRewards && selectedHavePendingRewards && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 cursor-pointer"
              onClick={onApproveRewards}
              disabled={isApprovingRewards}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="mr-1" />
              {isApprovingRewards ? "Approving..." : "Approve Rewards"}
            </Button>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-7 cursor-pointer",
                    allSelectedHaveRewards
                      ? "text-muted-foreground hover:text-muted-foreground opacity-50 cursor-not-allowed"
                      : "text-destructive hover:text-destructive"
                  )}
                  onClick={onBulkDelete}
                  disabled={allSelectedHaveRewards}
                >
                  <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-1" />
                  Delete
                </Button>
              </span>
            </TooltipTrigger>
            {allSelectedHaveRewards && (
              <TooltipContent side="bottom">
                Cannot delete responses with rewards
              </TooltipContent>
            )}
          </Tooltip>
          <Button variant="ghost" size="sm" className="h-7 cursor-pointer" onClick={onClearSelection}>
            <HugeiconsIcon icon={Cancel01Icon} size={14} />
          </Button>
        </div>
      )}

      <div className="flex-1" />

      {/* Right side actions */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {totalResponses} {totalResponses === 1 ? "response" : "responses"}
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8 cursor-pointer" onClick={onRefresh}>
              <HugeiconsIcon
                icon={RefreshIcon}
                size={18}
                className={isLoading || isSearching ? "animate-spin" : ""}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Refresh</TooltipContent>
        </Tooltip>

        {hasResponses && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8 cursor-pointer" onClick={onExport}>
                  <HugeiconsIcon icon={Download01Icon} size={18} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Export CSV</TooltipContent>
            </Tooltip>

            {/* Column visibility */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8 cursor-pointer">
                  <HugeiconsIcon icon={Settings01Icon} size={18} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 max-h-80 overflow-auto">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="cursor-pointer capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    >
                      <span className="truncate">{getColumnDisplayName(column)}</span>
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </div>
  );
}
