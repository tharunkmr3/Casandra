"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  api,
  type ProductRole,
  type ProductLocation,
  type ProductParticipant,
  type Participant,
} from "@/lib/api";

interface UseProductParticipantsProps {
  productId: string;
  roles: ProductRole[];
  locations: ProductLocation[];
}

interface UseProductParticipantsReturn {
  // Participants state
  participants: ProductParticipant[];
  availableParticipants: Participant[];
  isLoading: boolean;
  isLoadingParticipants: boolean;
  page: number;
  totalPages: number;
  total: number;
  hoveredRow: string | null;
  setHoveredRow: (id: string | null) => void;
  setPage: (page: number) => void;

  // Filters
  search: string;
  roleFilter: string;
  locationFilter: string;
  handleSearchChange: (value: string) => void;
  setRoleFilter: (value: string) => void;
  setLocationFilter: (value: string) => void;

  // Add dialog
  showAddDialog: boolean;
  setShowAddDialog: (show: boolean) => void;
  selectedParticipantIds: string[];
  participantSearch: string;
  handleParticipantSearchChange: (value: string) => void;
  toggleParticipantSelection: (participantId: string) => void;
  addRoleId: string;
  setAddRoleId: (id: string) => void;
  addLocationId: string;
  setAddLocationId: (id: string) => void;
  handleAddParticipants: () => Promise<void>;
  resetAddDialog: () => void;

  // Invite dialog
  showInviteDialog: boolean;
  setShowInviteDialog: (show: boolean) => void;
  inviteEmail: string;
  setInviteEmail: (email: string) => void;
  inviteRoleId: string;
  setInviteRoleId: (id: string) => void;
  inviteLocationId: string;
  setInviteLocationId: (id: string) => void;
  handleInvite: () => Promise<void>;
  resetInviteDialog: () => void;

  // Remove dialog
  showRemoveDialog: boolean;
  setShowRemoveDialog: (show: boolean) => void;
  selectedParticipant: ProductParticipant | null;
  setSelectedParticipant: (participant: ProductParticipant | null) => void;
  handleRemove: () => Promise<void>;

  // Update
  handleUpdateParticipant: (
    participant: ProductParticipant,
    updates: { role_id?: string | null; location_id?: string | null }
  ) => Promise<void>;

  // Submission state
  isSubmitting: boolean;

  // Data
  roles: ProductRole[];
  locations: ProductLocation[];
}

export function useProductParticipants({
  productId,
}: UseProductParticipantsProps): UseProductParticipantsReturn {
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

  const resetAddDialog = () => {
    setShowAddDialog(false);
    setSelectedParticipantIds([]);
    setAddRoleId("");
    setAddLocationId("");
  };

  const resetInviteDialog = () => {
    setShowInviteDialog(false);
    setInviteEmail("");
    setInviteRoleId("");
    setInviteLocationId("");
  };

  const handleSetRoleFilter = (value: string) => {
    setRoleFilter(value);
    setPage(1);
  };

  const handleSetLocationFilter = (value: string) => {
    setLocationFilter(value);
    setPage(1);
  };

  return {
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
    setRoleFilter: handleSetRoleFilter,
    setLocationFilter: handleSetLocationFilter,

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

    // Data (passed through for convenience)
    roles: [],
    locations: [],
  };
}
