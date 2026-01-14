"use client";

import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Award01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  GiftCardIcon,
  MoneyBag02Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface Reward {
  id: string;
  study_id: string;
  study_name: string;
  reward_type: "cash" | "giftcard" | "other";
  reward_amount: number;
  status: "pending" | "processing" | "paid" | "claimed";
  earned_at: string;
  paid_at?: string;
}

export default function RewardsPage() {
  const [rewards] = useState<Reward[]>([]);
  // TODO: Set isLoading to true and fetch from API when endpoint is created
  const [isLoading] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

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
  }, [isLoading, rewards.length]);

  const pendingRewards = rewards.filter(
    (r) => r.status === "pending" || r.status === "processing"
  );
  const paidRewards = rewards.filter(
    (r) => r.status === "paid" || r.status === "claimed"
  );

  const totalEarned = rewards
    .filter((r) => r.status === "paid" || r.status === "claimed")
    .reduce((sum, r) => sum + r.reward_amount, 0);

  const pendingAmount = rewards
    .filter((r) => r.status === "pending" || r.status === "processing")
    .reduce((sum, r) => sum + r.reward_amount, 0);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
      case "claimed":
        return CheckmarkCircle02Icon;
      case "processing":
        return Clock01Icon;
      default:
        return Clock01Icon;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
      case "claimed":
        return "text-green-500";
      case "processing":
        return "text-yellow-500";
      default:
        return "text-muted-foreground";
    }
  };

  const getRewardIcon = (type: string) => {
    switch (type) {
      case "cash":
        return MoneyBag02Icon;
      case "giftcard":
        return GiftCardIcon;
      default:
        return Award01Icon;
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Rewards" />
        <MainPanel>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 rounded-lg" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Rewards" />
      <MainPanel>
        <div ref={contentRef} className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4 animate-item">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <HugeiconsIcon
                    icon={MoneyBag02Icon}
                    size={20}
                    className="text-green-500"
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Earned</p>
                  <p className="text-xl font-semibold">${totalEarned.toFixed(2)}</p>
                </div>
              </div>
            </Card>

            <Card className="p-4 animate-item">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-yellow-500/10">
                  <HugeiconsIcon
                    icon={Clock01Icon}
                    size={20}
                    className="text-yellow-500"
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pending</p>
                  <p className="text-xl font-semibold">${pendingAmount.toFixed(2)}</p>
                </div>
              </div>
            </Card>

            <Card className="p-4 animate-item">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <HugeiconsIcon
                    icon={Award01Icon}
                    size={20}
                    className="text-blue-500"
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Completed Studies</p>
                  <p className="text-xl font-semibold">{paidRewards.length}</p>
                </div>
              </div>
            </Card>
          </div>

          {rewards.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center animate-item">
              <div className="p-4 rounded-full bg-muted mb-4">
                <HugeiconsIcon
                  icon={Award01Icon}
                  size={32}
                  className="text-muted-foreground"
                />
              </div>
              <h3 className="text-lg font-medium mb-2">No rewards yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Complete studies to earn rewards. Your earnings will appear here once you finish participating in studies.
              </p>
            </div>
          ) : (
            <>
              {/* Pending Rewards */}
              {pendingRewards.length > 0 && (
                <section className="space-y-3 animate-item">
                  <h2 className="text-sm font-medium text-muted-foreground">
                    Pending ({pendingRewards.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pendingRewards.map((reward) => (
                      <Card
                        key={reward.id}
                        className="p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <HugeiconsIcon
                              icon={getRewardIcon(reward.reward_type)}
                              size={18}
                            />
                          </div>
                          <div
                            className={cn(
                              "flex items-center gap-1 text-xs",
                              getStatusColor(reward.status)
                            )}
                          >
                            <HugeiconsIcon
                              icon={getStatusIcon(reward.status)}
                              size={14}
                            />
                            <span className="capitalize">{reward.status}</span>
                          </div>
                        </div>
                        <p className="text-sm font-medium mb-1 truncate">
                          {reward.study_name}
                        </p>
                        <p className="text-lg font-semibold">
                          ${reward.reward_amount.toFixed(2)}
                        </p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}

              {/* Paid Rewards */}
              {paidRewards.length > 0 && (
                <section className="space-y-3 animate-item">
                  <h2 className="text-sm font-medium text-muted-foreground">
                    Paid ({paidRewards.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {paidRewards.map((reward) => (
                      <Card
                        key={reward.id}
                        className="p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <HugeiconsIcon
                              icon={getRewardIcon(reward.reward_type)}
                              size={18}
                            />
                          </div>
                          <div
                            className={cn(
                              "flex items-center gap-1 text-xs",
                              getStatusColor(reward.status)
                            )}
                          >
                            <HugeiconsIcon
                              icon={getStatusIcon(reward.status)}
                              size={14}
                            />
                            <span className="capitalize">{reward.status}</span>
                          </div>
                        </div>
                        <p className="text-sm font-medium mb-1 truncate">
                          {reward.study_name}
                        </p>
                        <p className="text-lg font-semibold">
                          ${reward.reward_amount.toFixed(2)}
                        </p>
                        {reward.paid_at && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Paid {new Date(reward.paid_at).toLocaleDateString()}
                          </p>
                        )}
                      </Card>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </MainPanel>
    </div>
  );
}
