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
import { useAuth } from "./auth-context";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

type NotificationCallback = () => void;

interface ParticipantUpdateEvent {
  type: "INSERT" | "UPDATE" | "DELETE";
  participantId: string;
  status?: string;
  oldStatus?: string;
}

interface ResearcherNotificationContextType {
  lastParticipantUpdate: ParticipantUpdateEvent | null;
  subscribeToUpdates: (callback: NotificationCallback) => () => void;
}

const ResearcherNotificationContext = createContext<ResearcherNotificationContextType | undefined>(undefined);

export function ResearcherNotificationProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [lastParticipantUpdate, setLastParticipantUpdate] = useState<ParticipantUpdateEvent | null>(null);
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
        console.error("Error in researcher notification subscriber callback:", err);
      }
    });
  }, []);

  // Connect to SSE stream from backend
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }

    // Get the auth token from localStorage
    const token = localStorage.getItem("casandra_access_token");
    if (!token) {
      return;
    }

    // Create EventSource for researcher notifications
    const connectSSE = () => {
      const url = `${API_BASE_URL}/api/invitation/researcher/notifications/stream?token=${encodeURIComponent(token)}`;

      const eventSource = new EventSource(url);
      eventSourceRef.current = eventSource;

      eventSource.addEventListener("participant-update", (event) => {
        try {
          console.log("[ResearcherNotificationContext] Received participant-update event:", event.data);
          const data = JSON.parse(event.data) as ParticipantUpdateEvent;
          setLastParticipantUpdate(data);
          // Notify subscribers to refresh their data
          console.log("[ResearcherNotificationContext] Notifying subscribers to refresh data");
          notifySubscribers();
        } catch (err) {
          console.error("Failed to parse researcher SSE notification:", err);
        }
      });

      eventSource.addEventListener("connected", (event) => {
        console.log("[ResearcherNotificationContext] Connected to researcher notification stream", event.data);
      });

      eventSource.onerror = () => {
        eventSource.close();
        eventSourceRef.current = null;

        // Reconnect after 5 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (isAuthenticated) {
            connectSSE();
          }
        }, 5000);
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
  }, [isAuthenticated, user?.id, notifySubscribers]);

  return (
    <ResearcherNotificationContext.Provider
      value={{
        lastParticipantUpdate,
        subscribeToUpdates,
      }}
    >
      {children}
    </ResearcherNotificationContext.Provider>
  );
}

export function useResearcherNotifications() {
  const context = useContext(ResearcherNotificationContext);
  if (context === undefined) {
    throw new Error("useResearcherNotifications must be used within a ResearcherNotificationProvider");
  }
  return context;
}

// Safe hook that doesn't throw if provider is not present
export function useResearcherNotificationsSafe() {
  return useContext(ResearcherNotificationContext);
}
