"use client";

import { useEffect } from "react";

export function useAutoResize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  minHeight: number = 100,
  maxHeight: number = 200
) {
  useEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;

    // Reset height to auto to get accurate scrollHeight
    textarea.style.height = "auto";

    // Get the scroll height (content height)
    const scrollHeight = textarea.scrollHeight;

    // Calculate new height within bounds
    const newHeight = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${newHeight}px`;

    // Enable scrolling if content exceeds max height
    if (scrollHeight > maxHeight) {
      textarea.style.overflowY = "auto";
    } else {
      textarea.style.overflowY = "hidden";
    }
  }, [ref, value, minHeight, maxHeight]);
}
