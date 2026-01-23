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
}

export function useEmailCheck({ existingParticipants, isEditing }: UseEmailCheckProps) {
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
      const normalizedEmail = email.toLowerCase().trim();
      const existingParticipant = existingParticipants.find(
        (p) => p.email?.toLowerCase().trim() === normalizedEmail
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
    [existingParticipants]
  );

  const debouncedCheckEmail = useCallback(
    (email: string) => {
      if (isEditing) return;

      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }

      emailCheckTimeoutRef.current = setTimeout(() => {
        checkEmail(email);
      }, 300);
    },
    [checkEmail, isEditing]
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
