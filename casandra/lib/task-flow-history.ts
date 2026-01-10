/**
 * Task Flow History Manager
 * Implements Command pattern for comprehensive undo/redo functionality
 */

import { toast } from "sonner";

export type HistoryActionType =
  | "slide-add"
  | "slide-delete"
  | "slide-reorder"
  | "slide-duplicate"
  | "media-add"
  | "media-delete"
  | "media-reorder"
  | "media-paste"
  | "media-replace"
  | "text-change"
  | "layout-change"
  | "question-add"
  | "question-delete"
  | "question-update";

export interface HistoryAction {
  type: HistoryActionType;
  undo: () => void;
  redo: () => void;
  description: string;
  timestamp: number;
}

interface HistoryState {
  past: HistoryAction[];
  future: HistoryAction[];
  maxSize: number;
}

// Global history state
const historyState: HistoryState = {
  past: [],
  future: [],
  maxSize: 50, // Maximum number of actions to keep in history
};

// Listeners for history changes
type HistoryListener = (canUndo: boolean, canRedo: boolean) => void;
const listeners: Set<HistoryListener> = new Set();

/**
 * Notify all listeners of history state change
 */
function notifyListeners(): void {
  const canUndo = historyState.past.length > 0;
  const canRedo = historyState.future.length > 0;
  listeners.forEach((listener) => listener(canUndo, canRedo));
}

/**
 * Subscribe to history changes
 */
export function subscribeToHistory(listener: HistoryListener): () => void {
  listeners.add(listener);
  // Immediately notify with current state
  listener(historyState.past.length > 0, historyState.future.length > 0);
  
  // Return unsubscribe function
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Push a new action to history
 * This clears the redo stack
 */
export function pushAction(action: Omit<HistoryAction, "timestamp">): void {
  const actionWithTimestamp: HistoryAction = {
    ...action,
    timestamp: Date.now(),
  };
  
  historyState.past.push(actionWithTimestamp);
  historyState.future = []; // Clear redo stack
  
  // Trim history if it exceeds max size
  if (historyState.past.length > historyState.maxSize) {
    historyState.past.shift();
  }
  
  notifyListeners();
}

/**
 * Undo the last action
 */
export function undo(): boolean {
  const action = historyState.past.pop();
  
  if (!action) {
    toast.info("Nothing to undo");
    return false;
  }
  
  try {
    action.undo();
    historyState.future.push(action);
    toast.info(`Undo: ${action.description}`);
    notifyListeners();
    return true;
  } catch (error) {
    console.error("Failed to undo action:", error);
    // Put the action back if undo failed
    historyState.past.push(action);
    toast.error("Failed to undo");
    return false;
  }
}

/**
 * Redo the last undone action
 */
export function redo(): boolean {
  const action = historyState.future.pop();
  
  if (!action) {
    toast.info("Nothing to redo");
    return false;
  }
  
  try {
    action.redo();
    historyState.past.push(action);
    toast.info(`Redo: ${action.description}`);
    notifyListeners();
    return true;
  } catch (error) {
    console.error("Failed to redo action:", error);
    // Put the action back if redo failed
    historyState.future.push(action);
    toast.error("Failed to redo");
    return false;
  }
}

/**
 * Check if undo is available
 */
export function canUndo(): boolean {
  return historyState.past.length > 0;
}

/**
 * Check if redo is available
 */
export function canRedo(): boolean {
  return historyState.future.length > 0;
}

/**
 * Clear all history
 */
export function clearHistory(): void {
  historyState.past = [];
  historyState.future = [];
  notifyListeners();
}

/**
 * Get history stats for debugging
 */
export function getHistoryStats(): { undoCount: number; redoCount: number } {
  return {
    undoCount: historyState.past.length,
    redoCount: historyState.future.length,
  };
}

// =====================================
// History Action Creators
// =====================================

/**
 * Create a text change action with debouncing support
 * Groups rapid text changes into a single undo action
 */
let textChangeTimeout: NodeJS.Timeout | null = null;
let pendingTextChange: {
  fieldId: string;
  oldValue: string;
  newValue: string;
  description: string;
  applyChange: (value: string) => void;
} | null = null;

export function createTextChangeAction(
  fieldId: string,
  oldValue: string,
  newValue: string,
  description: string,
  applyChange: (value: string) => void,
  debounceMs: number = 500
): void {
  // If there's already a pending change for this field, update it
  if (pendingTextChange && pendingTextChange.fieldId === fieldId) {
    pendingTextChange.newValue = newValue;
    // Keep the original oldValue for proper undo
  } else {
    // New text change
    pendingTextChange = {
      fieldId,
      oldValue,
      newValue,
      description,
      applyChange,
    };
  }
  
  // Clear existing timeout
  if (textChangeTimeout) {
    clearTimeout(textChangeTimeout);
  }
  
  // Set new timeout to commit the change
  textChangeTimeout = setTimeout(() => {
    if (pendingTextChange) {
      const { oldValue: old, newValue: newVal, description: desc, applyChange: apply } = pendingTextChange;
      
      // Only push if there's an actual change
      if (old !== newVal) {
        pushAction({
          type: "text-change",
          description: desc,
          undo: () => apply(old),
          redo: () => apply(newVal),
        });
      }
      
      pendingTextChange = null;
    }
    textChangeTimeout = null;
  }, debounceMs);
}

/**
 * Flush any pending text changes immediately
 * Call this before navigating away or saving
 */
export function flushPendingTextChanges(): void {
  if (textChangeTimeout) {
    clearTimeout(textChangeTimeout);
    textChangeTimeout = null;
  }
  
  if (pendingTextChange) {
    const { oldValue, newValue, description, applyChange } = pendingTextChange;
    
    if (oldValue !== newValue) {
      pushAction({
        type: "text-change",
        description,
        undo: () => applyChange(oldValue),
        redo: () => applyChange(newValue),
      });
    }
    
    pendingTextChange = null;
  }
}
