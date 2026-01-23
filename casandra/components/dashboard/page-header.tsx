"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { ChevronRight } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title?: string;
  breadcrumbs?: BreadcrumbItem[];
  children?: ReactNode;
  onTitleDoubleClick?: () => void;
  isEditingTitle?: boolean;
  editingValue?: string;
  onEditingValueChange?: (value: string) => void;
  onEditingComplete?: () => void;
  onEditingCancel?: () => void;
}

export function PageHeader({
  title,
  breadcrumbs,
  children,
  onTitleDoubleClick,
  isEditingTitle,
  editingValue,
  onEditingValueChange,
  onEditingComplete,
  onEditingCancel,
}: PageHeaderProps) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastAnimatedPath = useRef<string | null>(null);
  const hasFocusedRef = useRef(false);

  // Auto-generate breadcrumbs from pathname if not provided
  const generatedBreadcrumbs = breadcrumbs || generateBreadcrumbs(pathname, title);

  useEffect(() => {
    // Only animate if the path actually changed
    if (lastAnimatedPath.current === pathname) return;
    lastAnimatedPath.current = pathname;

    gsap.fromTo(
      headerRef.current,
      { opacity: 0, y: -10 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }
    );
  }, [pathname]);

  // Focus and select all text when editing starts
  useEffect(() => {
    if (isEditingTitle && inputRef.current) {
      hasFocusedRef.current = false;
      // Use setTimeout to ensure the input is fully rendered and dropdown is closed
      // Increased timeout to 100ms to ensure dropdown has fully closed
      const focusTimeout = setTimeout(() => {
        if (inputRef.current && isEditingTitle) {
          inputRef.current.focus();
          inputRef.current.select();
          // Mark as focused after a brief delay to allow the select to complete
          setTimeout(() => {
            hasFocusedRef.current = true;
          }, 50);
        }
      }, 100);

      return () => clearTimeout(focusTimeout);
    } else {
      hasFocusedRef.current = false;
    }
  }, [isEditingTitle]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onEditingComplete?.();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onEditingCancel?.();
    }
  };

  const handleBlur = () => {
    // Use a small delay to ensure we're not in the middle of focus initialization
    // This prevents the blur from completing editing when dropdown is still closing
    setTimeout(() => {
      if (hasFocusedRef.current && isEditingTitle) {
        onEditingComplete?.();
      }
    }, 50);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b-[0.5px] border-neutral-700/60 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 px-4"
    >
      <SidebarTrigger className="-ml-1" />
      <div className="flex flex-1 items-center justify-between">
        <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
          {generatedBreadcrumbs.map((crumb, index) => {
            const isLast = index === generatedBreadcrumbs.length - 1;
            return (
              <div key={index} className="flex items-center gap-1">
                {index > 0 && (
                  <ChevronRight className="size-3 text-muted-foreground/50" />
                )}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className={cn(
                      "text-muted-foreground hover:text-foreground transition-colors cursor-pointer",
                      "text-sm"
                    )}
                  >
                    {crumb.label}
                  </Link>
                ) : isLast && isEditingTitle ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={editingValue || ""}
                    onChange={(e) => onEditingValueChange?.(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={handleBlur}
                    className="text-sm font-semibold text-foreground bg-transparent border-b-[0.5px] border-foreground/30 outline-none focus:border-foreground/60 min-w-[100px]"
                  />
                ) : (
                  <span
                    className={cn(
                      "text-sm",
                      isLast ? "font-semibold text-foreground" : "text-muted-foreground",
                      isLast && onTitleDoubleClick && "cursor-text"
                    )}
                    onDoubleClick={isLast ? onTitleDoubleClick : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </div>
            );
          })}
        </nav>
        {children && <div className="flex items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

// Helper function to generate breadcrumbs from pathname
function generateBreadcrumbs(pathname: string, customTitle?: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs: BreadcrumbItem[] = [];

  // Page name mappings
  const pageNames: Record<string, string> = {
    home: "Home",
    products: "Products",
    studies: "Studies",
    participants: "Participants",
    billing: "Billing",
    settings: "Settings",
    trash: "Trash",
    "whats-new": "What's New",
    help: "Help",
    new: "New",
    edit: "Edit",
    "my-studies": "My Studies",
    rewards: "Rewards",
    community: "Community",
  };

  let currentPath = "";
  segments.forEach((segment, index) => {
    currentPath += `/${segment}`;
    const isLast = index === segments.length - 1;

    // Skip UUID segments in the middle, but use custom title for the last one
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment);

    if (isUuid) {
      if (isLast && customTitle) {
        breadcrumbs.push({ label: customTitle });
      }
      // Skip UUID in breadcrumb path
      return;
    }

    const label = isLast && customTitle ? customTitle : pageNames[segment] || capitalize(segment);
    breadcrumbs.push({
      label,
      href: isLast ? undefined : currentPath,
    });
  });

  return breadcrumbs;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
