"use client";

import { useRef, useCallback } from "react";
import { record, pack } from "rrweb";
import type { eventWithTime } from "@rrweb/types";

interface UseSessionRecordingReturn {
  startRecording: () => void;
  stopRecording: () => eventWithTime[];
  isRecording: () => boolean;
  getEventsCount: () => number;
}

export function useSessionRecording(): UseSessionRecordingReturn {
  const eventsRef = useRef<eventWithTime[]>([]);
  const stopFnRef = useRef<(() => void) | null>(null);
  const isRecordingRef = useRef(false);

  const startRecording = useCallback(() => {
    if (isRecordingRef.current) {
      return;
    }

    eventsRef.current = [];
    isRecordingRef.current = true;

    const stopFn = record({
      emit(event) {
        eventsRef.current.push(event);
      },
      packFn: pack,
      sampling: {
        mousemove: 50,
        mouseInteraction: true,
        scroll: 150,
        input: "last",
      },
      blockClass: "rr-block",
      ignoreClass: "rr-ignore",
      maskTextClass: "rr-mask",
      maskAllInputs: false,
      maskInputOptions: {
        password: true,
      },
      recordCanvas: false,
      collectFonts: true,
    });

    if (stopFn) {
      stopFnRef.current = stopFn;
    }
  }, []);

  const stopRecording = useCallback((): eventWithTime[] => {
    if (stopFnRef.current) {
      stopFnRef.current();
      stopFnRef.current = null;
    }
    isRecordingRef.current = false;

    const events = [...eventsRef.current];
    return events;
  }, []);

  const isRecording = useCallback(() => isRecordingRef.current, []);

  const getEventsCount = useCallback(() => eventsRef.current.length, []);

  return {
    startRecording,
    stopRecording,
    isRecording,
    getEventsCount,
  };
}
