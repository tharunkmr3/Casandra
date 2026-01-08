"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ChartLineData03Icon,
  MoreHorizontalIcon,
  Delete02Icon,
  Copy01Icon,
  Edit02Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, type Product, type Study } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProgressiveBlur } from "@/components/motion-primitives/progressive-blur";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";

// Editable title component
function EditableTitle({
  studyId,
  initialName,
  isEditing,
  onSave,
  onCancel,
}: {
  studyId: string;
  initialName: string;
  isEditing: boolean;
  onSave: (studyId: string, newName: string) => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialName);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    setValue(initialName);
  }, [initialName]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setValue(initialName);
      onCancel();
    }
  };

  const handleSave = () => {
    const trimmedValue = value.trim();
    if (trimmedValue && trimmedValue !== initialName) {
      onSave(studyId, trimmedValue);
    } else {
      setValue(initialName);
      onCancel();
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.preventDefault()}
        className="text-sm font-medium bg-transparent border-none outline-none text-white w-full cursor-text underline underline-offset-2 decoration-white/50"
      />
    );
  }

  return (
    <p className="text-sm font-medium text-white truncate">{initialName}</p>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [studies, setStudies] = useState<Study[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<string>("recent");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [editingStudyId, setEditingStudyId] = useState<string | null>(null);
  const [hoveredStudyId, setHoveredStudyId] = useState<string | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [productsRes, studiesRes] = await Promise.all([
        api.getProducts({ limit: 100 }),
        api.getStudies({ limit: 100 }),
        ]);

        if (productsRes.success && productsRes.data) {
          setProducts(productsRes.data.items);
        }

        if (studiesRes.success && studiesRes.data) {
        setStudies(studiesRes.data.items);
        }
      } catch {
        // Handle error
      } finally {
        setIsLoading(false);
      }
    };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!isLoading && !hasAnimated.current) {
      hasAnimated.current = true;
      
      if (contentRef.current) {
        gsap.fromTo(
          contentRef.current.children,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.05,
            ease: "power3.out",
          }
        );
      }
    }
  }, [isLoading]);

  // Filter and sort studies
  const filteredStudies = useMemo(() => {
    let filtered = [...studies];

    if (filterStatus !== "all") {
      filtered = filtered.filter((s) => s.status === filterStatus);
    }

    if (sortBy === "recent") {
      filtered.sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime());
    } else if (sortBy === "name") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "progress") {
      filtered.sort((a, b) => (b.completion_rate || 0) - (a.completion_rate || 0));
    }

    return filtered;
  }, [studies, filterStatus, sortBy]);

  // Get product name by ID
  const getProductName = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    return product?.name || "";
  };

  const handleDeleteStudy = async (studyId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this study?")) {
      await api.deleteStudy(studyId);
      fetchData();
    }
  };

  const handleDuplicateStudy = async (study: Study, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const response = await api.createStudy({
      product_id: study.product_id,
      name: `${study.name} (Copy)`,
      goal: study.goal || undefined,
      instructions: study.instructions || undefined,
      study_type: study.study_type,
    });
    if (response.success) {
      fetchData();
    }
  };

  const handleRenameStudy = async (studyId: string, newName: string) => {
    try {
      await api.updateStudy(studyId, { name: newName });
      // Update local state immediately for better UX
      setStudies((prev) =>
        prev.map((s) => (s.id === studyId ? { ...s, name: newName } : s))
      );
    } catch {
      // Handle error - revert would happen on next fetch
    } finally {
      setEditingStudyId(null);
    }
  };

  const handleStartRename = (studyId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingStudyId(studyId);
  };

  return (
    <>
      <PageHeader title="Home" />
      <MainPanel>
        <div ref={contentRef} className="space-y-4">
          {/* Filters and Sort */}
          <div className="flex items-center justify-between">
            {/* Tab-style status filter */}
            <div className="flex items-center">
              {[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "draft", label: "Draft" },
                { value: "paused", label: "Paused" },
                { value: "completed", label: "Completed" },
              ].map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setFilterStatus(tab.value)}
                  className={cn(
                    "px-3 py-1 text-xs rounded-sm transition-colors cursor-pointer animate-in fade-in-0 zoom-in-95",
                    filterStatus === tab.value
                      ? "bg-foreground/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {tab.label}
                </button>
              ))}
              </div>

            <div className="flex items-center gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="h-8 w-[140px] rounded-sm text-xs">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Last modified</SelectItem>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="progress">Progress</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Studies Grid */}
                {isLoading ? (
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((j) => (
                <Skeleton key={j} className="h-52 rounded-lg" />
                    ))}
                  </div>
          ) : filteredStudies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-30 text-center">
              <h2 className="text-sm mb-2 text-muted-foreground">
                {filterStatus !== "all" ? "No studies match your filters" : "No studies yet"}
              </h2>
              {filterStatus === "all" && (
                <p className="text-sm text-muted-foreground max-w-md">
                  Click &quot;New study&quot; in the sidebar to create your first study.
                </p>
              )}
                  </div>
                ) : (
            <div className="grid grid-cols-4 gap-4">
              {filteredStudies.map((study) => {
                const isEditing = editingStudyId === study.id;
                const isHovered = hoveredStudyId === study.id;
                
                return (
                  <Card 
                    key={study.id} 
                    className="p-0 overflow-hidden group transition-transform duration-300 ease-out hover:scale-[1.02]"
                    onMouseEnter={() => setHoveredStudyId(study.id)}
                    onMouseLeave={() => setHoveredStudyId(null)}
                  >
                    {isEditing ? (
                      // When editing, don't use Link wrapper
                      <div className="block cursor-default relative">
                        <div className="relative h-52 overflow-hidden">
                          <GenerativeCardBg seed={study.background_seed || study.id} isHovered={isHovered} />
                          {/* Status tag - top left, visible on hover */}
                          <div className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                            {study.status === "active" ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-emerald-500/20 backdrop-blur-sm text-xs tabular-nums text-emerald-300">
                                {study.total_responses || 0}
                                {study.target_responses && <span className="text-emerald-300/50">/{study.target_responses}</span>}
                              </span>
                            ) : (
                              <span className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-sm text-xs capitalize backdrop-blur-sm",
                                study.status === "draft" && "bg-white/10 text-white/70",
                                study.status === "paused" && "bg-amber-500/20 text-amber-300",
                                study.status === "completed" && "bg-blue-500/20 text-blue-300",
                                study.status === "archived" && "bg-white/10 text-white/70"
                              )}>
                                {study.status}
                              </span>
                            )}
                          </div>
                          <ProgressiveBlur
                            className="pointer-events-none absolute bottom-0 left-0 h-[60%] w-full"
                            blurIntensity={6}
                          />
                          {/* Card Content - overlaid on gradient */}
                          <div className="absolute bottom-0 left-0 right-0 p-4">
                            <div className="flex-col flex-1 min-w-0">
                              {/* Study name (editable) */}
                              <EditableTitle
                                studyId={study.id}
                                initialName={study.name}
                                isEditing={isEditing}
                                onSave={handleRenameStudy}
                                onCancel={() => setEditingStudyId(null)}
                              />
                              
                              {/* Product name · Edited date */}
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-xs text-white/80 truncate">
                                  {getProductName(study.product_id)}
                                </span>
                                <span className="w-1 h-1 bg-white/50 rounded-full shrink-0"></span>
                                <span className="text-xs text-white/60 whitespace-nowrap">
                                  Edited {new Date(study.updated_at || study.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      // Normal state with Link
                      <Link
                        href={`/studies/${study.id}`}
                        className="block cursor-pointer relative"
                      >
                        <div className="relative h-52 overflow-hidden">
                          <GenerativeCardBg seed={study.background_seed || study.id} isHovered={isHovered} />
                          {/* Status tag - top left, visible on hover */}
                          <div className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                            {study.status === "active" ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-emerald-500/20 backdrop-blur-sm text-xs tabular-nums text-emerald-300">
                                {study.total_responses || 0}
                                {study.target_responses && <span className="text-emerald-300/50">/{study.target_responses}</span>}
                              </span>
                            ) : (
                              <span className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-sm text-xs capitalize backdrop-blur-sm",
                                study.status === "draft" && "bg-white/10 text-white/70",
                                study.status === "paused" && "bg-amber-500/20 text-amber-300",
                                study.status === "completed" && "bg-blue-500/20 text-blue-300",
                                study.status === "archived" && "bg-white/10 text-white/70"
                              )}>
                                {study.status}
                              </span>
                            )}
                          </div>
                          <ProgressiveBlur
                            className="pointer-events-none absolute bottom-0 left-0 h-[60%] w-full"
                            blurIntensity={6}
                          />
                          {/* Card Content - overlaid on gradient */}
                          <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-between gap-1 items-end">
                            <div className="flex-col flex-1 min-w-0">
                              {/* Study name */}
                              <p className="text-sm font-medium text-white truncate">{study.name}</p>
                              
                              {/* Product name · Edited date */}
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-xs text-white/80 truncate">
                                  {getProductName(study.product_id)}
                                </span>
                                <span className="w-1 h-1 bg-white/50 rounded-full shrink-0"></span>
                                <span className="text-xs text-white/60 whitespace-nowrap">
                                  Edited {new Date(study.updated_at || study.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                </span>
                              </div>
                            </div>
                            {/* Menu button - show on hover or when open */}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-lg"
                                  className="size-7 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100 data-[state=open]:bg-white/20 hover:bg-white/20 dark:hover:bg-white/10 text-white cursor-pointer transition-opacity"
                                  onClick={(e) => e.preventDefault()}
                                >
                                  <HugeiconsIcon icon={MoreHorizontalIcon} size={14} strokeWidth={2} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent 
                                align="end" 
                                className="w-40 bg-background dark:bg-muted border-[0.5px] border-border"
                              >
                                <DropdownMenuItem
                                  className="cursor-pointer text-xs hover:bg-foreground/10!"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    router.push(`/studies/${study.id}`);
                                  }}
                                >
                                  <HugeiconsIcon icon={ChartLineData03Icon} size={14} strokeWidth={2} />
                                  Open
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="cursor-pointer text-xs hover:bg-foreground/10!"
                                  onClick={(e) => handleStartRename(study.id, e)}
                                >
                                  <HugeiconsIcon icon={Edit02Icon} size={14} strokeWidth={2} />
                                  Rename
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="cursor-pointer text-xs hover:bg-foreground/10!"
                                  onClick={(e) => handleDuplicateStudy(study, e)}
                                >
                                  <HugeiconsIcon icon={Copy01Icon} size={14} strokeWidth={2} />
                                  Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="cursor-pointer text-xs hover:bg-foreground/10!"
                                  onClick={(e) => handleDeleteStudy(study.id, e)}
                                >
                                  <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </Link>
                    )}
            </Card>
                );
              })}
                    </div>
          )}
        </div>
      </MainPanel>
    </>
  );
}
