"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The ATS layer is the same document printed. The browser's own PDF export
 * keeps the text selectable and the heading structure intact, which is exactly
 * what a parser needs — no canvas, no image, no rasterised text.
 */
export function PrintButton() {
  return (
    <Button size="sm" onClick={() => window.print()}>
      <Download className="size-3.5" />
      Download PDF
    </Button>
  );
}
