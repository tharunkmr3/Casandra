"use client";

import * as React from "react";
import { SHORTCUTS, matchesShortcut } from "./keyboard-shortcuts";

interface FocusModeContextType {
  isFocusMode: boolean;
  setFocusMode: (value: boolean) => void;
  toggleFocusMode: () => void;
}

const FocusModeContext = React.createContext<FocusModeContextType | null>(null);

export function useFocusMode() {
  const context = React.useContext(FocusModeContext);
  if (!context) {
    throw new Error("useFocusMode must be used within a FocusModeProvider");
  }
  return context;
}

// Safe hook that returns null if outside provider (useful for optional usage)
export function useFocusModeSafe() {
  return React.useContext(FocusModeContext);
}

interface FocusModeProviderProps {
  children: React.ReactNode;
}

export function FocusModeProvider({ children }: FocusModeProviderProps) {
  const [isFocusMode, setFocusMode] = React.useState(false);

  const toggleFocusMode = React.useCallback(() => {
    setFocusMode((prev) => !prev);
  }, []);

  // Global keyboard shortcut for focus mode
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for focus mode shortcut (Ctrl + .)
      if (matchesShortcut(event, SHORTCUTS.FOCUS_MODE)) {
        event.preventDefault();
        toggleFocusMode();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleFocusMode]);

  const contextValue = React.useMemo<FocusModeContextType>(
    () => ({
      isFocusMode,
      setFocusMode,
      toggleFocusMode,
    }),
    [isFocusMode, toggleFocusMode]
  );

  return (
    <FocusModeContext.Provider value={contextValue}>
      {children}
    </FocusModeContext.Provider>
  );
}

