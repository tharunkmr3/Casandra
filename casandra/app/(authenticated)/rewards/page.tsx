"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Award01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  GiftCardIcon,
  Time02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CreditCardIcon,
  ArrowDown01Icon,
  ArrowUp01Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { api, type BankDetails } from "@/lib/api";
import { formatCurrency, getCurrencySymbol } from "@/lib/currencies";
import { toast } from "sonner";

type RewardStatus = "locked" | "unlocked" | "redeemed" | "processing" | "completed";
type TransactionType = "credit" | "debit";

interface Reward {
  id: string;
  study_id: string;
  study_name: string;
  amount: number;
  currency: string;
  status: RewardStatus;
  completed_at: string;
  approved_at: string | null;
  redeemed_at: string | null;
}

interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  description: string;
  status: RewardStatus;
  date: string;
}

interface RewardBalance {
  total_available: number;
  total_pending: number;
  total_redeemed: number;
  currency: string;
}

type StatusFilterType = "all" | "credits" | "debits";

export default function RewardsPage() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [balance, setBalance] = useState<RewardBalance | null>(null);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>("all");
  const contentRef = useRef<HTMLDivElement>(null);

  // Redemption modal state
  const [redeemModalOpen, setRedeemModalOpen] = useState(false);
  const [redeemStep, setRedeemStep] = useState<"choose" | "bank" | "giftcard" | "confirm">("choose");
  const [redeemMethod, setRedeemMethod] = useState<"bank_transfer" | "gift_card" | null>(null);
  const [isRedeeming, setIsRedeeming] = useState(false);

  // Fetch initial data (balance and bank details)
  const fetchInitialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [rewardsRes, balanceRes, bankRes] = await Promise.all([
        api.getMyRewards({ limit: 50 }),
        api.getRewardBalance(),
        api.getBankDetails(),
      ]);

      if (rewardsRes.success && rewardsRes.data) {
        setRewards(rewardsRes.data.items);
      }
      if (balanceRes.success && balanceRes.data) {
        setBalance(balanceRes.data);
      }
      if (bankRes.success && bankRes.data) {
        setBankDetails(bankRes.data);
      }
    } catch {
      toast.error("Failed to load rewards");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  // Animate content on load
  useEffect(() => {
    if (!isLoading && contentRef.current) {
      gsap.fromTo(
        contentRef.current.querySelectorAll(".animate-item"),
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "power2.out",
        }
      );
    }
  }, [isLoading]);

  const handleRedeemClick = () => {
    setRedeemStep("choose");
    setRedeemMethod(null);
    setRedeemModalOpen(true);
  };

  const handleMethodSelect = (method: "bank_transfer" | "gift_card") => {
    setRedeemMethod(method);
    if (method === "bank_transfer") {
      if (bankDetails) {
        setRedeemStep("confirm");
      } else {
        setRedeemStep("bank");
      }
    } else {
      setRedeemStep("confirm");
    }
  };

  const handleRedeem = async () => {
    if (!redeemMethod || !balance || balance.total_available <= 0) return;

    // Find all unlocked rewards to redeem
    const unlockedRewards = rewards.filter((r) => r.status === "unlocked");
    if (unlockedRewards.length === 0) {
      toast.error("No rewards available to redeem");
      return;
    }

    setIsRedeeming(true);
    try {
      // Redeem all unlocked rewards
      let successCount = 0;
      for (const reward of unlockedRewards) {
        const result = await api.redeemReward(reward.id, {
          method: redeemMethod,
        });
        if (result.success) {
          successCount++;
        }
      }

      if (successCount > 0) {
        toast.success(
          redeemMethod === "bank_transfer"
            ? `Redemption initiated for ${successCount} reward${successCount > 1 ? "s" : ""}. Funds will be transferred to your bank account.`
            : `${successCount} gift card${successCount > 1 ? "s" : ""} created! Check your email for redemption links.`
        );
        setRedeemModalOpen(false);
        fetchInitialData();
      } else {
        toast.error("Failed to redeem rewards");
      }
    } catch {
      toast.error("Failed to redeem rewards");
    } finally {
      setIsRedeeming(false);
    }
  };

  // Convert rewards to transactions (credits/debits)
  const transactions: Transaction[] = rewards.map((reward) => ({
    id: reward.id,
    type: "credit" as TransactionType,
    amount: reward.amount,
    currency: reward.currency,
    description: reward.study_name,
    status: reward.status,
    date: reward.completed_at,
  }));

  // Filter transactions
  const filteredTransactions = transactions.filter((t) => {
    if (statusFilter === "credits") return t.type === "credit";
    if (statusFilter === "debits") return t.type === "debit";
    return true;
  });

  const getStatusConfig = (status: RewardStatus) => {
    switch (status) {
      case "locked":
        return {
          icon: Time02Icon,
          color: "text-amber-500",
          bg: "bg-amber-500/10",
          label: "Pending Approval",
        };
      case "unlocked":
        return {
          icon: CheckmarkCircle02Icon,
          color: "text-blue-500",
          bg: "bg-blue-500/10",
          label: "Available",
        };
      case "redeemed":
      case "processing":
        return {
          icon: Clock01Icon,
          color: "text-purple-500",
          bg: "bg-purple-500/10",
          label: "Processing",
        };
      case "completed":
        return {
          icon: CheckmarkCircle02Icon,
          color: "text-green-500",
          bg: "bg-green-500/10",
          label: "Completed",
        };
      default:
        return {
          icon: Clock01Icon,
          color: "text-muted-foreground",
          bg: "bg-muted",
          label: status,
        };
    }
  };

  const STATUS_FILTERS: { value: StatusFilterType; label: string }[] = [
    { value: "all", label: "All Transactions" },
    { value: "credits", label: "Credits" },
    { value: "debits", label: "Debits" },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Rewards" />
        <MainPanel>
          <div className="max-w-xl mx-auto space-y-6">
            <Skeleton className="h-40 rounded-lg" />
            <Skeleton className="h-10 w-48" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  const currency = balance?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currency);
  const canRedeem = (balance?.total_available || 0) > 0;

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Rewards" />
      <MainPanel>
        <div ref={contentRef} className="max-w-xl mx-auto space-y-6">
          {/* Balance Card */}
          <div className="p-6 rounded-lg border-[0.5px] border-border bg-background animate-item">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Available to Redeem</p>
                <p className="text-4xl font-semibold">
                  {currencySymbol}{(balance?.total_available || 0).toFixed(2)}
                </p>
              </div>
              <Button
                size="lg"
                className="cursor-pointer"
                onClick={handleRedeemClick}
                disabled={!canRedeem}
              >
                Redeem
                <HugeiconsIcon icon={ArrowRight01Icon} size={16} className="ml-1" />
              </Button>
            </div>

            {/* Stats Row */}
            <div className="flex items-center gap-6 mt-6 pt-4 border-t border-border">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded bg-amber-500/10">
                  <HugeiconsIcon icon={Time02Icon} size={14} className="text-amber-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pending</p>
                  <p className="text-sm font-medium">
                    {currencySymbol}{(balance?.total_pending || 0).toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded bg-green-500/10">
                  <HugeiconsIcon icon={Award01Icon} size={14} className="text-green-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Redeemed</p>
                  <p className="text-sm font-medium">
                    {currencySymbol}{(balance?.total_redeemed || 0).toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1 animate-item">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={cn(
                  "px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer",
                  statusFilter === filter.value
                    ? "bg-foreground/10 text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {/* Transactions List */}
          <div className="animate-item">
            {filteredTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="p-3 rounded-full bg-muted mb-3">
                  <HugeiconsIcon icon={Award01Icon} size={24} className="text-muted-foreground" />
                </div>
                <h3 className="text-sm font-medium mb-1">No transactions found</h3>
                <p className="text-xs text-muted-foreground max-w-xs">
                  {statusFilter === "debits"
                    ? "You haven't made any redemptions yet."
                    : statusFilter === "credits"
                    ? "Complete studies to earn rewards."
                    : "Complete studies to earn rewards. Your earnings will appear here."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredTransactions.map((transaction) => {
                  const statusConfig = getStatusConfig(transaction.status);
                  const isCredit = transaction.type === "credit";

                  return (
                    <div
                      key={transaction.id}
                      className="flex items-center justify-between py-3 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "p-2 rounded-lg",
                          isCredit ? "bg-green-500/10" : "bg-red-500/10"
                        )}>
                          <HugeiconsIcon
                            icon={isCredit ? ArrowDown01Icon : ArrowUp01Icon}
                            size={16}
                            className={isCredit ? "text-green-500" : "text-red-500"}
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{transaction.description}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={cn("flex items-center gap-1 text-xs", statusConfig.color)}>
                              <HugeiconsIcon icon={statusConfig.icon} size={10} />
                              {statusConfig.label}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              · {new Date(transaction.date).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className={cn(
                        "text-sm font-semibold",
                        isCredit ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                      )}>
                        {isCredit ? "+" : "-"}{formatCurrency(transaction.amount, transaction.currency)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </MainPanel>

      {/* Redemption Modal */}
      <Dialog open={redeemModalOpen} onOpenChange={setRedeemModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {redeemStep === "choose" && "Redeem Rewards"}
              {redeemStep === "bank" && "Bank Transfer"}
              {redeemStep === "giftcard" && "Gift Card"}
              {redeemStep === "confirm" && "Confirm Redemption"}
            </DialogTitle>
            <DialogDescription>
              {redeemStep === "choose" &&
                `Choose how you'd like to receive your ${formatCurrency(balance?.total_available || 0, currency)} balance.`}
              {redeemStep === "bank" && "Set up your bank details to receive funds."}
              {redeemStep === "confirm" && "Review and confirm your redemption."}
            </DialogDescription>
          </DialogHeader>

          {redeemStep === "choose" && (
            <div className="space-y-3 py-4">
              <button
                type="button"
                onClick={() => handleMethodSelect("bank_transfer")}
                className="w-full flex items-center gap-4 p-4 rounded-lg border-[0.5px] border-border bg-background hover:bg-muted/50 transition-colors cursor-pointer text-left"
              >
                <div className="p-3 rounded-lg bg-blue-500/10">
                  <HugeiconsIcon icon={CreditCardIcon} size={24} className="text-blue-500" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">Bank Transfer</p>
                  <p className="text-sm text-muted-foreground">Transfer funds to your bank account</p>
                </div>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={() => handleMethodSelect("gift_card")}
                className="w-full flex items-center gap-4 p-4 rounded-lg border-[0.5px] border-border bg-background hover:bg-muted/50 transition-colors cursor-pointer text-left"
              >
                <div className="p-3 rounded-lg bg-purple-500/10">
                  <HugeiconsIcon icon={GiftCardIcon} size={24} className="text-purple-500" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">Gift Card</p>
                  <p className="text-sm text-muted-foreground">Receive a digital gift card via email</p>
                </div>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="text-muted-foreground" />
              </button>
            </div>
          )}

          {redeemStep === "bank" && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-lg bg-amber-500/10 border-[0.5px] border-amber-500/20">
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  You need to set up your bank details first. Go to Settings → Payment to add your bank account.
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 cursor-pointer"
                  onClick={() => setRedeemStep("choose")}
                >
                  Back
                </Button>
                <Button className="flex-1 cursor-pointer" asChild>
                  <a href="/settings">Go to Settings</a>
                </Button>
              </div>
            </div>
          )}

          {redeemStep === "confirm" && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-lg bg-muted/50 space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Amount</span>
                  <span className="font-medium">
                    {formatCurrency(balance?.total_available || 0, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Method</span>
                  <span className="font-medium">
                    {redeemMethod === "bank_transfer" ? "Bank Transfer" : "Gift Card"}
                  </span>
                </div>
                {redeemMethod === "bank_transfer" && bankDetails && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Account</span>
                    <span className="font-medium">{bankDetails.account_number_masked}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 cursor-pointer"
                  onClick={() => setRedeemStep("choose")}
                  disabled={isRedeeming}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={16} className="mr-1" />
                  Cancel
                </Button>
                <Button
                  className="flex-1 cursor-pointer"
                  onClick={handleRedeem}
                  disabled={isRedeeming}
                >
                  {isRedeeming ? (
                    "Processing..."
                  ) : (
                    <>
                      Confirm
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} className="ml-1" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
