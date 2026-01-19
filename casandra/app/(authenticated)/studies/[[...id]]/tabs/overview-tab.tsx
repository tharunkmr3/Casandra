"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  Tick02Icon,
  Cancel01Icon,
  Add01Icon,
  UserGroupIcon,
  UserIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, type Study, type ParticipantGroup, type Vendor, type Participant, type TargetAudienceMember } from "@/lib/api";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type RewardType = "cash" | "giftcard" | "none";
type EndCondition = "end_date" | "min_responses" | "either" | "both";

interface OverviewTabProps {
  study: Study;
  onUpdate: () => void;
  autoStart?: boolean;
  onStartComplete?: (success: boolean) => void;
}

interface ShareFormData {
  target_responses: number | null;
  end_date: Date | undefined;
  end_condition: EndCondition;
  reward_type: RewardType;
  reward_amount: number | null;
  reward_vendor_id: string;
  selected_targets: TargetAudienceMember[];
  ask_for_availability: boolean;
  allow_anonymous_participation: boolean;
}

export function OverviewTab({ study, onUpdate, autoStart, onStartComplete }: OverviewTabProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  // Share/Start study form state
  const [groups, setGroups] = useState<ParticipantGroup[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const [formData, setFormData] = useState<ShareFormData>({
    target_responses: study.target_responses,
    end_date: study.end_date ? new Date(study.end_date) : undefined,
    end_condition: "either",
    reward_type: study.reward_type || "none",
    reward_amount: study.reward_amount,
    reward_vendor_id: study.reward_vendor_id || "",
    selected_targets: study.target_audience || [],
    ask_for_availability: study.ask_for_availability ?? true,
    allow_anonymous_participation: study.allow_anonymous_participation ?? true,
  });

  const studyLink = typeof window !== "undefined" 
    ? `${window.location.origin}/preview/study/${study.id}` 
    : "";

  const fetchData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [groupsRes, vendorsRes, participantsRes] = await Promise.all([
        api.getParticipantGroupsList(),
        api.getActiveVendors(),
        api.getParticipants({ limit: 100 }),
      ]);

      if (groupsRes.success && groupsRes.data) {
        setGroups(groupsRes.data);
      }
      if (vendorsRes.success && vendorsRes.data) {
        setVendors(vendorsRes.data);
      }
      if (participantsRes.success && participantsRes.data) {
        setParticipants(participantsRes.data.items);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setFormData({
      target_responses: study.target_responses,
      end_date: study.end_date ? new Date(study.end_date) : undefined,
      end_condition: "either",
      reward_type: study.reward_type || "none",
      reward_amount: study.reward_amount,
      reward_vendor_id: study.reward_vendor_id || "",
      selected_targets: study.target_audience || [],
      ask_for_availability: study.ask_for_availability ?? true,
      allow_anonymous_participation: study.allow_anonymous_participation ?? true,
    });
    // Reset initial mount flag when study changes to prevent auto-save on tab switch
    isInitialMount.current = true;
  }, [study]);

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

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current) {
      hasAnimated.current = true;
      const items = contentRef.current.querySelectorAll(".animate-item");
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: "power3.out",
        }
      );
    }
  }, []);

  const updateFormData = <K extends keyof ShareFormData>(field: K, value: ShareFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(studyLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Handle error
    }
  };

  // Validation check
  const hasValidationErrors = useCallback(() => {
    // Target audience is required
    if (formData.selected_targets.length === 0) return true;
    // If reward type is not none, amount is required
    if (formData.reward_type !== "none" && (!formData.reward_amount || formData.reward_amount <= 0)) return true;
    // If giftcard, vendor is required
    if (formData.reward_type === "giftcard" && !formData.reward_vendor_id) return true;
    return false;
  }, [formData.selected_targets.length, formData.reward_type, formData.reward_amount, formData.reward_vendor_id]);

  // Auto-save settings with debounce
  const autoSaveSettings = useCallback(async () => {
    try {
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_type: formData.reward_type,
        reward_amount: formData.reward_amount || undefined,
        reward_vendor_id: formData.reward_vendor_id || undefined,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        target_audience: formData.selected_targets,
      });
    } catch {
      // Handle error silently for auto-save
    }
  }, [study.id, formData.target_responses, formData.end_date, formData.reward_type, formData.reward_amount, formData.reward_vendor_id, formData.ask_for_availability, formData.allow_anonymous_participation, formData.selected_targets]);

  // Debounced auto-save effect - skip initial mount
  useEffect(() => {
    if (isLoadingData) return;
    
    // Skip auto-save on initial mount after data loads
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    
    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveSettings();
      onUpdate(); // Refresh parent data after save
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [autoSaveSettings, isLoadingData, onUpdate]);

  const handleStartStudy = useCallback(async () => {
    // Validate before starting
    if (hasValidationErrors()) {
      setShowErrors(true);
      onStartComplete?.(false);
      return;
    }

    setIsStarting(true);
    try {
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_type: formData.reward_type,
        reward_amount: formData.reward_amount || undefined,
        reward_vendor_id: formData.reward_vendor_id || undefined,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        target_audience: formData.selected_targets,
        status: "active",
      });

      // Get target participants from selected targets
      const targetEmails: string[] = [];

      for (const target of formData.selected_targets) {
        if (target.type === "participant") {
          const participant = participants.find(p => p.id === target.id);
          if (participant?.email && !targetEmails.includes(participant.email)) {
            targetEmails.push(participant.email);
          }
        } else if (target.type === "group") {
          const groupParticipants = participants.filter(p => p.group_id === target.id);
          groupParticipants.forEach(p => {
            if (p.email && !targetEmails.includes(p.email)) {
              targetEmails.push(p.email);
            }
          });
        } else if (target.type === "email" && target.email) {
          if (!targetEmails.includes(target.email)) {
            targetEmails.push(target.email);
          }
        }
      }

      // Send invitation emails
      for (const email of targetEmails) {
        await api.sendEmail(email, {
          subject: `You're invited to participate in: ${study.name}`,
          message: `You've been invited to participate in a study. Click here to start: ${studyLink}`,
        });
      }

      onUpdate();
      onStartComplete?.(true);
    } catch {
      onStartComplete?.(false);
    } finally {
      setIsStarting(false);
    }
  }, [study.id, study.name, formData, participants, studyLink, hasValidationErrors, onUpdate, onStartComplete]);

  // Handle autoStart prop
  useEffect(() => {
    if (autoStart && !isLoadingData && !isStarting) {
      handleStartStudy();
    }
  }, [autoStart, isLoadingData, isStarting, handleStartStudy]);

  // Email validation helper
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  };

  const addTarget = (target: TargetAudienceMember) => {
    if (!formData.selected_targets.find(t => t.id === target.id && t.type === target.type)) {
      updateFormData("selected_targets", [...formData.selected_targets, target]);
    }
    setSearchQuery("");
    setShowSearchResults(false);
    setHighlightedIndex(-1);
  };

  const removeTarget = (targetId: string, targetType: "group" | "participant" | "email") => {
    updateFormData(
      "selected_targets",
      formData.selected_targets.filter(t => !(t.id === targetId && t.type === targetType))
    );
  };

  // Check if search query is a valid email that's not already added
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isEmailQuery = isValidEmail(trimmedQuery);
  const emailAlreadyAdded = formData.selected_targets.some(
    t => (t.type === "email" && t.email?.toLowerCase() === trimmedQuery) ||
         (t.type === "participant" && t.email?.toLowerCase() === trimmedQuery)
  );
  const participantWithEmail = participants.find(p => p.email.toLowerCase() === trimmedQuery);

  // Filter search results - show all when empty, filter when typing
  const searchResults: Array<{
    id: string;
    type: "group" | "participant" | "email";
    name: string;
    email?: string;
    color?: string;
    count?: number;
  }> = [
    ...groups
      .filter(g =>
        (!searchQuery.trim() || g.name.toLowerCase().includes(searchQuery.toLowerCase())) &&
        !formData.selected_targets.find(t => t.id === g.id && t.type === "group")
      )
      .map(g => ({
        id: g.id,
        type: "group" as const,
        name: g.name,
        color: g.color || "#3B82F6",
        count: g.participant_count,
      })),
    ...participants
      .filter(p =>
        (!searchQuery.trim() ||
         p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
         p.full_name?.toLowerCase().includes(searchQuery.toLowerCase())) &&
        !formData.selected_targets.find(t => t.id === p.id && t.type === "participant")
      )
      .map(p => ({
        id: p.id,
        type: "participant" as const,
        name: p.full_name || p.email,
        email: p.full_name ? p.email : undefined,
      })),
    // Add custom email option if valid email and not already added
    ...(isEmailQuery && !emailAlreadyAdded && !participantWithEmail ? [{
      id: `email-${trimmedQuery}`,
      type: "email" as const,
      name: trimmedQuery,
      email: trimmedQuery,
    }] : []),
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

  // Keyboard handler for search input
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSearchResults || searchResults.length === 0) {
      // If Enter is pressed with a valid email but dropdown not shown, add it
      if (e.key === "Enter" && isEmailQuery && !emailAlreadyAdded && !participantWithEmail) {
        e.preventDefault();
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
        setHighlightedIndex((prev) =>
          prev < searchResults.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : searchResults.length - 1
        );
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
          // If nothing highlighted, select the first item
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

  // Calculate total participants from selected targets
  const totalParticipants = formData.selected_targets.reduce((sum, target) => {
    if (target.type === "group") {
      return sum + (target.count || 0);
    }
    return sum + 1; // Individual participant
  }, 0);

  // Calculate estimated cost
  const estimatedCost = formData.reward_type !== "none" && formData.reward_amount
    ? totalParticipants * formData.reward_amount
    : 0;

  const inputClassName = "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[160px] text-foreground [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";
  const selectTriggerClassName = "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[160px]";
  const labelClassName = "text-muted-foreground";

  return (
    <div ref={contentRef} className="p-6 max-w-3xl mx-auto text-[13px]">
      {/* Study Information */}
      <div className="space-y-10">
          {/* Configuration Section - Forms for configuring and starting the study */}
          <section className="animate-item">
            <div className="flex items-center justify-between mb-2 pb-3">
              <h2 className="text-base font-semibold">Configuration</h2>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-blue-500 hover:text-blue-400 hover:bg-blue-500/10 cursor-pointer gap-1.5"
                onClick={handleCopyLink}
              >
                <HugeiconsIcon 
                  icon={linkCopied ? Tick02Icon : Copy01Icon} 
                  size={14} 
                  strokeWidth={2} 
                />
                {linkCopied ? "Copied!" : "Copy link"}
              </Button>
                </div>

              <div className="space-y-6">
                {/* Configuration Settings */}
                <div className="space-y-3">
                  {/* Minimum Responses */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Minimum responses needed</span>
                    <Input
                      type="number"
                      min="1"
                      value={formData.target_responses || ""}
                      onChange={(e) =>
                        updateFormData(
                          "target_responses",
                          e.target.value ? parseInt(e.target.value) : null
                        )
                      }
                      placeholder="e.g., 50"
                      className={inputClassName}
                    />
                  </div>

                  {/* End Date */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Study end date</span>
                    <DatePicker
                      value={formData.end_date}
                      onChange={(date) => updateFormData("end_date", date)}
                      placeholder="Select date"
                      minDate={new Date()}
                      className="w-[160px]"
                    />
                  </div>

                  {/* End Condition */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>End study when it reaches</span>
                    <Select
                      value={formData.end_condition}
                      onValueChange={(value) => updateFormData("end_condition", value as EndCondition)}
                    >
                      <SelectTrigger className={selectTriggerClassName}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="end_date">End Date</SelectItem>
                        <SelectItem value="min_responses">Min Responses</SelectItem>
                        <SelectItem value="either">One of the above</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  

                  {/* Participant Reward - Combined textbox + dropdown */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Participant reward</span>
                    <div className="flex items-stretch">
                      {/* Amount Input - only visible when reward type is not "none" */}
                      {formData.reward_type !== "none" && (
                        <div className="relative flex">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground z-10">
                            $
                          </span>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={formData.reward_amount || ""}
                            onChange={(e) =>
                              updateFormData(
                                "reward_amount",
                                e.target.value ? parseFloat(e.target.value) : null
                              )
                            }
                            className={cn(inputClassName, "w-[60px] pl-6 rounded-r-none border-r-0")}
                            placeholder="0.00"
                          />
                        </div>
                      )}
                      {/* Reward Type Dropdown */}
                      <Select
                        value={formData.reward_type}
                        onValueChange={(value) => updateFormData("reward_type", value as RewardType)}
                      >
                        <SelectTrigger 
                          className={cn(
                            "text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[100px] h-8!",
                            formData.reward_type !== "none" && "rounded-l-none"
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="giftcard">Gift Card</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Vendor - only show when giftcard is selected */}
                  {formData.reward_type === "giftcard" && (
                    <div className="flex items-center justify-between">
                      <span className={labelClassName}>Vendor</span>
                      <Select
                        value={formData.reward_vendor_id}
                        onValueChange={(value) => updateFormData("reward_vendor_id", value)}
                      >
                        <SelectTrigger className={selectTriggerClassName}>
                          <SelectValue placeholder="Select vendor" />
                        </SelectTrigger>
                        <SelectContent>
                          {vendors.map((vendor) => (
                            <SelectItem key={vendor.id} value={vendor.id}>
                              {vendor.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {/* Total Estimated Cost */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Total estimated cost</span>
                    <span className="text-lg text-muted-foreground">
                      {formData.reward_type === "none" 
                        ? "—" 
                        : `$${estimatedCost.toFixed(2)} `
                      }
                    </span>
                  </div>

                  {/* Ask for Availability */}
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Ask for interview availability</span>
                    <Checkbox
                      checked={formData.ask_for_availability}
                      onCheckedChange={(checked) => updateFormData("ask_for_availability", !!checked)}
                      className="cursor-pointer"
                    />
                  </div>

                  {/* Allow Anonymous Participation */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className={labelClassName}>Allow anonymous participation</span>
                      <p className="text-[10px] text-muted-foreground">
                        When enabled, anyone with the link can take this study
                      </p>
                    </div>
                    <Checkbox
                      checked={formData.allow_anonymous_participation}
                      onCheckedChange={(checked) => updateFormData("allow_anonymous_participation", !!checked)}
                      className="cursor-pointer"
                    />
                  </div>
                </div>

                <Separator />
                {/* Target Audience */}
                <div className="space-y-3">
                <div className="flex items-center justify-between mb-2 pb-3">
              <h2 className="text-base font-semibold">Participants</h2>
              </div>
                  {/* Target Audience Row */}
                  <div className="flex items-start justify-between gap-4">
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
                          className={inputClassName + " w-full"}
                        />

                        {/* Search Results Dropdown */}
                        {showSearchResults && searchResults.length > 0 && (
                          <div ref={dropdownRef} className="absolute top-full left-0 right-0 mt-1 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg z-50 max-h-48 overflow-auto">
                            {searchResults.map((result, index) => (
                              <button
                                key={`${result.type}-${result.id}`}
                                type="button"
                                data-dropdown-item
                                onClick={() => addTarget({
                                  id: result.id,
                                  type: result.type,
                                  name: result.name,
                                  email: result.type === "participant" || result.type === "email" ? result.email : undefined,
                                  color: result.type === "group" ? result.color : undefined,
                                  count: result.type === "group" ? result.count : undefined,
                                })}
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
                                      <p className="text-[11px] text-muted-foreground">Invite via email</p>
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
                      {formData.selected_targets.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {formData.selected_targets.map((target) => (
                            <div
                              key={`${target.type}-${target.id}`}
                              className="flex items-center gap-1.5 pl-2 pr-1 py-0.5 bg-foreground/10 rounded text-xs"
                            >
                              {target.type === "group" && target.color && (
                                <div
                                  className="size-2 rounded-full"
                                  style={{ backgroundColor: target.color }}
                                />
                              )}
                              {target.type === "email" && (
                                <HugeiconsIcon icon={Mail01Icon} size={10} className="text-muted-foreground" />
                              )}
                              <span>{target.name}</span>
                              <button
                                type="button"
                                onClick={() => removeTarget(target.id, target.type)}
                                className="size-4 flex items-center justify-center rounded hover:bg-muted/50 cursor-pointer transition-colors"
                              >
                                <HugeiconsIcon icon={Cancel01Icon} size={10} strokeWidth={2} className="text-muted-foreground" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Help text / Error */}
                      {showErrors && formData.selected_targets.length === 0 ? (
                        <p className="text-[11px] text-destructive mt-1.5">
                          Please select at least one group, participant, or email
                        </p>
                      ) : formData.selected_targets.length > 0 ? (
                        <p className="text-[11px] text-muted-foreground mt-1.5">
                          {formData.selected_targets.length} selected
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
          </section>
          </div>
    </div>
  );
}







