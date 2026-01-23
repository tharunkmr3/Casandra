"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { StudyResponse } from "@/lib/api";
import type { eventWithTime } from "@rrweb/types";
import "rrweb-player/dist/style.css";

interface RecordingPlayerModalProps {
  open: boolean;
  onClose: () => void;
  response: StudyResponse | null;
  type: "session" | "screen";
}

export function RecordingPlayerModal({
  open,
  onClose,
  response,
  type,
}: RecordingPlayerModalProps) {
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerInstanceRef = useRef<unknown>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Move time elements from timeline to buttons row
  const moveTimeElements = useCallback(() => {
    const container = playerContainerRef.current;
    if (!container) return;

    const timeline = container.querySelector('.rr-timeline');
    const btnsRow = container.querySelector('.rr-controller__btns');
    if (!timeline || !btnsRow) return;

    const timeElements = timeline.querySelectorAll('.rr-timeline__time');
    if (timeElements.length < 2) return;

    const playButton = btnsRow.querySelector('button:first-of-type');
    if (!playButton) return;

    // Create a wrapper for time displays
    const timeWrapper = document.createElement('div');
    timeWrapper.className = 'custom-time-display';
    timeWrapper.style.cssText = 'display: flex; align-items: center; gap: 4px; margin-right: 8px;';

    // Clone current time (first) and total time (second)
    const currentTime = timeElements[0].cloneNode(true) as HTMLElement;
    const separator = document.createElement('span');
    separator.textContent = '/';
    separator.style.cssText = 'color: #52525b; font-size: 12px;';
    const totalTime = timeElements[1].cloneNode(true) as HTMLElement;

    timeWrapper.appendChild(currentTime);
    timeWrapper.appendChild(separator);
    timeWrapper.appendChild(totalTime);

    // Insert after play button
    playButton.after(timeWrapper);

    // Set up observer to sync time values
    const observer = new MutationObserver(() => {
      const origTimes = timeline.querySelectorAll('.rr-timeline__time');
      if (origTimes.length >= 2) {
        currentTime.textContent = origTimes[0].textContent;
        totalTime.textContent = origTimes[1].textContent;
      }
    });

    observer.observe(timeline, { childList: true, subtree: true, characterData: true });

    // Store observer for cleanup
    (container as HTMLDivElement & { _timeObserver?: MutationObserver })._timeObserver = observer;
  }, []);

  const initPlayer = useCallback(async () => {
    if (!open || !response || type !== "session") return;
    if (!playerContainerRef.current) return;

    try {
      setIsLoading(true);
      setError(null);

      let events: eventWithTime[] = [];

      if (response.session_recording_url) {
        const fetchResponse = await fetch(response.session_recording_url);
        if (!fetchResponse.ok) {
          setError("Failed to load session recording");
          setIsLoading(false);
          return;
        }
        events = await fetchResponse.json();
      } else if (response.session_recording && Array.isArray(response.session_recording)) {
        events = response.session_recording as eventWithTime[];
      }

      if (events.length === 0) {
        setError("No recording data available");
        setIsLoading(false);
        return;
      }

      const rrwebPlayer = (await import("rrweb-player")).default;

      if (playerContainerRef.current) {
        playerContainerRef.current.innerHTML = "";

        const container = playerContainerRef.current;
        const rect = container.getBoundingClientRect();

        // Full width, subtract controller height (header is already excluded from container)
        const controllerHeight = 80;
        const playerWidth = Math.floor(rect.width);
        const playerHeight = Math.floor(rect.height) - controllerHeight;

        playerInstanceRef.current = new rrwebPlayer({
          target: container,
          props: {
            events,
            showController: true,
            autoPlay: false,
            speedOption: [0.5, 1, 1.5, 2, 4],
            skipInactive: true,
            showWarning: false,
            triggerFocus: false,
            width: playerWidth,
            height: playerHeight > 100 ? playerHeight : 400,
            UNSAFE_replayCanvas: true,
          },
        });

        // Move time elements after player is ready
        setTimeout(moveTimeElements, 100);
      }
      setIsLoading(false);
    } catch (err) {
      console.error("Failed to initialize rrweb player:", err);
      setError("Failed to load session recording player");
      setIsLoading(false);
    }
  }, [open, response, type, moveTimeElements]);

  useEffect(() => {
    if (!open) {
      setIsLoading(true);
      setError(null);
      return;
    }

    if (type === "screen") {
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      initPlayer();
    }, 150);

    return () => {
      clearTimeout(timer);
      if (playerInstanceRef.current) {
        playerInstanceRef.current = null;
      }
      if (playerContainerRef.current) {
        // Cleanup observer
        const container = playerContainerRef.current as HTMLDivElement & { _timeObserver?: MutationObserver };
        container._timeObserver?.disconnect();
        playerContainerRef.current.innerHTML = "";
      }
    };
  }, [open, initPlayer, type]);

  // Handle window resize - trigger player resize
  useEffect(() => {
    if (!open || type !== "session") return;

    const handleResize = () => {
      const player = playerInstanceRef.current as { triggerResize?: () => void } | null;
      if (player?.triggerResize) {
        player.triggerResize();
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, type]);

  const getParticipantName = () => {
    if (!response) return "Participant";
    if (response.participant?.full_name) return response.participant.full_name;
    if (response.participant?.first_name || response.participant?.last_name) {
      return `${response.participant.first_name || ""} ${response.participant.last_name || ""}`.trim();
    }
    if (response.participant_name) return response.participant_name;
    return "Participant";
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="recording-player-modal w-[100vw] max-w-[100vw] h-[100vh] flex flex-col p-0 gap-0 overflow-hidden bg-black/60 backdrop-blur-sm border-0 ring-0 rounded-none"
        showCloseButton={false}
      >
        {/* Header */}
        <div className="flex-shrink-0 px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DialogTitle className="text-sm font-medium text-white/90">
              {type === "screen" ? "Screen Recording" : "Session Recording"} - {getParticipantName()}
            </DialogTitle>
            {type === "session" && response?.screen_recording_rejected && (
              <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                User rejected screen recording
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="h-8 w-8 p-0 cursor-pointer text-white/70 hover:text-white hover:bg-white/10"
            onClick={onClose}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={20} />
          </Button>
        </div>

        {/* Player area */}
        <div className="flex-1 overflow-hidden bg-transparent relative min-h-0">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center z-10 bg-transparent">
              <Skeleton className="w-3/4 h-3/4 bg-white/5 rounded-lg" />
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex items-center justify-center z-10 bg-transparent">
              <div className="text-center">
                <p className="text-sm text-neutral-400">{error}</p>
              </div>
            </div>
          )}

          {type === "screen" && response?.screen_recording_url && (
            <video
              src={response.screen_recording_url}
              controls
              className="w-full h-full object-contain"
              onLoadedData={() => setIsLoading(false)}
              onError={() => {
                setError("Failed to load video");
                setIsLoading(false);
              }}
            />
          )}

          {type === "session" && (
            <div
              ref={playerContainerRef}
              className="w-full h-full overflow-hidden rrweb-player-custom"
            />
          )}
        </div>

        {/* Custom styles for rrweb player */}
        <style jsx global>{`
          /* Make overlay transparent so blur shows through to page */
          .recording-player-modal ~ [data-slot="dialog-overlay"],
          [data-slot="dialog-overlay"]:has(~ .recording-player-modal),
          body:has(.recording-player-modal) [data-slot="dialog-overlay"] {
            background: transparent !important;
            backdrop-filter: none !important;
          }

          /* Container */
          .rrweb-player-custom {
            width: 100% !important;
            height: 100% !important;
            background: transparent !important;
          }

          /* Main player */
          .rrweb-player-custom .rr-player {
            background: transparent !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }

          /* Frame container */
          .rrweb-player-custom .rr-player__frame {
            background: transparent !important;
          }

          /* Replay wrapper */
          .rrweb-player-custom .replayer-wrapper {
            background: transparent !important;
          }

          .rrweb-player-custom .replayer-wrapper > iframe {
            border: none !important;
            border-radius: 8px !important;
            box-shadow: 0 4px 24px rgba(0,0,0,0.4) !important;
          }

          /* ========== CONTROLLER ========== */
          .rrweb-player-custom .rr-controller {
            width: 100% !important;
            height: auto !important;
            display: flex !important;
            flex-direction: column !important;
            background: transparent !important;
            border-radius: 0 !important;
            padding: 0 !important;
          }

          /* ========== TIMELINE (Progress bar section) - Edge to edge ========== */
          .rrweb-player-custom .rr-timeline {
            order: 1 !important;
            width: 100% !important;
            height: 20px !important;
            display: flex !important;
            align-items: center !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            gap: 0 !important;
            box-sizing: border-box !important;
          }

          /* Hide original time displays in timeline - we moved them to buttons row */
          .rrweb-player-custom .rr-timeline__time {
            position: absolute !important;
            width: 1px !important;
            height: 1px !important;
            padding: 0 !important;
            margin: -1px !important;
            overflow: hidden !important;
            clip: rect(0, 0, 0, 0) !important;
            white-space: nowrap !important;
            border: 0 !important;
          }

          /* Custom time display next to play button */
          .rrweb-player-custom .custom-time-display {
            display: flex !important;
            align-items: center !important;
            gap: 4px !important;
            margin-right: 8px !important;
          }

          .rrweb-player-custom .custom-time-display .rr-timeline__time {
            position: static !important;
            width: auto !important;
            height: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            clip: auto !important;
            color: #71717a !important;
            font-size: 12px !important;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
            font-weight: 400 !important;
            white-space: nowrap !important;
            text-align: center !important;
            min-width: 40px !important;
          }

          /* Progress bar container - full width edge to edge */
          .rrweb-player-custom .rr-progress {
            flex: 1 !important;
            width: 100% !important;
            height: 4px !important;
            background: #333333 !important;
            border: none !important;
            border-radius: 0 !important;
            position: relative !important;
            cursor: pointer !important;
            box-sizing: border-box !important;
          }

          /* Progress bar filled portion (blue) */
          .rrweb-player-custom .rr-progress__step {
            height: 100% !important;
            background: #3b82f6 !important;
            border-radius: 0 !important;
          }

          /* Progress bar drag handle - white circle */
          .rrweb-player-custom .rr-progress__handler {
            display: block !important;
            width: 14px !important;
            height: 14px !important;
            background: #ffffff !important;
            border-radius: 50% !important;
            position: absolute !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            cursor: grab !important;
            box-shadow: 0 2px 4px rgba(0,0,0,0.4) !important;
            z-index: 2 !important;
          }

          .rrweb-player-custom .rr-progress__handler:active {
            cursor: grabbing !important;
          }

          /* ========== BUTTONS ROW ========== */
          .rrweb-player-custom .rr-controller__btns {
            order: 2 !important;
            display: flex !important;
            align-items: center !important;
            padding: 12px 16px !important;
            background: transparent !important;
            width: 100% !important;
            gap: 0 !important;
            box-sizing: border-box !important;
            justify-content: center !important;
            font-size: 13px !important;
          }

          /* Play/Pause button - circular */
          .rrweb-player-custom .rr-controller__btns > button:first-of-type {
            background: #27272a !important;
            border: none !important;
            border-radius: 50% !important;
            width: 40px !important;
            height: 40px !important;
            min-width: 40px !important;
            padding: 0 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            transition: background 0.15s ease !important;
            flex-shrink: 0 !important;
            margin-right: 12px !important;
          }

          .rrweb-player-custom .rr-controller__btns > button:first-of-type:hover {
            background: #3f3f46 !important;
          }

          .rrweb-player-custom .rr-controller__btns > button:first-of-type svg {
            fill: #ffffff !important;
            width: 16px !important;
            height: 16px !important;
          }

          /* ========== SPEED BUTTONS - Grouped with bg colors ========== */
          .rrweb-player-custom .rr-controller__btns > button:not(:first-of-type):not(:last-of-type) {
            background: #27272a !important;
            border: none !important;
            color: #a1a1aa !important;
            padding: 0 14px !important;
            font-size: 14px !important;
            font-weight: 500 !important;
            cursor: pointer !important;
            transition: all 0.15s ease !important;
            min-width: auto !important;
            width: 44px !important;
            height: 36px !important;
            margin: 0 !important;
            border-radius: 0px;
          }

          /* First speed button - round left corners + push to right */
          .rrweb-player-custom .rr-controller__btns > button:nth-of-type(2) {
            border-radius: 6px 0 0 6px !important;
            margin-left: auto !important;
          }

          /* Last speed button - round right corners, no right border */
          .rrweb-player-custom .rr-controller__btns > button:nth-of-type(6) {
            border-radius: 0 6px 6px 0 !important;
            border-right: none !important;
          }

          .rrweb-player-custom .rr-controller__btns > button:not(:first-of-type):not(:last-of-type):hover {
            background: #3f3f46 !important;
            color: #ffffff !important;
          }

          /* Active speed button - lighter background */
          .rrweb-player-custom .rr-controller__btns > button:not(:first-of-type):not(:last-of-type).active {
            background: #52525b !important;
            color: #ffffff !important;
          }

          /* ========== SKIP INACTIVE BUTTON ========== */
          .rrweb-player-custom .switch {
            position: relative !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            font-size: 14px !important;
            font-weight: 400 !important;
            color: #a1a1aa !important;
            white-space: nowrap !important;
            height: 36px !important;
            padding: 0 12px !important;
            background: #27272a !important;
            margin-left: 12px !important;
            border-radius: 6px !important;
            transition: all 0.15s ease !important;
            text-transform: capitalize !important;
          }

          .rrweb-player-custom .switch:hover {
            background: #3f3f46 !important;
            color: #ffffff !important;
          }

          /* Active state when checked - lighter background */
          .rrweb-player-custom .switch:has(input:checked) {
            background: #52525b !important;
            color: #ffffff !important;
          }

          /* Label text (the "skip inactive" text) */
          .rrweb-player-custom .switch .label {
            color: inherit !important;
            font-size: 14px !important;
            font-weight: 400 !important;
            margin: 0 !important;
            pointer-events: none !important;
          }

          /* Visual toggle switch - make it cover entire button for clicking */
          .rrweb-player-custom .switch label {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            opacity: 0 !important;
            cursor: pointer !important;
            margin: 0 !important;
            padding: 0 !important;
            z-index: 1 !important;
          }

          .rrweb-player-custom .switch label::before,
          .rrweb-player-custom .switch label::after {
            display: none !important;
          }

          .rrweb-player-custom .switch input[type="checkbox"] {
            position: absolute !important;
            opacity: 0 !important;
            width: 0 !important;
            height: 0 !important;
            pointer-events: none !important;
          }

          /* ========== FULLSCREEN BUTTON - Hidden ========== */
          .rrweb-player-custom .rr-controller__btns > button:last-of-type {
            display: none !important;
          }
        `}</style>
      </DialogContent>
    </Dialog>
  );
}
