"use client";

import { flexRender, Row } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import type { ExtendedParticipant } from "../types";

interface TableBodyProps {
  rows: Row<ExtendedParticipant>[];
}

export function TableBody({ rows }: TableBodyProps) {
  return (
    <tbody>
      {rows.map((row) => {
        const visibleCells = row.getVisibleCells();
        const isSelected = row.getIsSelected();
        return (
          <tr
            key={row.id}
            className={cn(
              "group transition-colors",
              "border-b border-border/60",
              isSelected
                ? "bg-blue-50/50 dark:bg-blue-950/20"
                : "bg-background hover:bg-muted/20"
            )}
          >
            {visibleCells.map((cell, cellIndex) => {
              const isFirstColumn = cell.column.id === "rowNumber";
              const isLastColumn = cellIndex === visibleCells.length - 1;
              const isEditableCell = !["rowNumber", "email", "products", "tests", "earnings"].includes(
                cell.column.id
              );
              return (
                <td
                  key={cell.id}
                  className={cn(
                    "transition-colors duration-150 border-b border-border/40",
                    isEditableCell ? "p-0" : "py-2",
                    isFirstColumn ? "px-0" : !isEditableCell && "px-3",
                    !isLastColumn && "border-r border-border/50",
                    isFirstColumn &&
                      "sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-950/30"
                      : "bg-background group-hover:bg-[#252525]"
                  )}
                  style={{ width: cell.column.getSize() }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              );
            })}
          </tr>
        );
      })}
    </tbody>
  );
}
