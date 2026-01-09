/**
 * Task Flow Clipboard Manager
 * Handles copy/paste of media items between slides
 */

import { toast } from "sonner";

export interface ClipboardMediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

// In-memory clipboard store for media items
let clipboardMedia: ClipboardMediaItem[] = [];

/**
 * Copy media items to the app clipboard
 */
export function copyMediaToClipboard(items: ClipboardMediaItem[]): void {
  if (items.length === 0) {
    return;
  }
  
  clipboardMedia = items.map(item => ({
    ...item,
    // Generate new IDs for pasted items to avoid conflicts
    id: `${item.id}-copy`,
  }));
  
  const count = items.length;
  toast.success(`${count} ${count === 1 ? "item" : "items"} copied`);
}

/**
 * Get media items from the app clipboard
 * Returns null if clipboard is empty
 */
export function getClipboardMedia(): ClipboardMediaItem[] | null {
  if (clipboardMedia.length === 0) {
    return null;
  }
  
  // Return copies with new unique IDs
  return clipboardMedia.map(item => ({
    ...item,
    id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  }));
}

/**
 * Check if clipboard has media items
 */
export function hasClipboardMedia(): boolean {
  return clipboardMedia.length > 0;
}

/**
 * Clear the clipboard
 */
export function clearClipboard(): void {
  clipboardMedia = [];
}

/**
 * Show toast when trying to paste with empty clipboard
 */
export function showEmptyClipboardToast(): void {
  toast.error("Nothing to paste in clipboard");
}
