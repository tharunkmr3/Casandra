"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  FilterHorizontalIcon,
  RefreshIcon,
  Download01Icon,
  UserGroupIcon,
  Settings01Icon,
  Delete02Icon,
  Cancel01Icon,
  MinusSignIcon,
  GiftIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FilterSubmenu } from "./filter-submenu";
import { FilterTag } from "./filter-tag";
import type { FilterOption, FilterTag as FilterTagType, ParticipantGroup } from "./types";

interface ParticipantsToolbarProps {
  // Filter props
  activeFilters: FilterTagType[];
  filterOptions: FilterOption[];
  isFilterOpen: boolean;
  setIsFilterOpen: (open: boolean) => void;
  filterSearchQuery: string;
  setFilterSearchQuery: (query: string) => void;
  getFilterLabel: (key: string, value: string) => string;
  onAddFilter: (key: string, value: string, isSelected?: boolean) => void;
  onRemoveFilter: (filterId: string) => void;
  onEditFilterKey: (filterId: string, newKey: string, icon?: string) => void;
  onEditFilterValue: (filterId: string, newValues: string[]) => void;
  onEditFilterIcon: (filterId: string, icon: string) => void;
  onClearAllFilters: () => void;

  // Selection props
  selectedCount: number;
  onClearSelection: () => void;

  // Bulk action props
  groups: ParticipantGroup[];
  onBulkAddToGroup: (groupId: string) => void;
  onBulkRemoveFromGroup: (groupId: string) => void;
  onOpenCreateGroup: () => void;
  onBulkDelete: () => void;
  onBulkEnableReward: () => void;
  onBulkDisableReward: () => void;

  // Stats props
  participantsCount: number;
  total: number;
  isLoading: boolean;
  isLoadingMore: boolean;

  // Action props
  onRefresh: () => void;
  onExport: () => void;
  onOpenManageGroups: () => void;
  onOpenManageColumns: () => void;
}

export function ParticipantsToolbar({
  activeFilters,
  filterOptions,
  isFilterOpen,
  setIsFilterOpen,
  filterSearchQuery,
  setFilterSearchQuery,
  getFilterLabel,
  onAddFilter,
  onRemoveFilter,
  onEditFilterKey,
  onEditFilterValue,
  onEditFilterIcon,
  onClearAllFilters,
  selectedCount,
  onClearSelection,
  groups,
  onBulkAddToGroup,
  onBulkRemoveFromGroup,
  onOpenCreateGroup,
  onBulkDelete,
  onBulkEnableReward,
  onBulkDisableReward,
  participantsCount,
  total,
  isLoading,
  isLoadingMore,
  onRefresh,
  onExport,
  onOpenManageGroups,
  onOpenManageColumns,
}: ParticipantsToolbarProps) {
  return (
    <div className="shrink-0 relative">
      <div className="min-h-12 px-3 py-2 border-b-[0.5px] border-border bg-background flex items-center gap-1">
        {/* Filter button and tags */}
        <div className="flex flex-grow items-center gap-1 flex-wrap">
          <Popover open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-6 text-[12px] px-2 gap-1.5 rounded-sm cursor-pointer border-none bg-foreground/15! hover:bg-foreground/15!"
              >
                <HugeiconsIcon icon={FilterHorizontalIcon} size={14} />
                Filters
              </Button>
            </PopoverTrigger>
            <PopoverContent className="min-w-[160px] max-w-[200px] p-0" align="start">
              <div className="p-1">
                <Input
                  placeholder="Add filter..."
                  value={filterSearchQuery}
                  onChange={(e) => setFilterSearchQuery(e.target.value)}
                  className="text-[13px] h-7 mb-1"
                />
                <div className="max-h-64 overflow-y-auto">
                  {filterOptions
                    .filter(opt =>
                      !filterSearchQuery ||
                      opt.label.toLowerCase().includes(filterSearchQuery.toLowerCase())
                    )
                    .map((option) => (
                      <FilterSubmenu
                        key={option.key}
                        option={option}
                        onSelect={(value, isSelected) => onAddFilter(option.key, value, isSelected)}
                        activeValues={activeFilters.find(f => f.key === option.key)?.values || []}
                      />
                    ))}
                  {filterOptions.filter(opt =>
                    !filterSearchQuery ||
                    opt.label.toLowerCase().includes(filterSearchQuery.toLowerCase())
                  ).length === 0 && (
                    <div className="px-2 py-4 text-center text-[13px] text-muted-foreground">
                      No filters found
                    </div>
                  )}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Filter tags */}
          {activeFilters.map((filter) => (
            <FilterTag
              key={filter.id}
              filter={filter}
              filterOptions={filterOptions}
              groups={groups}
              onRemove={() => onRemoveFilter(filter.id)}
              onEditKey={(newKey, icon) => onEditFilterKey(filter.id, newKey, icon)}
              onEditValue={(newValues) => onEditFilterValue(filter.id, newValues)}
              onEditIcon={(icon) => onEditFilterIcon(filter.id, icon)}
              getFilterLabel={getFilterLabel}
            />
          ))}

          {/* Clear all filters */}
          {activeFilters.length > 0 && (
            <button
              onClick={onClearAllFilters}
              className="text-[12px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded hover:bg-foreground/10 transition-colors"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Selected actions */}
        {selectedCount > 0 && (
          <div className="flex items-center gap-1 no-wrap">
            <span className="text-[12px] text-foreground/70 font-medium no-wrap whitespace-nowrap">
              {selectedCount} Selected
            </span>

            {/* Add to Group */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 cursor-pointer bg-foreground/10! hover:bg-foreground/15!"
                >
                  <HugeiconsIcon icon={Add01Icon} size={14} className="mr-1" />
                  Add to Group
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto min-w-[200px] max-w-[280px] p-0" align="start">
                <div className="p-1">
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    Select a group
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {groups.map((group) => (
                      <button
                        key={group.id}
                        onClick={() => onBulkAddToGroup(group.id)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors"
                      >
                        <div
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: group.color || "#3B82F6" }}
                        />
                        <span className="truncate">{group.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-border mt-1 pt-1">
                    <button
                      onClick={onOpenCreateGroup}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors text-blue-600 dark:text-blue-400"
                    >
                      <HugeiconsIcon icon={Add01Icon} size={14} className="shrink-0" />
                      <span>Create new group</span>
                    </button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Remove from Group */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 cursor-pointer bg-foreground/10! hover:bg-foreground/15!"
                >
                  <HugeiconsIcon icon={MinusSignIcon} size={14} className="mr-1" />
                  Remove from Group
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto min-w-[200px] max-w-[280px] p-0" align="start">
                <div className="p-1">
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    Select a group to remove from
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {groups.length === 0 ? (
                      <div className="px-2 py-4 text-center text-[13px] text-muted-foreground">
                        No groups available
                      </div>
                    ) : (
                      groups.map((group) => (
                        <button
                          key={group.id}
                          onClick={() => onBulkRemoveFromGroup(group.id)}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors"
                        >
                          <div
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: group.color || "#3B82F6" }}
                          />
                          <span className="truncate">{group.name}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Reward Toggle */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 cursor-pointer bg-foreground/10! hover:bg-foreground/15!"
                >
                  <HugeiconsIcon icon={GiftIcon} size={14} className="mr-1" />
                  Reward
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto min-w-[160px] p-0" align="start">
                <div className="p-1">
                  <button
                    onClick={onBulkEnableReward}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors"
                  >
                    Enable reward
                  </button>
                  <button
                    onClick={onBulkDisableReward}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-[13px] text-left hover:bg-muted transition-colors"
                  >
                    Disable reward
                  </button>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-destructive hover:text-destructive cursor-pointer bg-foreground/10! hover:bg-foreground/15!"
              onClick={onBulkDelete}
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-1" />
              Delete
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 cursor-pointer bg-foreground/10! hover:bg-foreground/15!"
              onClick={onClearSelection}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} />
            </Button>
          </div>
        )}

        <div className="flex-1" />

        {/* Right side actions */}
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-muted-foreground tabular-nums no-wrap whitespace-nowrap">
            {participantsCount} of {total}
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={onRefresh}
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  size={18}
                  className={isLoading || isLoadingMore ? "animate-spin" : ""}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Refresh</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={onExport}
              >
                <HugeiconsIcon icon={Download01Icon} size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Export CSV</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={onOpenManageGroups}
              >
                <HugeiconsIcon icon={UserGroupIcon} size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Manage Groups</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={onOpenManageColumns}
              >
                <HugeiconsIcon icon={Settings01Icon} size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Manage Columns</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Loading progress bar */}
      {isLoading && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500/20 overflow-hidden">
          <div
            className="h-full bg-blue-500"
            style={{
              animation: "progressBar 3s ease-out forwards",
            }}
          />
        </div>
      )}
    </div>
  );
}
