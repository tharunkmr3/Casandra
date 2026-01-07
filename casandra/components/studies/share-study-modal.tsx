"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  PlayIcon,
  Copy01Icon,
  Tick02Icon,
  Cancel01Icon,
  Add01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, type Study, type TesterGroup, type Vendor, type Participant } from "@/lib/api";
import { cn } from "@/lib/utils";

// Note: date-fns is used by the DatePicker component

type RewardType = "cash" | "coupon" | "none";
type EndCondition = "end_date" | "min_responses" | "either" | "both";

interface ShareStudyModalProps {
  study: Study;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

interface SelectedTarget {
  id: string;
  type: "group" | "participant";
  name: string;
  email?: string;
  color?: string;
}

interface ShareFormData {
  target_responses: number | null;
  end_date: Date | undefined;
  end_condition: EndCondition;
  reward_type: RewardType;
  reward_amount: number | null;
  reward_vendor_id: string;
  selected_targets: SelectedTarget[];
  ask_for_availability: boolean;
}

export function ShareStudyModal({ study, open, onOpenChange, onUpdate }: ShareStudyModalProps) {
  const [groups, setGroups] = useState<TesterGroup[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<ShareFormData>({
    target_responses: study.target_responses,
    end_date: study.end_date ? new Date(study.end_date) : undefined,
    end_condition: "either",
    reward_type: study.reward_type || "none",
    reward_amount: study.reward_amount,
    reward_vendor_id: study.reward_vendor_id || "",
    selected_targets: [],
    ask_for_availability: study.ask_for_availability ?? true,
  });

  const studyLink = typeof window !== "undefined" 
    ? `${window.location.origin}/preview/study/${study.id}` 
    : "";

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [groupsRes, vendorsRes, participantsRes] = await Promise.all([
        api.getTesterGroups(),
        api.getActiveVendors(),
        api.getParticipants({ limit: 100, status: "active" }),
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
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchData();
      setFormData({
        target_responses: study.target_responses,
        end_date: study.end_date ? new Date(study.end_date) : undefined,
        end_condition: "either",
        reward_type: study.reward_type || "none",
        reward_amount: study.reward_amount,
        reward_vendor_id: study.reward_vendor_id || "",
        selected_targets: [],
        ask_for_availability: study.ask_for_availability ?? true,
      });
      setSearchQuery("");
      setShowSearchResults(false);
    }
  }, [open, fetchData, study]);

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

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_type: formData.reward_type,
        reward_amount: formData.reward_amount || undefined,
        reward_vendor_id: formData.reward_vendor_id || undefined,
        ask_for_availability: formData.ask_for_availability,
      });
      onUpdate();
    } catch {
      // Handle error
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartStudy = async () => {
    setIsStarting(true);
    try {
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_type: formData.reward_type,
        reward_amount: formData.reward_amount || undefined,
        reward_vendor_id: formData.reward_vendor_id || undefined,
        ask_for_availability: formData.ask_for_availability,
        status: "active",
      });

      // Get target participants from selected targets
      const targetEmails: string[] = [];
      
      for (const target of formData.selected_targets) {
        if (target.type === "participant") {
          const participant = participants.find(p => p.id === target.id);
          if (participant?.email) {
            targetEmails.push(participant.email);
          }
        } else if (target.type === "group") {
          const groupParticipants = participants.filter(p => p.group_id === target.id);
          groupParticipants.forEach(p => {
            if (p.email && !targetEmails.includes(p.email)) {
              targetEmails.push(p.email);
            }
          });
        }
      }

      // If no targets selected, invite all participants
      if (targetEmails.length === 0) {
        participants.forEach(p => {
          if (p.email) targetEmails.push(p.email);
        });
      }

      // Send invitation emails
      for (const email of targetEmails) {
        await api.sendEmail(email, {
          subject: `You're invited to participate in: ${study.name}`,
          message: `You've been invited to participate in a study. Click here to start: ${studyLink}`,
        });
      }

      onUpdate();
      onOpenChange(false);
    } catch {
      // Handle error
    } finally {
      setIsStarting(false);
    }
  };

  const addTarget = (target: SelectedTarget) => {
    if (!formData.selected_targets.find(t => t.id === target.id && t.type === target.type)) {
      updateFormData("selected_targets", [...formData.selected_targets, target]);
    }
    setSearchQuery("");
    setShowSearchResults(false);
  };

  const removeTarget = (targetId: string, targetType: "group" | "participant") => {
    updateFormData(
      "selected_targets",
      formData.selected_targets.filter(t => !(t.id === targetId && t.type === targetType))
    );
  };

  // Filter search results
  const searchResults = searchQuery.trim() ? [
    ...groups
      .filter(g => 
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !formData.selected_targets.find(t => t.id === g.id && t.type === "group")
      )
      .map(g => ({
        id: g.id,
        type: "group" as const,
        name: g.name,
        color: g.color || "#3B82F6",
        count: g.tester_count,
      })),
    ...participants
      .filter(p => 
        (p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.full_name?.toLowerCase().includes(searchQuery.toLowerCase())) &&
        !formData.selected_targets.find(t => t.id === p.id && t.type === "participant")
      )
      .map(p => ({
        id: p.id,
        type: "participant" as const,
        name: p.full_name || p.email,
        email: p.full_name ? p.email : undefined,
      })),
  ] : [];

  const canStart = (() => {
    if (formData.reward_type === "none") return true;
    if (!formData.reward_amount || formData.reward_amount <= 0) return false;
    if (formData.reward_type === "coupon" && !formData.reward_vendor_id) return false;
    return true;
  })();

  const inputClassName = "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[140px] text-foreground";
  const selectTriggerClassName = "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[140px]";
  const labelClassName = "text-sm text-muted-foreground";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[500px]! max-h-[85vh] overflow-hidden flex flex-col p-0 gap-0!" showCloseButton={false}>
        {/* Header with Copy Link */}
        <DialogHeader className="px-4 py-3 border-b-[0.5px] border-border flex flex-row items-center justify-between space-y-0">
          <DialogTitle className="text-sm font-medium">Share &ldquo;{study.name}&rdquo;</DialogTitle>
          <div className="flex items-center gap-2">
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
            <Button 
              variant="ghost" 
              size="icon"
              className="size-7 cursor-pointer"
              onClick={() => onOpenChange(false)}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} strokeWidth={2} />
            </Button>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <HugeiconsIcon icon={Loading03Icon} className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-auto px-4">
              {/* Study Settings Section */}
              <div className=" py-4 space-y-3">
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
                    className="w-[140px]"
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

                {/* Ask for Availability */}
                <div className="flex items-center justify-between">
                  <span className={labelClassName}>Ask for interview availability</span>
                  <Checkbox
                    checked={formData.ask_for_availability}
                    onCheckedChange={(checked) => updateFormData("ask_for_availability", !!checked)}
                    className="cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-border my-4 h-[0.5px]" />

              {/* Participant Rewards Section */}
              <div className="py-4 space-y-3">
                <h3 className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">Participant Rewards</h3>
                
                {/* Reward Type */}
                <div className="flex items-center justify-between">
                  <span className={labelClassName}>Reward</span>
                  <div className="flex items-center border-[0.5px] border-border rounded-md overflow-hidden bg-muted/40 dark:bg-white/5">
                    {[
                      { value: "none", label: "None" },
                      { value: "cash", label: "Cash" },
                      { value: "coupon", label: "Coupon" },
                    ].map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateFormData("reward_type", option.value as RewardType)}
                        className={cn(
                          "px-3 py-1.5 text-xs cursor-pointer transition-colors",
                          formData.reward_type === option.value
                            ? "bg-foreground/10 text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-foreground/5"
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reward Amount */}
                {formData.reward_type !== "none" && (
                  <div className="flex items-center justify-between">
                    <span className={labelClassName}>Amount per participant</span>
                    <div className="relative w-[140px]">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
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
                        className={cn(inputClassName, "pl-6 w-full")}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                )}

                {/* Vendor */}
                {formData.reward_type === "coupon" && (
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
              </div>

              <div className="bg-border my-4 h-[0.5px]" />

              {/* Target Audience Section */}
              <div className="py-4 space-y-3">
                <h3 className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">Target Audience</h3>
                
                {/* Search Input */}
                <div ref={searchRef} className="relative">
                  <Input
                    placeholder="Search groups or participants to invite..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSearchResults(true);
                    }}
                    onFocus={() => setShowSearchResults(true)}
                    className="h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full"
                  />
                  
                  {/* Search Results Dropdown */}
                  {showSearchResults && searchResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-popover border-[0.5px] border-border rounded-lg shadow-lg z-50 max-h-48 overflow-auto">
                      {searchResults.map((result) => (
                        <button
                          key={`${result.type}-${result.id}`}
                          type="button"
                          onClick={() => addTarget({
                            id: result.id,
                            type: result.type,
                            name: result.name,
                            email: result.type === "participant" ? result.email : undefined,
                            color: result.type === "group" ? result.color : undefined,
                          })}
                          className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer transition-colors text-left"
                        >
                          {result.type === "group" ? (
                            <div className="flex size-7 items-center justify-center rounded bg-muted/50">
                              <HugeiconsIcon icon={UserGroupIcon} size={14} className="text-muted-foreground" />
                            </div>
                          ) : (
                            <div className="flex size-7 items-center justify-center rounded-full bg-muted/50">
                              <HugeiconsIcon icon={UserIcon} size={14} className="text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{result.name}</p>
                            {result.type === "group" && result.count !== undefined && (
                              <p className="text-xs text-muted-foreground">{result.count} people</p>
                            )}
                            {result.type === "participant" && result.email && (
                              <p className="text-xs text-muted-foreground truncate">{result.email}</p>
                            )}
                          </div>
                          <HugeiconsIcon icon={Add01Icon} size={14} className="text-muted-foreground shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selected Targets */}
                {formData.selected_targets.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.selected_targets.map((target) => (
                      <div
                        key={`${target.type}-${target.id}`}
                        className="flex items-center gap-2 pl-2 pr-1 py-1 bg-muted/30 rounded-md text-xs"
                      >
                        {target.type === "group" && target.color && (
                          <div 
                            className="size-2 rounded-full" 
                            style={{ backgroundColor: target.color }}
                          />
                        )}
                        <span>{target.name}</span>
                        <button
                          type="button"
                          onClick={() => removeTarget(target.id, target.type)}
                          className="size-5 flex items-center justify-center rounded hover:bg-muted/50 cursor-pointer transition-colors"
                        >
                          <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} className="text-muted-foreground" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Help text */}
                <p className="text-xs text-muted-foreground">
                  {formData.selected_targets.length === 0
                    ? "No audience selected — all participants will be invited"
                    : `${formData.selected_targets.length} ${formData.selected_targets.length === 1 ? "target" : "targets"} selected`}
                </p>
              </div>
            </div>

            <DialogFooter className="border-t-[0.5px] border-border px-4 py-3">
              <Button
                variant="outline"
                onClick={handleSave}
                disabled={isSaving}
                className="cursor-pointer"
              >
                {isSaving && (
                  <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                )}
                Save Settings
              </Button>
              <Button
                onClick={handleStartStudy}
                disabled={!canStart || isStarting}
                className="cursor-pointer"
              >
                {isStarting ? (
                  <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                ) : (
                  <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} />
                )}
                Start Study
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
