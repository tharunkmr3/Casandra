"use client";

import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import type { ExtendedParticipant, CellSelection } from "../types";

interface UseCellSelectionProps {
  participants: ExtendedParticipant[];
  onUpdateField: (participant: ExtendedParticipant, field: string, value: string) => void;
}

export function useCellSelection({ participants, onUpdateField }: UseCellSelectionProps) {
  const [selectedCells, setSelectedCells] = useState<CellSelection[]>([]);
  const [selectionAnchor, setSelectionAnchor] = useState<CellSelection | null>(null);

  const handleCellClick = useCallback(
    (rowIndex: number, columnId: string, e: React.MouseEvent) => {
      const newCell = { rowIndex, columnId };

      if (e.shiftKey && selectionAnchor) {
        const minRow = Math.min(selectionAnchor.rowIndex, rowIndex);
        const maxRow = Math.max(selectionAnchor.rowIndex, rowIndex);

        const newSelection: CellSelection[] = [];
        for (let r = minRow; r <= maxRow; r++) {
          newSelection.push({ rowIndex: r, columnId });
        }
        setSelectedCells(newSelection);
      } else if (e.metaKey || e.ctrlKey) {
        const isSelected = selectedCells.some(
          (c) => c.rowIndex === rowIndex && c.columnId === columnId
        );
        if (isSelected) {
          setSelectedCells(
            selectedCells.filter((c) => !(c.rowIndex === rowIndex && c.columnId === columnId))
          );
        } else {
          setSelectedCells([...selectedCells, newCell]);
          setSelectionAnchor(newCell);
        }
      } else {
        setSelectedCells([newCell]);
        setSelectionAnchor(newCell);
      }
    },
    [selectedCells, selectionAnchor]
  );

  const isCellSelected = useCallback(
    (rowIndex: number, columnId: string) => {
      return selectedCells.some((c) => c.rowIndex === rowIndex && c.columnId === columnId);
    },
    [selectedCells]
  );

  const clearSelection = useCallback(() => {
    setSelectedCells([]);
    setSelectionAnchor(null);
  }, []);

  // Handle paste event
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (selectedCells.length === 0) return;

      const pastedText = e.clipboardData?.getData("text");
      if (!pastedText) return;

      e.preventDefault();

      const rows = pastedText.split("\n").filter((r) => r.trim());
      if (rows.length === 0) return;

      const sortedCells = [...selectedCells].sort((a, b) => a.rowIndex - b.rowIndex);
      const startRowIndex = sortedCells[0].rowIndex;
      const columnId = sortedCells[0].columnId;

      for (let i = 0; i < rows.length; i++) {
        const targetRowIndex = startRowIndex + i;
        if (targetRowIndex >= participants.length) break;

        const participant = participants[targetRowIndex];
        if (!participant) continue;

        const value = rows[i].trim();
        onUpdateField(participant, columnId, value);
      }

      clearSelection();
      toast.success(
        `Pasted data into ${Math.min(rows.length, participants.length - startRowIndex)} cell(s)`
      );
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [selectedCells, participants, onUpdateField, clearSelection]);

  // Clear cell selection when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-cell-selectable], [data-cell-interactive]")) {
        clearSelection();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [clearSelection]);

  return {
    selectedCells,
    handleCellClick,
    isCellSelected,
    clearSelection,
  };
}
