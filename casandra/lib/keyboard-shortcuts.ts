/**
 * Centralized keyboard shortcuts configuration
 * Modify shortcuts here to update them throughout the app
 */

export interface KeyboardShortcut {
  key: string;
  code?: string; // Optional key code for special characters
  modifiers: readonly ("ctrl" | "shift" | "alt" | "meta")[];
  description: string;
}

// Helper to format shortcut for display
export function formatShortcut(shortcut: KeyboardShortcut): string {
  const isMac = typeof navigator !== "undefined" && navigator.platform.toUpperCase().indexOf("MAC") >= 0;
  
  const modifierMap: Record<string, string> = {
    ctrl: isMac ? "⌘" : "Ctrl",
    shift: isMac ? "⇧" : "Shift",
    alt: isMac ? "⌥" : "Alt",
    meta: isMac ? "⌘" : "Win",
  };
  
  const parts = shortcut.modifiers.map(m => modifierMap[m]);
  
  // Format key nicely
  let keyDisplay = shortcut.key;
  if (shortcut.key === "ArrowLeft") keyDisplay = "←";
  else if (shortcut.key === "ArrowRight") keyDisplay = "→";
  else if (shortcut.key === "ArrowUp") keyDisplay = "↑";
  else if (shortcut.key === "ArrowDown") keyDisplay = "↓";
  else if (shortcut.key === "Backspace") keyDisplay = isMac ? "⌫" : "Backspace";
  else keyDisplay = shortcut.key.toUpperCase();
  
  parts.push(keyDisplay);
  
  return parts.join(isMac ? "" : "+");
}

// Check if a keyboard event matches a shortcut
export function matchesShortcut(event: KeyboardEvent, shortcut: KeyboardShortcut): boolean {
  // Match key by value or code
  let keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
  
  // Also check by code if provided (useful for special characters)
  if (shortcut.code) {
    keyMatch = keyMatch || event.code === shortcut.code;
  }
  
  // For letter keys, also check by KeyX code
  if (!keyMatch && shortcut.key.length === 1 && /[a-zA-Z]/.test(shortcut.key)) {
    keyMatch = event.code.toLowerCase() === `key${shortcut.key.toLowerCase()}`;
  }
  
  const ctrlRequired = shortcut.modifiers.includes("ctrl");
  const shiftRequired = shortcut.modifiers.includes("shift");
  const altRequired = shortcut.modifiers.includes("alt");
  
  // On Mac, treat Cmd as Ctrl for shortcuts
  const ctrlPressed = event.ctrlKey || event.metaKey;
  
  return (
    keyMatch &&
    ctrlPressed === ctrlRequired &&
    event.shiftKey === shiftRequired &&
    event.altKey === altRequired
  );
}

// =====================================
// GLOBAL SHORTCUTS
// =====================================

export const SHORTCUTS = {
  // Focus mode
  FOCUS_MODE: {
    key: ".",
    modifiers: ["ctrl"] as const,
    description: "Toggle focus mode",
  },
  
  // Navigation
  NAVIGATION: {
    PREV_SLIDE: {
      key: "ArrowLeft",
      modifiers: [] as const,
      description: "Go to previous slide",
    },
    NEXT_SLIDE: {
      key: "ArrowRight",
      modifiers: [] as const,
      description: "Go to next slide",
    },
  },
  
  // Slide controls (use Ctrl+Shift modifier to avoid browser conflicts)
  SLIDE: {
    MOVE_LEFT: {
      key: "ArrowLeft",
      modifiers: ["ctrl", "shift"] as const,
      description: "Move slide left",
    },
    MOVE_RIGHT: {
      key: "ArrowRight",
      modifiers: ["ctrl", "shift"] as const,
      description: "Move slide right",
    },
    FORM_LAYOUT: {
      key: "1",
      code: "Digit1",
      modifiers: ["ctrl", "shift"] as const,
      description: "Form slide (Questions only)",
    },
    SPLIT_LAYOUT: {
      key: "2",
      code: "Digit2",
      modifiers: ["ctrl", "shift"] as const,
      description: "Split slide (Media + Questions)",
    },
    MEDIA_LAYOUT: {
      key: "3",
      code: "Digit3",
      modifiers: ["ctrl", "shift"] as const,
      description: "Media slide (Media only)",
    },
    FOCUS_MODE: {
      key: "f",
      modifiers: ["ctrl", "shift"] as const,
      description: "Focus mode",
    },
    DELETE: {
      key: "Backspace",
      modifiers: ["shift"] as const,
      description: "Delete task",
    },
    DUPLICATE: {
      key: "d",
      modifiers: ["ctrl"] as const,
      description: "Duplicate slide",
    },
  },
  
  // History controls
  HISTORY: {
    UNDO: {
      key: "z",
      modifiers: ["ctrl"] as const,
      description: "Undo",
    },
    REDO: {
      key: "z",
      modifiers: ["ctrl", "shift"] as const,
      description: "Redo",
    },
  },
  
  // Media controls
  MEDIA: {
    UPLOAD: {
      key: "u",
      modifiers: ["ctrl"] as const,
      description: "Upload media",
    },
    PASTE: {
      key: "v",
      modifiers: ["ctrl"] as const,
      description: "Paste media from clipboard",
    },
    COPY: {
      key: "c",
      modifiers: ["ctrl"] as const,
      description: "Copy selected media",
    },
    DELETE: {
      key: "Backspace",
      modifiers: [] as const,
      description: "Delete selected media",
    },
    MOVE_UP: {
      key: "ArrowUp",
      modifiers: ["ctrl"] as const,
      description: "Move media up",
    },
    MOVE_DOWN: {
      key: "ArrowDown",
      modifiers: ["ctrl"] as const,
      description: "Move media down",
    },
    SELECT_ALL: {
      key: "a",
      modifiers: ["ctrl"] as const,
      description: "Select all media",
    },
    TOGGLE_MEDIA_TYPE: {
      key: "m",
      modifiers: ["ctrl"] as const,
      description: "Toggle media/figma",
    },
  },
  
  // Question controls
  QUESTION: {
    ADD: {
      key: "q",
      modifiers: ["ctrl"] as const,
      description: "Add new question",
    },
  },
} as const;

// Cache for formatted shortcuts
const shortcutTextCache = new Map<KeyboardShortcut, string>();

// Export helper for dynamic shortcut text
export function getShortcutText(shortcut: KeyboardShortcut): string {
  // Check cache first
  const cached = shortcutTextCache.get(shortcut);
  if (cached) return cached;
  
  const formatted = formatShortcut(shortcut);
  shortcutTextCache.set(shortcut, formatted);
  return formatted;
}
