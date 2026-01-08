"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  ChartLineData03Icon,
  UserGroupIcon,
  PackageIcon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { api, type SearchResult } from "@/lib/api";
import { cn } from "@/lib/utils";

interface GlobalSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearch({ open, onOpenChange }: GlobalSearchProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const handleSearch = useCallback(async (query: string) => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.search(query, 15);
      if (response.success && response.data) {
        setResults(response.data);
      }
    } catch {
      // Handle error silently
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    
    searchDebounceRef.current = setTimeout(() => {
      handleSearch(searchQuery);
    }, 200);

    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [searchQuery, handleSearch]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setSearchQuery("");
      setResults([]);
    }
  }, [open]);

  // Register global keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  const handleSelect = (result: SearchResult) => {
    onOpenChange(false);
    
    switch (result.type) {
      case "study":
        router.push(`/studies/${result.id}`);
        break;
      case "participant":
        router.push(`/participants?highlight=${result.id}`);
        break;
      case "product":
        // Products are now managed in settings, just close the dialog
        break;
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setResults([]);
  };

  const getIcon = (type: SearchResult["type"]) => {
    switch (type) {
      case "study":
        return ChartLineData03Icon;
      case "participant":
        return UserGroupIcon;
      case "product":
        return PackageIcon;
    }
  };

  const getStatusColor = (status?: string) => {
    if (!status) return "text-muted-foreground";
    switch (status) {
      case "active":
        return "text-emerald-500";
      case "draft":
        return "text-muted-foreground";
      case "paused":
        return "text-amber-500";
      case "completed":
        return "text-blue-500";
      case "pending":
        return "text-amber-500";
      case "inactive":
      case "blocked":
        return "text-red-500";
      default:
        return "text-muted-foreground";
    }
  };

  const studyResults = results.filter((r) => r.type === "study");
  const participantResults = results.filter((r) => r.type === "participant");
  const productResults = results.filter((r) => r.type === "product");

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} className="max-w-lg">
      <Command shouldFilter={false}>
        <div className="relative flex items-center px-3 py-2 border-b-[0.5px] border-border">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={2}
            className="text-muted-foreground shrink-0"
          />
          <input
            type="text"
            placeholder="Search studies, participants, products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground px-2.5 h-8"
            autoFocus
          />
          {searchQuery && (
            <button
              onClick={clearSearch}
              className="flex items-center justify-center size-6 rounded-md bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
            </button>
          )}
        </div>

        <CommandList className="max-h-[360px] overflow-y-auto">
          {isLoading && searchQuery.length >= 2 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Searching...
            </div>
          ) : searchQuery.length < 2 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Type at least 2 characters to search
            </div>
          ) : results.length === 0 ? (
            <CommandEmpty>No results found</CommandEmpty>
          ) : (
            <>
              {studyResults.length > 0 && (
                <CommandGroup heading="Studies">
                  {studyResults.map((result) => (
                    <CommandItem
                      key={`study-${result.id}`}
                      value={`study-${result.id}`}
                      onSelect={() => handleSelect(result)}
                      className="cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div className="w-5 h-5 rounded-md bg-muted flex items-center justify-center shrink-0">
                          <HugeiconsIcon
                            icon={getIcon(result.type)}
                            size={12}
                            strokeWidth={2}
                            className="text-muted-foreground"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{result.name}</p>
                          {typeof result.meta?.productName === 'string' && (
                            <p className="text-xs text-muted-foreground truncate">
                              {result.meta.productName}
                            </p>
                          )}
                        </div>
                        {result.status && (
                          <span className={cn("text-xs capitalize", getStatusColor(result.status))}>
                            {result.status}
                          </span>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {participantResults.length > 0 && (
                <>
                  {studyResults.length > 0 && <CommandSeparator />}
                  <CommandGroup heading="Participants">
                    {participantResults.map((result) => (
                      <CommandItem
                        key={`participant-${result.id}`}
                        value={`participant-${result.id}`}
                        onSelect={() => handleSelect(result)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <div className="w-5 h-5 rounded-md bg-muted flex items-center justify-center shrink-0">
                            <HugeiconsIcon
                              icon={getIcon(result.type)}
                              size={12}
                              strokeWidth={2}
                              className="text-muted-foreground"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{result.name}</p>
                            {result.description && (
                              <p className="text-xs text-muted-foreground truncate">
                                {result.description}
                              </p>
                            )}
                          </div>
                          {result.status && (
                            <span className={cn("text-xs capitalize", getStatusColor(result.status))}>
                              {result.status}
                            </span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}

              {productResults.length > 0 && (
                <>
                  {(studyResults.length > 0 || participantResults.length > 0) && <CommandSeparator />}
                  <CommandGroup heading="Products">
                    {productResults.map((result) => (
                      <CommandItem
                        key={`product-${result.id}`}
                        value={`product-${result.id}`}
                        onSelect={() => handleSelect(result)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <div className="w-5 h-5 rounded-md bg-muted flex items-center justify-center shrink-0">
                            <HugeiconsIcon
                              icon={getIcon(result.type)}
                              size={12}
                              strokeWidth={2}
                              className="text-muted-foreground"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{result.name}</p>
                            {result.description && (
                              <p className="text-xs text-muted-foreground truncate">
                                {result.description}
                              </p>
                            )}
                          </div>
                          {result.status && (
                            <span className={cn("text-xs capitalize", getStatusColor(result.status))}>
                              {result.status}
                            </span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </>
          )}
        </CommandList>

        {/* Footer with keyboard hint */}
        <div className="flex items-center justify-between px-3 py-2 border-t-[0.5px] border-border bg-muted/30">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-muted border-[0.5px] border-border">↵</kbd>
            <span>to select</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-muted border-[0.5px] border-border">esc</kbd>
            <span>to close</span>
          </div>
        </div>
      </Command>
    </CommandDialog>
  );
}

