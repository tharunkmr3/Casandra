"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { Participant } from "@/lib/api";

interface EmailCheckResult {
  exists: boolean;
  participant_id?: string;
}

interface UseEmailCheckProps {
  existingParticipants: Participant[];
  isEditing: boolean;
  currentParticipantId?: string;
}

export function useEmailCheck({ existingParticipants, isEditing, currentParticipantId }: UseEmailCheckProps) {
  const [emailCheckResult, setEmailCheckResult] = useState<EmailCheckResult | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const emailCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const checkEmail = useCallback(
    (email: string) => {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setEmailCheckResult(null);
        return;
      }

      setIsCheckingEmail(true);

      // Check against local participants list only
      // Exclude current participant when editing
      const normalizedEmail = email.toLowerCase().trim();
      const existingParticipant = existingParticipants.find(
        (p) => p.email?.toLowerCase().trim() === normalizedEmail && p.id !== currentParticipantId
      );

      if (existingParticipant) {
        setEmailCheckResult({
          exists: true,
          participant_id: existingParticipant.id,
        });
      } else {
        setEmailCheckResult({ exists: false });
      }

      setIsCheckingEmail(false);
    },
    [existingParticipants, currentParticipantId]
  );

  const debouncedCheckEmail = useCallback(
    (email: string) => {
      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }

      emailCheckTimeoutRef.current = setTimeout(() => {
        checkEmail(email);
      }, 300);
    },
    [checkEmail]
  );

  const resetEmailCheck = useCallback(() => {
    setEmailCheckResult(null);
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }
    };
  }, []);

  return {
    emailCheckResult,
    isCheckingEmail,
    debouncedCheckEmail,
    resetEmailCheck,
  };
}
