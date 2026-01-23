"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { api } from "./api";
import { useAuth } from "./auth-context";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

type NotificationCallback = () => void;

interface NotificationContextType {
  pendingInvitationsCount: number;
  refreshNotifications: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  subscribeToUpdates: (callback: NotificationCallback) => () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [pendingInvitationsCount, setPendingInvitationsCount] = useState(0);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const subscribersRef = useRef<Set<NotificationCallback>>(new Set());

  // Subscribe to notification updates - returns unsubscribe function
  const subscribeToUpdates = useCallback((callback: NotificationCallback) => {
    subscribersRef.current.add(callback);
    return () => {
      subscribersRef.current.delete(callback);
    };
  }, []);

  // Notify all subscribers when data changes
  const notifySubscribers = useCallback(() => {
    subscribersRef.current.forEach((callback) => {
      try {
        callback();
      } catch (err) {
        console.error("Error in notification subscriber callback:", err);
      }
    });
  }, []);

  const fetchPendingCount = useCallback(async () => {
    if (!isAuthenticated || user?.participation_enabled === false) {
      setPendingInvitationsCount(0);
      return;
    }

    try {
      const response = await api.getPendingInvitationsCount();
      if (response.success && response.data?.count !== undefined) {
        setPendingInvitationsCount(response.data.count);
      }
    } catch {
      // Silently fail
    }
  }, [isAuthenticated, user?.participation_enabled]);

  // Clear all notifications by marking invitations as viewed
  const clearNotifications = useCallback(async () => {
    if (!isAuthenticated || pendingInvitationsCount === 0) return;

    try {
      const response = await api.markAllInvitationsViewed();
      if (response.success) {
        setPendingInvitationsCount(0);
      }
    } catch {
      // Silently fail
    }
  }, [isAuthenticated, pendingInvitationsCount]);

  // Connect to SSE stream from backend
  useEffect(() => {
    if (!isAuthenticated || !user?.id || user?.participation_enabled === false) {
      setPendingInvitationsCount(0);
      return;
    }

    // Get the auth token from localStorage
    const token = localStorage.getItem("casandra_access_token");
    if (!token) {
      fetchPendingCount();
      return;
    }

    // Create EventSource with auth header workaround
    // Since EventSource doesn't support custom headers, we use a query param approach
    // Backend should validate token from query param for SSE endpoint
    const connectSSE = () => {
      const url = `${API_BASE_URL}/api/invitation/notifications/stream?token=${encodeURIComponent(token)}`;

      const eventSource = new EventSource(url);
      eventSourceRef.current = eventSource;

      eventSource.addEventListener("notification", (event) => {
        try {
          console.log("[NotificationContext] Received SSE notification event:", event.data);
          const data = JSON.parse(event.data);
          if (typeof data.pendingCount === "number") {
            console.log("[NotificationContext] Updating pendingCount to:", data.pendingCount);
            setPendingInvitationsCount(data.pendingCount);
          }
          // Notify subscribers to refresh their data
          console.log("[NotificationContext] Notifying subscribers to refresh data");
          notifySubscribers();
        } catch (err) {
          console.error("Failed to parse SSE notification:", err);
        }
      });

      eventSource.onerror = () => {
        eventSource.close();
        eventSourceRef.current = null;

        // Reconnect after 5 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (isAuthenticated && user?.participation_enabled !== false) {
            connectSSE();
          }
        }, 5000);
      };

      eventSource.onopen = () => {
        console.log("Connected to notification stream");
      };
    };

    connectSSE();

    // Cleanup
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [isAuthenticated, user?.id, user?.participation_enabled, fetchPendingCount, notifySubscribers]);

  // Refresh when window regains focus
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchPendingCount();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAuthenticated, fetchPendingCount]);

  return (
    <NotificationContext.Provider
      value={{
        pendingInvitationsCount,
        refreshNotifications: fetchPendingCount,
        clearNotifications,
        subscribeToUpdates,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}
