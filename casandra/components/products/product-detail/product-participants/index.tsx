"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Mail01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductRole, ProductLocation } from "@/lib/api";
import { useProductParticipants } from "./hooks";
import {
  ParticipantsFilters,
  ParticipantsTable,
  AddParticipantsDialog,
  InviteParticipantDialog,
  RemoveParticipantDialog,
  EmptyState,
} from "./components";

interface ProductParticipantsSectionProps {
  productId: string;
  roles: ProductRole[];
  locations: ProductLocation[];
}

export function ProductParticipantsSection({
  productId,
  roles,
  locations,
}: ProductParticipantsSectionProps) {
  const {
    // Participants state
    participants,
    availableParticipants,
    isLoading,
    isLoadingParticipants,
    page,
    totalPages,
    total,
    hoveredRow,
    setHoveredRow,
    setPage,

    // Filters
    search,
    roleFilter,
    locationFilter,
    handleSearchChange,
    setRoleFilter,
    setLocationFilter,

    // Add dialog
    showAddDialog,
    setShowAddDialog,
    selectedParticipantIds,
    participantSearch,
    handleParticipantSearchChange,
    toggleParticipantSelection,
    addRoleId,
    setAddRoleId,
    addLocationId,
    setAddLocationId,
    handleAddParticipants,
    resetAddDialog,

    // Invite dialog
    showInviteDialog,
    setShowInviteDialog,
    inviteEmail,
    setInviteEmail,
    inviteRoleId,
    setInviteRoleId,
    inviteLocationId,
    setInviteLocationId,
    handleInvite,
    resetInviteDialog,

    // Remove dialog
    showRemoveDialog,
    setShowRemoveDialog,
    selectedParticipant,
    setSelectedParticipant,
    handleRemove,

    // Update
    handleUpdateParticipant,

    // Submission state
    isSubmitting,
  } = useProductParticipants({ productId, roles, locations });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Participants ({total})</h3>
          <p className="text-xs text-muted-foreground">
            Manage participants linked to this product
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowInviteDialog(true)}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={Mail01Icon} size={14} strokeWidth={2} />
            Invite
          </Button>
          <Button
            size="sm"
            onClick={() => setShowAddDialog(true)}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
            Add Existing
          </Button>
        </div>
      </div>

      {/* Filters */}
      <ParticipantsFilters
        search={search}
        onSearchChange={handleSearchChange}
        roleFilter={roleFilter}
        onRoleFilterChange={setRoleFilter}
        locationFilter={locationFilter}
        onLocationFilterChange={setLocationFilter}
        roles={roles}
        locations={locations}
      />

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : participants.length === 0 ? (
        <EmptyState
          onInviteClick={() => setShowInviteDialog(true)}
          onAddClick={() => setShowAddDialog(true)}
        />
      ) : (
        <>
          <ParticipantsTable
            participants={participants}
            roles={roles}
            locations={locations}
            hoveredRow={hoveredRow}
            onHoverRow={setHoveredRow}
            onUpdateParticipant={handleUpdateParticipant}
            onRemoveClick={(participant) => {
              setSelectedParticipant(participant);
              setShowRemoveDialog(true);
            }}
          />

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Showing {(page - 1) * 10 + 1}-{Math.min(page * 10, total)} of {total}
              </p>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="cursor-pointer"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="cursor-pointer"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Dialogs */}
      <AddParticipantsDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        availableParticipants={availableParticipants}
        isLoading={isLoadingParticipants}
        participantSearch={participantSearch}
        onSearchChange={handleParticipantSearchChange}
        selectedParticipantIds={selectedParticipantIds}
        onToggleSelection={toggleParticipantSelection}
        roles={roles}
        locations={locations}
        addRoleId={addRoleId}
        onAddRoleIdChange={setAddRoleId}
        addLocationId={addLocationId}
        onAddLocationIdChange={setAddLocationId}
        isSubmitting={isSubmitting}
        onSubmit={handleAddParticipants}
        onCancel={resetAddDialog}
      />

      <InviteParticipantDialog
        open={showInviteDialog}
        onOpenChange={setShowInviteDialog}
        email={inviteEmail}
        onEmailChange={setInviteEmail}
        roles={roles}
        locations={locations}
        roleId={inviteRoleId}
        onRoleIdChange={setInviteRoleId}
        locationId={inviteLocationId}
        onLocationIdChange={setInviteLocationId}
        isSubmitting={isSubmitting}
        onSubmit={handleInvite}
        onCancel={resetInviteDialog}
      />

      <RemoveParticipantDialog
        open={showRemoveDialog}
        onOpenChange={setShowRemoveDialog}
        participant={selectedParticipant}
        isSubmitting={isSubmitting}
        onConfirm={handleRemove}
      />
    </div>
  );
}
