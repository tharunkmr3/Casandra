"use client";

import { useState, useMemo, useCallback } from "react";
import type { FilterTag, FilterOption, ParticipantGroup, ParticipantCustomColumn, ExtendedParticipant } from "../types";

interface UseParticipantFiltersOptions {
  groups: ParticipantGroup[];
  customColumns: ParticipantCustomColumn[];
  participants: ExtendedParticipant[];
  // Optional external state management - if provided, the hook will use these instead of internal state
  externalFilters?: FilterTag[];
  onFiltersChange?: (filters: FilterTag[]) => void;
}

export function useParticipantFilters({
  groups,
  customColumns,
  participants,
  externalFilters,
  onFiltersChange,
}: UseParticipantFiltersOptions) {
  const [internalFilters, setInternalFilters] = useState<FilterTag[]>([]);

  // Use external state if provided, otherwise use internal state
  const activeFilters = externalFilters ?? internalFilters;
  const setActiveFilters = onFiltersChange ?? setInternalFilters;
  const [filterIcons, setFilterIcons] = useState<Record<string, string>>({});
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterSearchQuery, setFilterSearchQuery] = useState("");

  // Get unique values from participants for filters
  const getUniqueValues = useCallback((key: string, _type?: string) => {
    const values = new Set<string>();
    participants.forEach(p => {
      let value: string | null = null;
      if (key === "full_name") {
        value = p.full_name || `${p.first_name || ""} ${p.last_name || ""}`.trim() || null;
      } else if (key === "email") {
        value = p.email || null;
      } else if (key === "phone") {
        value = p.phone || null;
      } else if (key === "products") {
        value = String(p.linked_products_count || 0);
      } else if (key === "tests") {
        value = String(p.total_tests_completed || 0);
      } else if (key === "earnings") {
        value = String(p.total_earnings || 0);
      } else if (p.custom_fields && p.custom_fields[key] !== undefined && p.custom_fields[key] !== null) {
        value = String(p.custom_fields[key]);
      }
      if (value !== null && value !== "") {
        values.add(value);
      }
    });
    return Array.from(values).sort().slice(0, 100).map(v => ({ value: v, label: v }));
  }, [participants]);

  // Build filter options
  const filterOptions: FilterOption[] = useMemo(() => {
    const options: FilterOption[] = [
      {
        key: "full_name",
        label: "Name",
        icon: filterIcons["full_name"] || "UserIcon",
        options: getUniqueValues("full_name"),
        multiSelect: true,
        type: "text",
      },
      {
        key: "email",
        label: "Email",
        icon: filterIcons["email"] || "Mail01Icon",
        options: getUniqueValues("email"),
        multiSelect: true,
        type: "text",
      },
      {
        key: "phone",
        label: "Phone",
        icon: filterIcons["phone"] || "AiPhone01Icon",
        options: getUniqueValues("phone"),
        multiSelect: true,
        type: "text",
      },
      {
        key: "group_id",
        label: "Group",
        icon: filterIcons["group_id"] || "UserGroupIcon",
        options: groups.map(g => ({ value: g.id, label: g.name, color: g.color })),
        multiSelect: true,
        type: "select",
      },
      {
        key: "products",
        label: "Products",
        icon: filterIcons["products"] || "File01Icon",
        options: getUniqueValues("products"),
        multiSelect: true,
        type: "number",
      },
      {
        key: "tests",
        label: "Tests",
        icon: filterIcons["tests"] || "Chart01Icon",
        options: getUniqueValues("tests"),
        multiSelect: true,
        type: "number",
      },
      {
        key: "earnings",
        label: "Earnings",
        icon: filterIcons["earnings"] || "Wallet01Icon",
        options: getUniqueValues("earnings"),
        multiSelect: true,
        type: "number",
      },
      {
        key: "reward_enabled",
        label: "Reward",
        icon: filterIcons["reward_enabled"] || "GiftIcon",
        options: [
          { value: "true", label: "Enabled" },
          { value: "false", label: "Disabled" },
        ],
        multiSelect: false,
        type: "boolean",
      },
    ];

    // Add custom columns
    customColumns.forEach(col => {
      let colOptions: Array<{ value: string; label: string; color?: string }> = [];

      if (col.column_type === "select" && col.options) {
        colOptions = col.options;
      } else if (col.column_type === "boolean") {
        colOptions = [
          { value: "true", label: "Yes" },
          { value: "false", label: "No" },
        ];
      } else {
        colOptions = getUniqueValues(col.key, col.column_type);
      }

      options.push({
        key: col.key,
        label: col.name,
        icon: filterIcons[col.key] || "Tag01Icon",
        options: colOptions,
        multiSelect: true,
        type: col.column_type,
      });
    });

    return options;
  }, [groups, customColumns, filterIcons, getUniqueValues]);

  const getFilterLabel = useCallback((key: string, value: string) => {
    const filterOption = filterOptions.find(f => f.key === key);
    if (!filterOption) return value;

    if (key === "group_id") {
      const group = groups.find(g => g.id === value);
      return group?.name || value;
    }

    if (key === "reward_enabled") {
      return value === "true" ? "Enabled" : "Disabled";
    }

    if (key.startsWith("custom_") || customColumns.some(c => c.key === key)) {
      const customCol = customColumns.find(c => c.key === key);
      if (customCol?.column_type === "select" && customCol.options) {
        const option = customCol.options.find(o => o.value === value);
        if (option) return option.label;
      }
      if (customCol?.column_type === "boolean") {
        return value === "true" ? "Yes" : value === "false" ? "No" : value;
      }
    }

    if (key === "earnings") {
      return `$${parseFloat(value).toFixed(2)}`;
    }

    const option = filterOption.options.find(o => o.value === value);
    return option?.label || value;
  }, [filterOptions, groups, customColumns]);

  const handleAddFilter = useCallback((key: string, value: string, isSelected?: boolean) => {
    const filterOption = filterOptions.find(f => f.key === key);
    const icon = filterOption?.icon || undefined;
    const isMultiSelect = filterOption?.multiSelect ?? true;

    setActiveFilters(prev => {
      const existing = prev.find(f => f.key === key);
      if (existing) {
        // If isSelected is true, we're toggling off (removing the value)
        if (isSelected) {
          const newValues = existing.values.filter(v => v !== value);
          // If no values left, remove the entire filter
          if (newValues.length === 0) {
            return prev.filter(f => f.key !== key);
          }
          return prev.map(f =>
            f.key === key
              ? { ...f, values: newValues }
              : f
          );
        }
        // Adding a new value
        if (existing.values.includes(value)) return prev;
        return prev.map(f =>
          f.key === key
            ? { ...f, values: [...f.values, value] }
            : f
        );
      }
      // Create new filter only if we're adding (not removing)
      if (isSelected) return prev;
      return [...prev, { id: `${key}-${Date.now()}`, key, values: [value], icon }];
    });

    if (icon) {
      setFilterIcons(prev => ({ ...prev, [key]: icon }));
    }

    // Only close the filter popover for single-select filters
    if (!isMultiSelect) {
      setIsFilterOpen(false);
    }
  }, [filterOptions]);

  const handleRemoveFilter = useCallback((filterId: string) => {
    setActiveFilters(prev => prev.filter(f => f.id !== filterId));
  }, []);

  const handleEditFilterKey = useCallback((filterId: string, newKey: string, icon?: string) => {
    setActiveFilters(prev => prev.map(f =>
      f.id === filterId ? { ...f, key: newKey, values: [], icon } : f
    ));

    if (icon) {
      setFilterIcons(prev => ({ ...prev, [newKey]: icon }));
    }
  }, []);

  const handleEditFilterValue = useCallback((filterId: string, newValues: string[]) => {
    setActiveFilters(prev => prev.map(f =>
      f.id === filterId ? { ...f, values: newValues } : f
    ));
  }, []);

  const handleEditFilterIcon = useCallback((filterId: string, icon: string) => {
    const filter = activeFilters.find(f => f.id === filterId);
    if (filter) {
      setActiveFilters(prev => prev.map(f =>
        f.id === filterId ? { ...f, icon } : f
      ));
      setFilterIcons(prev => ({ ...prev, [filter.key]: icon }));
    }
  }, [activeFilters]);

  const clearAllFilters = useCallback(() => {
    setActiveFilters([]);
  }, []);

  return {
    activeFilters,
    filterOptions,
    isFilterOpen,
    setIsFilterOpen,
    filterSearchQuery,
    setFilterSearchQuery,
    getFilterLabel,
    handleAddFilter,
    handleRemoveFilter,
    handleEditFilterKey,
    handleEditFilterValue,
    handleEditFilterIcon,
    clearAllFilters,
  };
}
