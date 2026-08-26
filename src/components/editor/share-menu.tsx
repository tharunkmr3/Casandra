"use client";

import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Share is the whole publishing story.
 *
 * The URL is minted with the resume and is always live, so there is nothing to
 * publish and nothing to toggle — this menu just hands the link over. The PDF
 * lives here too, because a download is the same document leaving by a
 * different door.
 */
export function ShareMenu({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = legacyCopy(url);
    }
    if (!ok) return; // Blocked outright — the link is still readable in the row.
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  // Close first: the menu renders in a portal, outside the editor's no-print
  // wrapper, and a print dialog fired mid-frame would capture it.
  const download = () => {
    setOpen(false);
    setTimeout(() => window.print(), 120);
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger
        className={cn(
          "flex h-[26px] shrink-0 items-center gap-1 rounded-field bg-[#3b82f6] pl-3 pr-2",
          "text-[12px] font-medium text-white transition-colors hover:bg-[#2563eb]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]/40",
        )}
      >
        Share
        <ChevronDown className="size-3 opacity-70" />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "no-print z-50 w-[272px] rounded-[10px] border border-n92 bg-n100 p-2",
            "shadow-lift",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          )}
        >
          <div className="flex items-center gap-1.5 px-1 pb-2 text-[11px] text-n35">
            <Globe className="size-3 text-brand" />
            Anyone with the link can view
          </div>

          <DropdownMenu.Item
            aria-label={copied ? "Link copied" : "Copy share link"}
            onSelect={(e) => {
              e.preventDefault();
              void copy();
            }}
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded-field bg-n95 py-1 pl-2 pr-1",
              "outline-none data-[highlighted]:bg-n92",
            )}
          >
            <span className="min-w-0 flex-1 truncate text-[11.5px] text-content">
              {url.replace(/^https?:\/\//, "")}
            </span>
            <span
              className={cn(
                "flex h-[22px] shrink-0 items-center gap-1 rounded-[5px] px-2",
                "text-[11px] font-medium transition-colors",
                copied ? "bg-brand/12 text-brand" : "bg-brand text-white",
              )}
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? "Copied" : "Copy"}
            </span>
          </DropdownMenu.Item>

          <div className="my-1.5 h-px bg-n92" />

          <DropdownMenu.Item asChild>
            <a href={url} target="_blank" rel="noreferrer noopener" className={ROW}>
              <ArrowUpRight className="size-3.5 text-n35" />
              Open link
            </a>
          </DropdownMenu.Item>

          <DropdownMenu.Item onSelect={download} className={ROW}>
            <Download className="size-3.5 text-n35" />
            Download PDF
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/**
 * The async Clipboard API is denied outright in embedded and non-secure
 * contexts, where a selection-based copy still goes through.
 */
function legacyCopy(text: string) {
  const el = document.createElement("textarea");
  el.value = text;
  el.readOnly = true;
  el.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(el);
  el.select();

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  el.remove();
  return ok;
}

const ROW = cn(
  "flex h-7 cursor-pointer items-center gap-2 rounded-row px-2 text-[12px] text-content",
  "outline-none data-[highlighted]:bg-n95",
);
