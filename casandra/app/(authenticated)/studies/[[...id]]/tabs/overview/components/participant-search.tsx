"use client";

import { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  Add01Icon,
  UserGroupIcon,
  UserIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ParticipantGroup, Participant, TargetAudienceMember } from "@/lib/api";

interface ParticipantSearchProps {
  groups: ParticipantGroup[];
  participants: Participant[];
  selectedTargets: TargetAudienceMember[];
  showErrors: boolean;
  onAddTarget: (target: TargetAudienceMember) => void;
  onRemoveTarget: (targetId: string, targetType: "group" | "participant" | "email") => void;
  onAddNewEmail?: (email: string) => void;
  totalUniqueParticipants?: number;
  hasDuplicates?: boolean;
}

export function ParticipantSearch({
  groups,
  participants,
  selectedTargets,
  showErrors,
  onAddTarget,
  onRemoveTarget,
  onAddNewEmail,
  totalUniqueParticipants,
  hasDuplicates,
}: ParticipantSearchProps) {
  const searchRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  // Close search results when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Email validation helper
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isEmailQuery = isValidEmail(trimmedQuery);
  const emailAlreadyAdded = selectedTargets.some(
    (t) =>
      (t.type === "email" && t.email?.toLowerCase() === trimmedQuery) ||
      (t.type === "participant" && t.email?.toLowerCase() === trimmedQuery)
  );
  const participantWithEmail = participants.find((p) => p.email.toLowerCase() === trimmedQuery);

  // Filter search results
  const searchResults: Array<{
    id: string;
    type: "group" | "participant" | "email";
    name: string;
    email?: string;
    color?: string;
    count?: number;
  }> = [
    ...groups
      .filter(
        (g) =>
          (!searchQuery.trim() || g.name.toLowerCase().includes(searchQuery.toLowerCase())) &&
          !selectedTargets.find((t) => t.id === g.id && t.type === "group")
      )
      .map((g) => ({
        id: g.id,
        type: "group" as const,
        name: g.name,
        color: g.color || "#3B82F6",
        count: g.participant_count,
      })),
    ...participants
      .filter(
        (p) =>
          (!searchQuery.trim() ||
            p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.full_name?.toLowerCase().includes(searchQuery.toLowerCase())) &&
          !selectedTargets.find((t) => t.id === p.id && t.type === "participant")
      )
      .map((p) => ({
        id: p.id,
        type: "participant" as const,
        name: p.full_name || p.email,
        email: p.full_name ? p.email : undefined,
      })),
    ...(isEmailQuery && !emailAlreadyAdded && !participantWithEmail
      ? [
          {
            id: `email-${trimmedQuery}`,
            type: "email" as const,
            name: trimmedQuery,
            email: trimmedQuery,
          },
        ]
      : []),
  ];

  // Reset highlighted index when search results change
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [searchQuery]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightedIndex >= 0 && dropdownRef.current) {
      const items = dropdownRef.current.querySelectorAll("[data-dropdown-item]");
      const highlightedItem = items[highlightedIndex] as HTMLElement;
      if (highlightedItem) {
        highlightedItem.scrollIntoView({ block: "nearest" });
      }
    }
  }, [highlightedIndex]);

  const addTarget = (target: TargetAudienceMember) => {
    // If adding a new email (not an existing participant), open the add participant panel
    if (target.type === "email" && onAddNewEmail) {
      onAddNewEmail(target.email || target.name);
      setSearchQuery("");
      setShowSearchResults(false);
      setHighlightedIndex(-1);
      return;
    }
    onAddTarget(target);
    setSearchQuery("");
    setShowSearchResults(false);
    setHighlightedIndex(-1);
  };

  // Keyboard handler for search input
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSearchResults || searchResults.length === 0) {
      if (e.key === "Enter" && isEmailQuery && !emailAlreadyAdded && !participantWithEmail) {
        e.preventDefault();
        // If adding a new email, open the add participant panel
        if (onAddNewEmail) {
          onAddNewEmail(trimmedQuery);
          setSearchQuery("");
          setShowSearchResults(false);
          setHighlightedIndex(-1);
          return;
        }
        addTarget({
          id: `email-${trimmedQuery}`,
          type: "email",
          name: trimmedQuery,
          email: trimmedQuery,
        });
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < searchResults.length - 1 ? prev + 1 : 0));
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : searchResults.length - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < searchResults.length) {
          const result = searchResults[highlightedIndex];
          addTarget({
            id: result.id,
            type: result.type,
            name: result.name,
            email: result.type === "participant" || result.type === "email" ? result.email : undefined,
            color: result.type === "group" ? result.color : undefined,
            count: result.type === "group" ? result.count : undefined,
          });
        } else if (searchResults.length > 0) {
          const result = searchResults[0];
          addTarget({
            id: result.id,
            type: result.type,
            name: result.name,
            email: result.type === "participant" || result.type === "email" ? result.email : undefined,
            color: result.type === "group" ? result.color : undefined,
            count: result.type === "group" ? result.count : undefined,
          });
        }
        break;
      case "Escape":
        e.preventDefault();
        setShowSearchResults(false);
        setHighlightedIndex(-1);
        break;
    }
  };

  const inputClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";

  return (
    <div className="flex-1 w-full">
      <div ref={searchRef} className="relative">
        <Input
          placeholder="Search groups, participants, or add email..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowSearchResults(true);
          }}
          onFocus={() => setShowSearchResults(true)}
          onKeyDown={handleSearchKeyDown}
          className={inputClassName}
        />

        {/* Search Results Dropdown */}
        {showSearchResults && searchResults.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute top-full left-0 right-0 mt-1 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-xl z-[100] max-h-[160px] overflow-auto"
            style={{ boxShadow: "0 10px 40px -10px rgba(0,0,0,0.5)" }}
          >
            {searchResults.map((result, index) => (
              <button
                key={`${result.type}-${result.id}`}
                type="button"
                data-dropdown-item
                onClick={() =>
                  addTarget({
                    id: result.id,
                    type: result.type,
                    name: result.name,
                    email:
                      result.type === "participant" || result.type === "email"
                        ? result.email
                        : undefined,
                    color: result.type === "group" ? result.color : undefined,
                    count: result.type === "group" ? result.count : undefined,
                  })
                }
                onMouseEnter={() => setHighlightedIndex(index)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors text-left",
                  highlightedIndex === index ? "bg-foreground/10" : "hover:bg-foreground/10"
                )}
              >
                {result.type === "group" ? (
                  <div className="flex size-6 items-center justify-center rounded bg-muted/50">
                    <HugeiconsIcon icon={UserGroupIcon} size={12} className="text-muted-foreground" />
                  </div>
                ) : result.type === "email" ? (
                  <div className="flex size-6 items-center justify-center rounded-full bg-muted/50">
                    <HugeiconsIcon icon={Mail01Icon} size={12} className="text-muted-foreground" />
                  </div>
                ) : (
                  <div className="flex size-6 items-center justify-center rounded-full bg-muted/50">
                    <HugeiconsIcon icon={UserIcon} size={12} className="text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  {result.type === "email" ? (
                    <>
                      <p className="text-xs truncate">Add &quot;{result.email}&quot;</p>
                      <p className="text-[11px] text-muted-foreground">Add as new participant</p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs truncate">{result.name}</p>
                      {result.type === "group" && result.count !== undefined && (
                        <p className="text-[11px] text-muted-foreground">{result.count} people</p>
                      )}
                      {result.type === "participant" && result.email && (
                        <p className="text-[11px] text-muted-foreground truncate">{result.email}</p>
                      )}
                    </>
                  )}
                </div>
                <HugeiconsIcon icon={Add01Icon} size={12} className="text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Selected Targets */}
      {selectedTargets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selectedTargets.map((target) => (
            <div
              key={`${target.type}-${target.id}`}
              className="flex items-center gap-1.5 pl-2 pr-1 py-0.5 bg-foreground/10 rounded text-xs"
            >
              {target.type === "group" && target.color && (
                <div className="size-2 rounded-full" style={{ backgroundColor: target.color }} />
              )}
              <span>{target.name}</span>
              <button
                type="button"
                onClick={() => onRemoveTarget(target.id, target.type)}
                className="size-4 flex items-center justify-center rounded hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  size={10}
                  strokeWidth={2}
                  className="text-muted-foreground"
                />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Help text / Error */}
      {showErrors && selectedTargets.length === 0 ? (
        <p className="text-[11px] text-destructive mt-1.5">
          Please select at least one group, participant, or email
        </p>
      ) : selectedTargets.length > 0 ? (
        <p className="text-[11px] text-muted-foreground mt-1.5">
          {selectedTargets.length} selected
          {totalUniqueParticipants !== undefined && hasDuplicates && (
            <span> · {totalUniqueParticipants} unique participants</span>
          )}
        </p>
      ) : null}
    </div>
  );
}
