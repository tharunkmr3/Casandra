"use client";

import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

// Type definitions for Electron API
interface ElectronAPI {
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;
  fullscreen: () => Promise<void>;
  getWindowState: () => Promise<{ isMaximized: boolean; isFullscreen: boolean }>;
  onWindowStateChanged: (callback: (state: { isMaximized?: boolean; isFullscreen?: boolean }) => void) => () => void;
  platform: string;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function WindowTitlebar() {
  const [isElectron, setIsElectron] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setIsHoveringControls] = useState(false);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    // Check for Electron environment
    const checkElectronEnv = () => {
      return typeof window !== "undefined" && window.electronAPI !== undefined;
    };

    if (checkElectronEnv()) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setIsElectron(true);
      setIsMac(window.electronAPI?.platform === "darwin");
      /* eslint-enable react-hooks/set-state-in-effect */

      // Add class for titlebar spacing
      document.body.classList.add("electron-app");

      // Get initial window state
      window.electronAPI?.getWindowState().then((state) => {
        setIsMaximized(state.isMaximized);
        setIsFullscreen(state.isFullscreen);
        document.body.classList.toggle("electron-fullscreen", state.isFullscreen);
      });

      // Listen for window state changes
      const cleanup = window.electronAPI?.onWindowStateChanged((state) => {
        if (state.isMaximized !== undefined) {
          setIsMaximized(state.isMaximized);
        }
        if (state.isFullscreen !== undefined) {
          setIsFullscreen(state.isFullscreen);
          document.body.classList.toggle("electron-fullscreen", state.isFullscreen);
        }
      });

      return () => {
        cleanup?.();
        document.body.classList.remove("electron-app");
        document.body.classList.remove("electron-fullscreen");
      };
    }
  }, []);

  const handleClose = useCallback(async () => {
    if (isElectron) {
      await window.electronAPI?.close();
    }
  }, [isElectron]);

  const handleMinimize = useCallback(async () => {
    if (isElectron) {
      await window.electronAPI?.minimize();
    }
  }, [isElectron]);

  const handleMaximize = useCallback(async () => {
    if (isElectron) {
      await window.electronAPI?.maximize();
    }
  }, [isElectron]);

  const _handleFullscreen = useCallback(async (e: React.MouseEvent) => {
    if (isElectron) {
      // Option+Click on macOS toggles maximize instead of fullscreen
      if (e.altKey && isMac) {
        await window.electronAPI?.maximize();
      } else {
        await window.electronAPI?.fullscreen();
      }
    }
  }, [isElectron, isMac]);

  const handleDoubleClick = useCallback(async (e: React.MouseEvent) => {
    // Don't trigger on button double clicks
    if ((e.target as HTMLElement).closest("button")) return;

    if (isElectron) {
      await window.electronAPI?.maximize();
    }
  }, [isElectron]);

  // Don't render anything if not in Electron environment
  if (!isElectron) {
    return null;
  }

  // Hide titlebar in fullscreen
  if (isFullscreen) {
    return null;
  }

  // On macOS, native traffic lights are shown, so we only need the drag region
  if (isMac) {
    return (
      <div
        className={cn(
          "fixed top-0 left-0 right-0 z-[9999] h-7 flex items-center select-none",
          "bg-sidebar border-b-[0.5px] border-border/40",
          "app-drag-region"
        )}
        style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
        onDoubleClick={handleDoubleClick}
      >
        {/* Left spacer for traffic lights */}
        <div className="w-[78px] shrink-0" />

        {/* Center - App name */}
        <div className="flex-1 flex items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-muted-foreground/70">Casandra</span>
        </div>

        {/* Right side spacer for balance */}
        <div className="w-[78px] shrink-0" />
      </div>
    );
  }

  // On Windows/Linux, render custom traffic light buttons
  return (
    <div
      className={cn(
        "fixed top-0 left-0 right-0 z-[9999] h-8 flex items-center select-none",
        "bg-sidebar border-b-[0.5px] border-border/40"
      )}
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
      onDoubleClick={handleDoubleClick}
    >
      {/* Left side - App icon and name */}
      <div className="flex items-center gap-2 pl-3 h-full">
        <span className="text-[11px] font-medium text-muted-foreground/70">Casandra</span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right side - Window controls */}
      <div
        className="flex items-center h-full"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
        onMouseEnter={() => setIsHoveringControls(true)}
        onMouseLeave={() => setIsHoveringControls(false)}
      >
        {/* Minimize */}
        <button
          onClick={handleMinimize}
          className="h-full px-4 flex items-center justify-center hover:bg-foreground/10 transition-colors focus:outline-none"
          aria-label="Minimize"
        >
          <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor" className="text-foreground">
            <rect width="10" height="1" />
          </svg>
        </button>

        {/* Maximize/Restore */}
        <button
          onClick={handleMaximize}
          className="h-full px-4 flex items-center justify-center hover:bg-foreground/10 transition-colors focus:outline-none"
          aria-label={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" className="text-foreground" strokeWidth="1">
              <rect x="2" y="0" width="8" height="8" rx="0" />
              <rect x="0" y="2" width="8" height="8" rx="0" fill="var(--sidebar)" />
              <rect x="0" y="2" width="8" height="8" rx="0" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" className="text-foreground" strokeWidth="1">
              <rect x="0.5" y="0.5" width="9" height="9" rx="0" />
            </svg>
          )}
        </button>

        {/* Close */}
        <button
          onClick={handleClose}
          className="h-full px-4 flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors focus:outline-none"
          aria-label="Close"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
            <line x1="1" y1="1" x2="9" y2="9" />
            <line x1="9" y1="1" x2="1" y2="9" />
          </svg>
        </button>
      </div>
    </div>
  );
}
