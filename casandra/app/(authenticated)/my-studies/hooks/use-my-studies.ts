"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { api, type StudyInvitation } from "@/lib/api";
import { useNotifications } from "@/lib/notification-context";

export function useMyStudies() {
  const { subscribeToUpdates, clearNotifications } = useNotifications();
  const hasCleared = useRef(false);
  const [studies, setStudies] = useState<StudyInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await api.getMyInvitedStudies();

      if (response.success && response.data) {
        setStudies(response.data);

        // Clear notifications once when user views the page
        const hasNewInvitations = response.data.some(
          (s) => s.status === "invited"
        );
        if (!hasCleared.current && hasNewInvitations) {
          hasCleared.current = true;
          clearNotifications();
        }
      } else {
        setError(response.message || "Failed to load studies");
      }
    } catch (err) {
      setError("Failed to load studies");
      console.error("Fetch my studies error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [clearNotifications]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Subscribe to real-time notification updates to refresh data
  useEffect(() => {
    const unsubscribe = subscribeToUpdates(() => {
      fetchData();
    });
    return unsubscribe;
  }, [subscribeToUpdates, fetchData]);

  return {
    studies,
    isLoading,
    error,
    refreshData: fetchData,
  };
}
