"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { Study } from "@/lib/api";
import { StudyCard } from "./study-card";

interface StudiesGridProps {
  studies: Study[];
  isLoading: boolean;
  editingStudyId: string | null;
  hoveredStudyId: string | null;
  filterStatus: string;
  filterProduct: string;
  searchInput: string;
  getProductName: (productId: string) => string;
  onHover: (id: string | null) => void;
  onRename: (studyId: string, newName: string) => void;
  onStartRename: (studyId: string, e: React.MouseEvent) => void;
  onDuplicate: (study: Study, e: React.MouseEvent) => void;
  onDelete: (studyId: string, e: React.MouseEvent) => void;
  onCancelEdit: () => void;
}

export function StudiesGrid({
  studies,
  isLoading,
  editingStudyId,
  hoveredStudyId,
  filterStatus,
  filterProduct,
  searchInput,
  getProductName,
  onHover,
  onRename,
  onStartRename,
  onDuplicate,
  onDelete,
  onCancelEdit,
}: StudiesGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((j) => (
          <Skeleton key={j} className="h-52 rounded-lg" />
        ))}
      </div>
    );
  }

  if (studies.length === 0) {
    const hasFilters =
      filterStatus !== "all" || filterProduct !== "all" || searchInput.trim();

    return (
      <div className="flex flex-col items-center justify-center py-30 text-center">
        <h2 className="text-sm mb-2 text-muted-foreground">
          {hasFilters ? "No studies match your filters" : "No studies yet"}
        </h2>
        {!hasFilters && (
          <p className="text-sm text-muted-foreground max-w-md">
            Click &quot;New study&quot; to create your first study.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {studies.map((study, index) => (
        <StudyCard
          key={study.id}
          study={study}
          productName={getProductName(study.product_id)}
          isEditing={editingStudyId === study.id}
          isHovered={hoveredStudyId === study.id}
          isPriorityImage={index < 4}
          onHover={onHover}
          onRename={onRename}
          onStartRename={onStartRename}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onCancelEdit={onCancelEdit}
        />
      ))}
    </div>
  );
}
