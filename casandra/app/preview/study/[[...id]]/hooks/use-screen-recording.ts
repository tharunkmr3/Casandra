"use client";

import { useRef, useCallback, useState } from "react";

interface UseScreenRecordingReturn {
  requestPermission: () => Promise<boolean>;
  startRecording: () => void;
  stopRecording: () => Promise<Blob | null>;
  isRecording: boolean;
  hasPermission: boolean;
  permissionDenied: boolean;
}

export function useScreenRecording(): UseScreenRecordingReturn {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: "browser",
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setHasPermission(true);
      setPermissionDenied(false);

      stream.getVideoTracks()[0].onended = () => {
        setIsRecording(false);
        setHasPermission(false);
      };

      return true;
    } catch {
      // User denied permission or closed dialog - this is expected behavior
      setPermissionDenied(true);
      setHasPermission(false);
      return false;
    }
  }, []);

  const startRecording = useCallback(() => {
    if (!streamRef.current || isRecording) {
      return;
    }

    chunksRef.current = [];

    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8"
      : "video/webm";

    const mediaRecorder = new MediaRecorder(streamRef.current, {
      mimeType,
      videoBitsPerSecond: 2500000,
    });

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    mediaRecorder.onerror = (event) => {
      console.error("MediaRecorder error:", event);
      setIsRecording(false);
    };

    mediaRecorderRef.current = mediaRecorder;
    mediaRecorder.start(1000);
    setIsRecording(true);
  }, [isRecording]);

  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current;
      const stream = streamRef.current;

      if (!mediaRecorder || mediaRecorder.state === "inactive") {
        stream?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setIsRecording(false);
        setHasPermission(false);
        resolve(null);
        return;
      }

      mediaRecorder.onstop = () => {
        stream?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setHasPermission(false);

        if (chunksRef.current.length === 0) {
          resolve(null);
          return;
        }

        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        chunksRef.current = [];
        resolve(blob);
      };

      mediaRecorder.stop();
    });
  }, []);

  return {
    requestPermission,
    startRecording,
    stopRecording,
    isRecording,
    hasPermission,
    permissionDenied,
  };
}
