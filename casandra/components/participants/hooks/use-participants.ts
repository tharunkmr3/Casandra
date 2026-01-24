"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useResearcherNotificationsSafe } from "@/lib/researcher-notification-context";
import type { ExtendedParticipant, FilterTag, ParticipantGroup, ParticipantCustomColumn } from "../types";

const PAGE_SIZE = 50;

interface UseParticipantsOptions {
  activeFilters: FilterTag[];
  searchQuery: string;
}

export function useParticipants({ activeFilters, searchQuery }: UseParticipantsOptions) {
  const [participants, setParticipants] = useState<ExtendedParticipant[]>([]);
  const [groups, setGroups] = useState<ParticipantGroup[]>([]);
  const [customColumns, setCustomColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const initialLoadDone = useRef(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  // Subscribe to researcher notifications for real-time updates
  const researcherNotifications = useResearcherNotificationsSafe();

  const fetchGroups = useCallback(async () => {
    try {
      const response = await api.getParticipantGroupsList();
      if (response.success && response.data) {
        setGroups(response.data);
      }
    } catch {
      // Handle error silently
    }
  }, []);

  const fetchCustomColumns = useCallback(async () => {
    try {
      const response = await api.getParticipantCustomColumns();
      if (response.success && response.data) {
        setCustomColumns(response.data);
      }
    } catch {
      // Handle error
    }
  }, []);

  const fetchParticipants = useCallback(async (loadMore = false) => {
    if (!loadMore) {
      if (!initialLoadDone.current) {
        setIsLoading(true);
      } else {
        setIsLoading(true);
      }
    } else {
      setIsLoadingMore(true);
    }

    const currentPage = loadMore ? page : 1;

    // Build filter params from active filters
    const statusFilter = activeFilters.find(f => f.key === "status");
    const groupFilter = activeFilters.find(f => f.key === "group_id");

    try {
      const response = await api.getParticipants({
        page: currentPage,
        limit: PAGE_SIZE,
        status: statusFilter && statusFilter.values.length > 0 ? statusFilter.values[0] : undefined,
        group_id: groupFilter && groupFilter.values.length > 0 ? groupFilter.values[0] : undefined,
        search: searchQuery || undefined,
      });

      if (response.success && response.data) {
        const startingRowNumber = (currentPage - 1) * PAGE_SIZE + 1;

        let extendedParticipants: ExtendedParticipant[] = response.data.items.map((p, index) => ({
          ...p,
          linked_products_count: p.linked_products_count,
          _rowNumber: startingRowNumber + index,
        }));

        // Apply client-side filters with AND logic
        extendedParticipants = extendedParticipants.filter(participant => {
          return activeFilters.every(filter => {
            if (filter.values.length === 0) return true;

            if (filter.key === "status") {
              return filter.values.includes(participant.status);
            }

            if (filter.key === "group_id") {
              const participantGroupIds = participant.groups?.map(g => g.id) || [];
              if (participantGroupIds.length === 0) return false;
              return filter.values.some(v => participantGroupIds.includes(v));
            }

            if (filter.key === "full_name") {
              const name = participant.full_name ||
                `${participant.first_name || ""} ${participant.last_name || ""}`.trim() ||
                participant.email.split("@")[0];
              return filter.values.some(v =>
                name.toLowerCase().includes(v.toLowerCase())
              );
            }

            if (filter.key === "email") {
              return filter.values.some(v =>
                participant.email.toLowerCase().includes(v.toLowerCase())
              );
            }

            if (filter.key === "phone") {
              const phone = participant.phone || "";
              return filter.values.some(v => phone.includes(v));
            }

            if (filter.key === "products") {
              const count = participant.linked_products_count || 0;
              return filter.values.some(v => String(count) === v);
            }

            if (filter.key === "tests") {
              const count = participant.total_tests_completed || 0;
              return filter.values.some(v => String(count) === v);
            }

            if (filter.key === "earnings") {
              const earnings = participant.total_earnings || 0;
              return filter.values.some(v => Math.abs(earnings - parseFloat(v)) < 0.01);
            }

            if (filter.key === "reward_enabled") {
              const isEnabled = participant.reward_enabled !== false;
              return filter.values.some(v => String(isEnabled) === v);
            }

            const customValue = participant.custom_fields?.[filter.key];
            if (customValue !== undefined && customValue !== null) {
              return filter.values.some(v => String(customValue) === v);
            }

            return false;
          });
        });

        if (loadMore) {
          setParticipants((prev) => [...prev, ...extendedParticipants]);
        } else {
          setParticipants(extendedParticipants);
        }

        setTotal(response.data.total);
        setHasMore(currentPage * PAGE_SIZE < response.data.total);

        if (loadMore) {
          setPage(currentPage + 1);
        } else {
          setPage(2);
        }
      }
      initialLoadDone.current = true;
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [page, activeFilters, searchQuery]);

  const updateParticipantField = useCallback(async (
    participant: ExtendedParticipant,
    field: string,
    value: string
  ) => {
    try {
      const updateData: Record<string, unknown> = {};

      if (["full_name", "email", "phone", "location", "status"].includes(field)) {
        updateData[field] = value;
      } else if (field === "group_id") {
        updateData.group_id = value || null;
      } else {
        updateData.custom_fields = {
          ...participant.custom_fields,
          [field]: value,
        };
      }

      await api.updateParticipant(participant.id, updateData);

      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;

          if (field === "group_id") {
            return { ...p, group_id: value || null, group: groups.find((g) => g.id === value) };
          } else if (["full_name", "email", "phone", "location", "status"].includes(field)) {
            return { ...p, [field]: value };
          } else {
            return {
              ...p,
              custom_fields: { ...p.custom_fields, [field]: value },
            };
          }
        })
      );
    } catch {
      setPage(1);
      setHasMore(true);
      fetchParticipants(false);
    }
  }, [groups, fetchParticipants]);

  const toggleParticipantGroup = useCallback(async (
    participant: ExtendedParticipant,
    group: ParticipantGroup,
    isInGroup: boolean
  ) => {
    const previousGroups = participant.groups || [];

    // Optimistic update
    if (isInGroup) {
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;
          return {
            ...p,
            groups: (p.groups || []).filter((g) => g.id !== group.id),
          };
        })
      );
    } else {
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;
          return {
            ...p,
            groups: [...(p.groups || []), group],
          };
        })
      );
    }

    try {
      const response = isInGroup
        ? await api.bulkRemoveFromGroup([participant.id], group.id)
        : await api.bulkAddToGroup([participant.id], group.id);

      if (!response.success) {
        // Rollback on failure
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.id !== participant.id) return p;
            return { ...p, groups: previousGroups };
          })
        );
        toast.error(response.message || "Failed to update group");
      }
    } catch (error) {
      // Rollback on error
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;
          return { ...p, groups: previousGroups };
        })
      );
      console.error("Failed to toggle group membership:", error);
      toast.error("Failed to update group membership");
    }
  }, []);

  const toggleParticipantReward = useCallback(async (
    participant: ExtendedParticipant,
    enabled: boolean
  ) => {
    const previousValue = participant.reward_enabled;

    // Optimistic update
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participant.id) return p;
        return { ...p, reward_enabled: enabled };
      })
    );

    try {
      const response = await api.updateParticipant(participant.id, { reward_enabled: enabled });

      if (!response.success) {
        // Rollback on failure
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.id !== participant.id) return p;
            return { ...p, reward_enabled: previousValue };
          })
        );
        toast.error(response.message || "Failed to update reward eligibility");
      } else {
        toast.success(enabled ? "Participant can now receive rewards" : "Participant will not receive rewards");
      }
    } catch (error) {
      // Rollback on error
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participant.id) return p;
          return { ...p, reward_enabled: previousValue };
        })
      );
      console.error("Failed to toggle reward eligibility:", error);
      toast.error("Failed to update reward eligibility");
    }
  }, []);

  const bulkToggleReward = useCallback(async (
    participantIds: string[],
    enabled: boolean
  ) => {
    if (participantIds.length === 0) return { success: false, message: "No participants selected" };

    // Optimistic update
    setParticipants((prev) =>
      prev.map((p) => {
        if (!participantIds.includes(p.id)) return p;
        return { ...p, reward_enabled: enabled };
      })
    );

    try {
      // Update each participant
      const results = await Promise.all(
        participantIds.map((id) =>
          api.updateParticipant(id, { reward_enabled: enabled })
        )
      );

      const failed = results.filter((r) => !r.success);
      if (failed.length > 0) {
        // Refresh to get accurate state
        setPage(1);
        setHasMore(true);
        fetchParticipants(false);
        return {
          success: false,
          message: `Failed to update ${failed.length} participant(s)`,
        };
      }

      return {
        success: true,
        message: `${enabled ? "Enabled" : "Disabled"} rewards for ${participantIds.length} participant(s)`,
      };
    } catch (error) {
      // Rollback on error
      setPage(1);
      setHasMore(true);
      fetchParticipants(false);
      console.error("Failed to bulk toggle rewards:", error);
      return { success: false, message: "Failed to update reward eligibility" };
    }
  }, [fetchParticipants]);

  const refreshParticipants = useCallback(() => {
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
  }, [fetchParticipants]);

  // Initial fetch
  useEffect(() => {
    fetchGroups();
    fetchCustomColumns();
  }, [fetchGroups, fetchCustomColumns]);

  // Refetch when filters change
  useEffect(() => {
    setPage(1);
    setHasMore(true);
    fetchParticipants(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilters, searchQuery]);

  // Subscribe to real-time researcher notifications to refresh data
  useEffect(() => {
    if (!researcherNotifications) return;

    const unsubscribe = researcherNotifications.subscribeToUpdates(() => {
      // Refresh participants when a notification arrives
      refreshParticipants();
    });
    return unsubscribe;
  }, [researcherNotifications, refreshParticipants]);

  return {
    participants,
    setParticipants,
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
  };
}
