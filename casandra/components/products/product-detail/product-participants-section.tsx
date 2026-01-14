"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Delete02Icon,
  Loading03Icon,
  Search01Icon,
  Mail01Icon,
  UserGroupIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  api,
  type ProductRole,
  type ProductLocation,
  type ProductParticipant,
  type Participant,
} from "@/lib/api";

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
  const [participants, setParticipants] = useState<ProductParticipant[]>([]);
  const [availableParticipants, setAvailableParticipants] = useState<Participant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingParticipants, setIsLoadingParticipants] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  // Dialog states
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState<ProductParticipant | null>(null);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState<string>("");
  const [inviteLocationId, setInviteLocationId] = useState<string>("");

  // Add form state
  const [addRoleId, setAddRoleId] = useState<string>("");
  const [addLocationId, setAddLocationId] = useState<string>("");

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchParticipants = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.getProductParticipants(productId, {
        page,
        limit: 10,
        role_id: roleFilter !== "all" ? roleFilter : undefined,
        location_id: locationFilter !== "all" ? locationFilter : undefined,
        search: search || undefined,
      });
      if (res.success && res.data) {
        setParticipants(res.data.items);
        setTotalPages(res.data.totalPages);
        setTotal(res.data.total);
      }
    } catch {
      // Error handling
    } finally {
      setIsLoading(false);
    }
  }, [productId, page, roleFilter, locationFilter, search]);

  const fetchAvailableParticipants = useCallback(async () => {
    setIsLoadingParticipants(true);
    try {
      const res = await api.getParticipants({
        not_in_product: productId,
        search: participantSearch || undefined,
        limit: 50,
      });
      if (res.success && res.data) {
        setAvailableParticipants(res.data.items);
      }
    } catch {
      // Error handling
    } finally {
      setIsLoadingParticipants(false);
    }
  }, [productId, participantSearch]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  useEffect(() => {
    if (showAddDialog) {
      fetchAvailableParticipants();
    }
  }, [showAddDialog, fetchAvailableParticipants]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setPage(1);
    }, 300);
  };

  const handleParticipantSearchChange = (value: string) => {
    setParticipantSearch(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      fetchAvailableParticipants();
    }, 300);
  };

  const handleAddParticipants = async () => {
    if (selectedParticipantIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await api.bulkAddProductParticipants(productId, {
        participant_ids: selectedParticipantIds,
        role_id: addRoleId || undefined,
        location_id: addLocationId || undefined,
      });
      if (res.success) {
        setShowAddDialog(false);
        setSelectedParticipantIds([]);
        setAddRoleId("");
        setAddLocationId("");
        fetchParticipants();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await api.inviteProductParticipant(productId, {
        email: inviteEmail,
        role_id: inviteRoleId || undefined,
        location_id: inviteLocationId || undefined,
      });
      if (res.success) {
        setShowInviteDialog(false);
        setInviteEmail("");
        setInviteRoleId("");
        setInviteLocationId("");
        fetchParticipants();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!selectedParticipant) return;
    setIsSubmitting(true);
    try {
      const res = await api.removeProductParticipant(productId, selectedParticipant.id);
      if (res.success) {
        setShowRemoveDialog(false);
        setSelectedParticipant(null);
        fetchParticipants();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateParticipant = async (
    participant: ProductParticipant,
    updates: { role_id?: string | null; location_id?: string | null }
  ) => {
    try {
      await api.updateProductParticipant(productId, participant.id, updates);
      fetchParticipants();
    } catch {
      // Error handling
    }
  };

  const toggleParticipantSelection = (participantId: string) => {
    setSelectedParticipantIds((prev) =>
      prev.includes(participantId)
        ? prev.filter((id) => id !== participantId)
        : [...prev, participantId]
    );
  };

  const statusColors = {
    pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    inactive: "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-500",
    removed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  };

  return (
    <div className="space-y-4">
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
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={2}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            placeholder="Search participants..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9 h-8"
          />
        </div>
        {roles.length > 0 && (
          <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setPage(1); }}>
            <SelectTrigger className="h-8 w-[140px]">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  <div className="flex items-center gap-2">
                    <div
                      className="size-2 rounded-full"
                      style={{ backgroundColor: role.color }}
                    />
                    {role.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {locations.length > 0 && (
          <Select value={locationFilter} onValueChange={(v) => { setLocationFilter(v); setPage(1); }}>
            <SelectTrigger className="h-8 w-[140px]">
              <SelectValue placeholder="Location" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Locations</SelectItem>
              {locations.map((loc) => (
                <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : participants.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center border-[0.5px] border-dashed rounded-lg">
          <div className="flex size-12 items-center justify-center rounded-xl bg-muted/50 mb-3">
            <HugeiconsIcon
              icon={UserGroupIcon}
              size={24}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />
          </div>
          <p className="text-sm font-medium mb-1">No participants yet</p>
          <p className="text-xs text-muted-foreground mb-4">
            Add or invite participants to this product
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowInviteDialog(true)}
              className="cursor-pointer"
            >
              <HugeiconsIcon icon={Mail01Icon} size={14} strokeWidth={2} />
              Invite by Email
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
      ) : (
        <>
          <div className="rounded-lg border-[0.5px] overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[250px]">Participant</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {participants.map((participant) => (
                  <TableRow
                    key={participant.id}
                    onMouseEnter={() => setHoveredRow(participant.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">
                          {participant.participant?.full_name ||
                            `${participant.participant?.first_name || ""} ${participant.participant?.last_name || ""}`.trim() ||
                            "Unknown"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {participant.participant?.email}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={participant.role_id || "none"}
                        onValueChange={(v) =>
                          handleUpdateParticipant(participant, {
                            role_id: v === "none" ? null : v,
                          })
                        }
                      >
                        <SelectTrigger className="h-7 w-[120px] text-xs">
                          <SelectValue placeholder="No role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No role</SelectItem>
                          {roles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              <div className="flex items-center gap-2">
                                <div
                                  className="size-2 rounded-full"
                                  style={{ backgroundColor: role.color }}
                                />
                                {role.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={participant.location_id || "none"}
                        onValueChange={(v) =>
                          handleUpdateParticipant(participant, {
                            location_id: v === "none" ? null : v,
                          })
                        }
                      >
                        <SelectTrigger className="h-7 w-[120px] text-xs">
                          <SelectValue placeholder="No location" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No location</SelectItem>
                          {locations.map((loc) => (
                            <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] px-1.5 py-0 capitalize ${statusColors[participant.status]}`}
                      >
                        {participant.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {hoveredRow === participant.id && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 cursor-pointer text-destructive hover:text-destructive"
                              onClick={() => {
                                setSelectedParticipant(participant);
                                setShowRemoveDialog(true);
                              }}
                            >
                              <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">Remove from product</TooltipContent>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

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

      {/* Add Existing Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Existing Participants</DialogTitle>
            <DialogDescription>
              Select participants from your global list to add to this product
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="relative">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                strokeWidth={2}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder="Search participants..."
                value={participantSearch}
                onChange={(e) => handleParticipantSearchChange(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="max-h-[300px] overflow-y-auto border-[0.5px] rounded-lg">
              {isLoadingParticipants ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : availableParticipants.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No available participants found
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {availableParticipants.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedParticipantIds.includes(p.id)}
                        onChange={() => toggleParticipantSelection(p.id)}
                        className="rounded border-border"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {p.full_name ||
                            `${p.first_name || ""} ${p.last_name || ""}`.trim() ||
                            p.email}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.email}
                        </p>
                      </div>
                      {selectedParticipantIds.includes(p.id) && (
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          size={16}
                          className="text-primary"
                        />
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>

            {selectedParticipantIds.length > 0 && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Assign Role (optional)</Label>
                  <Select value={addRoleId} onValueChange={setAddRoleId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          <div className="flex items-center gap-2">
                            <div
                              className="size-2 rounded-full"
                              style={{ backgroundColor: role.color }}
                            />
                            {role.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Assign Location (optional)</Label>
                  <Select value={addLocationId} onValueChange={setAddLocationId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAddDialog(false);
                setSelectedParticipantIds([]);
                setAddRoleId("");
                setAddLocationId("");
              }}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddParticipants}
              disabled={isSubmitting || selectedParticipantIds.length === 0}
              className="cursor-pointer"
            >
              {isSubmitting && (
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
              )}
              Add {selectedParticipantIds.length} Participant{selectedParticipantIds.length !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Dialog */}
      <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Participant</DialogTitle>
            <DialogDescription>
              Send an invitation to a new participant. They&apos;ll be automatically linked to this product when they sign up.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email Address</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="participant@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Assign Role (optional)</Label>
                <Select value={inviteRoleId} onValueChange={setInviteRoleId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        <div className="flex items-center gap-2">
                          <div
                            className="size-2 rounded-full"
                            style={{ backgroundColor: role.color }}
                          />
                          {role.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assign Location (optional)</Label>
                <Select value={inviteLocationId} onValueChange={setInviteLocationId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select location" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowInviteDialog(false);
                setInviteEmail("");
                setInviteRoleId("");
                setInviteLocationId("");
              }}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleInvite}
              disabled={isSubmitting || !inviteEmail.trim()}
              className="cursor-pointer"
            >
              {isSubmitting && (
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
              )}
              Send Invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Dialog */}
      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Participant</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove &quot;
              {selectedParticipant?.participant?.email}&quot; from this product?
              They will still exist in your global participants list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              disabled={isSubmitting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              {isSubmitting ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

