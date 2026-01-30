"use client";

import { useState, useCallback } from "react";
import { RowSelectionState } from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, CircleArrowUp02Icon } from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { toast } from "sonner";
import {
  AddParticipantPanel,
  ManageColumnsDialog,
  ImportDialog,
  ManageGroupsDialog,
  CreateGroupDialog,
  ParticipantsToolbar,
  ParticipantsTable,
  useParticipants,
  useParticipantFilters,
  useTablePreferences,
  type ExtendedParticipant,
} from "@/components/participants";

export default function ParticipantsPage() {
  // Search state
  const [searchQuery] = useState("");
  const [searchInput] = useState("");

  // Filter state - owned by the page and shared between hooks
  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; key: string; values: string[]; icon?: string }>>([]);

  // Participants data hook - uses the shared filter state
  const {
    participants,
    groups,
    customColumns,
    isLoading,
    isLoadingMore,
    total,
    hasMore,
    fetchParticipants,
    fetchGroups,
    fetchCustomColumns,
    updateParticipantField,
    toggleParticipantGroup,
    toggleParticipantReward,
    bulkToggleReward,
    refreshParticipants,
  } = useParticipants({ activeFilters, searchQuery });

  // Filter hook - uses external state management so filters are shared
  const filters = useParticipantFilters({
    groups,
    customColumns,
    participants,
    externalFilters: activeFilters,
    onFiltersChange: setActiveFilters,
  });

  // Table preferences
  const {
    columnSizing,
    setColumnSizing,
    columnVisibility,
    setColumnVisibility,
    columnOrder,
    setColumnOrder,
    updateColumnVisibility,
  } = useTablePreferences();

  // UI state
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<ExtendedParticipant | null>(null);
  const [isManageColumnsOpen, setIsManageColumnsOpen] = useState(false);
  const [isManageGroupsOpen, setIsManageGroupsOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [pendingGroupParticipants, setPendingGroupParticipants] = useState<string[]>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const selectedCount = Object.keys(rowSelection).length;

  // Handlers
  const handleAddParticipant = () => {
    setEditingParticipant(null);
    setIsPanelOpen(true);
  };

  const handlePanelClose = () => {
    setIsPanelOpen(false);
    setEditingParticipant(null);
  };

  const handleParticipantSaved = () => {
    refreshParticipants();
    handlePanelClose();
  };

  const handleColumnsChange = () => {
    fetchCustomColumns();
  };

  const handleGroupsChange = () => {
    fetchGroups();
  };

  const handleImportSuccess = () => {
    refreshParticipants();
    fetchCustomColumns();
  };

  // Bulk actions
  const handleBulkDelete = async () => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    if (!confirm(`Delete ${selectedIds.length} participant(s)?`)) return;

    for (const id of selectedIds) {
      await api.deleteParticipant(id);
    }
    setRowSelection({});
    refreshParticipants();
  };

  const handleBulkAddToGroup = async (groupId: string) => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    if (selectedIds.length === 0) return;

    try {
      const result = await api.bulkAddToGroup(selectedIds, groupId);
      if (result.success) {
        toast.success(result.message || `Added ${selectedIds.length} participant(s) to group`);
        setRowSelection({});
        refreshParticipants();
      } else {
        toast.error(result.message || "Failed to add participants to group");
      }
    } catch (error) {
      console.error("Bulk add to group error:", error);
      toast.error("Failed to add participants to group");
    }
  };

  const handleBulkRemoveFromGroup = async (groupId: string) => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    if (selectedIds.length === 0) return;

    try {
      const result = await api.bulkRemoveFromGroup(selectedIds, groupId);
      if (result.success) {
        toast.success(result.message || `Removed ${selectedIds.length} participant(s) from group`);
        setRowSelection({});
        refreshParticipants();
      } else {
        toast.error(result.message || "Failed to remove participants from group");
      }
    } catch (error) {
      console.error("Bulk remove from group error:", error);
      toast.error("Failed to remove participants from group");
    }
  };

  const handleOpenCreateGroupWithParticipants = () => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    setPendingGroupParticipants(selectedIds);
    setIsCreateGroupOpen(true);
  };

  const handleGroupCreatedWithParticipants = async (groupId: string) => {
    if (pendingGroupParticipants.length > 0) {
      try {
        const result = await api.bulkAddToGroup(pendingGroupParticipants, groupId);
        if (result.success) {
          toast.success(`Created group and added ${pendingGroupParticipants.length} participant(s)`);
          setRowSelection({});
          refreshParticipants();
        }
      } catch (error) {
        console.error("Failed to add participants to new group:", error);
        toast.error("Group created but failed to add participants");
      }
    }
    setPendingGroupParticipants([]);
    setIsCreateGroupOpen(false);
    fetchGroups();
  };

  const handleBulkEnableReward = async () => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    if (selectedIds.length === 0) return;

    const result = await bulkToggleReward(selectedIds, true);
    if (result.success) {
      toast.success(result.message);
      setRowSelection({});
    } else {
      toast.error(result.message);
    }
  };

  const handleBulkDisableReward = async () => {
    const selectedIds = Object.keys(rowSelection).filter(Boolean);
    if (selectedIds.length === 0) return;

    const result = await bulkToggleReward(selectedIds, false);
    if (result.success) {
      toast.success(result.message);
      setRowSelection({});
    } else {
      toast.error(result.message);
    }
  };

  const handleExport = useCallback(() => {
    const standardHeaders = ["Name", "Email", "Phone", "Group"];
    const customHeaders = customColumns.filter((c) => c.is_visible).map((c) => c.name);
    const fixedHeaders = ["Products", "Tests Completed", "Earnings"];
    const headers = [...standardHeaders, ...customHeaders, ...fixedHeaders];

    const rows = participants.map((p) => {
      const standardValues = [
        p.full_name || `${p.first_name || ""} ${p.last_name || ""}`.trim() || "",
        p.email,
        p.phone || "",
        p.group?.name || "",
      ];

      const customValues = customColumns
        .filter((c) => c.is_visible)
        .map((c) => {
          const val = p.custom_fields?.[c.key];
          return val !== undefined && val !== null ? String(val) : "";
        });

      const fixedValues = [
        p.linked_products_count || 0,
        p.total_tests_completed,
        p.total_earnings || 0,
      ];

      return [...standardValues, ...customValues, ...fixedValues];
    });

    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "participants.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [participants, customColumns]);

  // Loading state
  if (isLoading && participants.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Participants">
          <Button
            size="lg"
            className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
            Add Participant
          </Button>
        </PageHeader>
        <MainPanel noPadding>
          <div className="h-full flex flex-col">
            <div className="p-4 border-b-[0.5px] border-border flex items-center gap-3">
              <Skeleton className="h-9 w-64" />
              <Skeleton className="h-9 w-32" />
            </div>
            <div className="flex-1 p-4">
              <Skeleton className="h-12 w-full mb-2" />
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full mb-1" />
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Participants">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="lg"
            className="cursor-pointer rounded-sm"
            onClick={() => setIsImportOpen(true)}
          >
            <HugeiconsIcon icon={CircleArrowUp02Icon} size={16} />
            Upload
          </Button>
          <Button
            size="lg"
            className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
            onClick={handleAddParticipant}
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
            Add Participant
          </Button>
        </div>
      </PageHeader>

      <MainPanel noPadding>
        <div className="h-full w-full flex overflow-hidden overscroll-contain min-w-0">
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <ParticipantsToolbar
              activeFilters={filters.activeFilters}
              filterOptions={filters.filterOptions}
              isFilterOpen={filters.isFilterOpen}
              setIsFilterOpen={filters.setIsFilterOpen}
              filterSearchQuery={filters.filterSearchQuery}
              setFilterSearchQuery={filters.setFilterSearchQuery}
              getFilterLabel={filters.getFilterLabel}
              onAddFilter={filters.handleAddFilter}
              onRemoveFilter={filters.handleRemoveFilter}
              onEditFilterKey={filters.handleEditFilterKey}
              onEditFilterValue={filters.handleEditFilterValue}
              onEditFilterIcon={filters.handleEditFilterIcon}
              onClearAllFilters={filters.clearAllFilters}
              selectedCount={selectedCount}
              onClearSelection={() => setRowSelection({})}
              groups={groups}
              onBulkAddToGroup={handleBulkAddToGroup}
              onBulkRemoveFromGroup={handleBulkRemoveFromGroup}
              onOpenCreateGroup={handleOpenCreateGroupWithParticipants}
              onBulkDelete={handleBulkDelete}
              onBulkEnableReward={handleBulkEnableReward}
              onBulkDisableReward={handleBulkDisableReward}
              participantsCount={participants.length}
              total={total}
              isLoading={isLoading}
              isLoadingMore={isLoadingMore}
              onRefresh={refreshParticipants}
              onExport={handleExport}
              onOpenManageGroups={() => setIsManageGroupsOpen(true)}
              onOpenManageColumns={() => setIsManageColumnsOpen(true)}
            />

            <ParticipantsTable
              participants={participants}
              groups={groups}
              customColumns={customColumns}
              isLoading={isLoading}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              activeFiltersCount={filters.activeFilters.length}
              searchInput={searchInput}
              onAddParticipant={handleAddParticipant}
              onOpenManageGroups={() => setIsManageGroupsOpen(true)}
              onUpdateField={updateParticipantField}
              onToggleGroup={toggleParticipantGroup}
              onToggleReward={toggleParticipantReward}
              onLoadMore={() => fetchParticipants(true)}
              columnSizing={columnSizing}
              setColumnSizing={setColumnSizing}
              columnVisibility={columnVisibility}
              setColumnVisibility={setColumnVisibility}
              columnOrder={columnOrder}
              setColumnOrder={setColumnOrder}
              rowSelection={rowSelection}
              setRowSelection={setRowSelection}
              total={total}
            />
          </div>

          {/* Slide-in Panel */}
          <AddParticipantPanel
            isOpen={isPanelOpen}
            onClose={handlePanelClose}
            onSuccess={handleParticipantSaved}
            groups={groups}
            participant={editingParticipant}
            existingParticipants={participants}
          />

          {/* Manage Columns Panel */}
          <ManageColumnsDialog
            isOpen={isManageColumnsOpen}
            onClose={() => setIsManageColumnsOpen(false)}
            columns={customColumns}
            onColumnsChange={handleColumnsChange}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={updateColumnVisibility}
          />

          {/* Manage Groups Dialog */}
          <ManageGroupsDialog
            isOpen={isManageGroupsOpen}
            onClose={() => setIsManageGroupsOpen(false)}
            groups={groups}
            onGroupsChange={handleGroupsChange}
          />

          {/* Create Group Dialog (for bulk add) */}
          <CreateGroupDialog
            isOpen={isCreateGroupOpen}
            onClose={() => {
              setIsCreateGroupOpen(false);
              setPendingGroupParticipants([]);
            }}
            onGroupCreated={handleGroupCreatedWithParticipants}
            participantCount={pendingGroupParticipants.length}
          />
        </div>
      </MainPanel>

      {/* Import Dialog */}
      <ImportDialog
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </div>
  );
}
