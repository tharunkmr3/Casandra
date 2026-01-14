"use client";

import { useState, useEffect, useRef } from "react";
import {
  ColumnSizingState,
  VisibilityState,
  ColumnOrderState,
} from "@tanstack/react-table";

const TABLE_PREFS_KEY = "participants-table-prefs";

export function useTablePreferences() {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [tablePrefsLoaded, setTablePrefsLoaded] = useState(false);

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load preferences
  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem(TABLE_PREFS_KEY);
      if (savedPrefs) {
        const prefs = JSON.parse(savedPrefs);
        if (prefs.columnSizing) setColumnSizing(prefs.columnSizing);
        if (prefs.columnVisibility) setColumnVisibility(prefs.columnVisibility);
        if (prefs.columnOrder && prefs.columnOrder.length > 0) setColumnOrder(prefs.columnOrder);
      }
    } catch {
      // Ignore
    }
    setTablePrefsLoaded(true);
  }, []);

  // Save preferences with debounce
  useEffect(() => {
    if (!tablePrefsLoaded) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      const prefs = { columnSizing, columnVisibility, columnOrder };
      localStorage.setItem(TABLE_PREFS_KEY, JSON.stringify(prefs));
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [columnSizing, columnVisibility, columnOrder, tablePrefsLoaded]);

  const updateColumnVisibility = (columnId: string, isVisible: boolean) => {
    setColumnVisibility((prev) => ({ ...prev, [columnId]: isVisible }));
  };

  return {
    columnSizing,
    setColumnSizing,
    columnVisibility,
    setColumnVisibility,
    columnOrder,
    setColumnOrder,
    tablePrefsLoaded,
    updateColumnVisibility,
  };
}
