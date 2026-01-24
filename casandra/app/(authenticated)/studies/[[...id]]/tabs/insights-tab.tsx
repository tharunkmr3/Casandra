"use client";

import { useMemo, useRef, useEffect, useState, useCallback } from "react";
import gsap from "gsap";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type Study, type StudyAnalytics } from "@/lib/api";

// Generate response data for the chart based on analytics data
function generateResponseData(study: Study, totalResponses: number) {
  const createdDate = new Date(study.created_at);
  const today = new Date();
  const daysDiff = Math.max(1, Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)));

  const data = [];
  let cumulative = 0;

  for (let i = 0; i <= Math.min(daysDiff, 30); i++) {
    const date = new Date(createdDate);
    date.setDate(date.getDate() + i);

    if (i < daysDiff && totalResponses > 0) {
      const progress = i / daysDiff;
      cumulative = Math.round(totalResponses * Math.pow(progress, 0.7));
    } else if (i === daysDiff) {
      cumulative = totalResponses;
    }

    data.push({
      date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      responses: cumulative,
    });
  }

  return data;
}

interface InsightsTabProps {
  study: Study;
}

export function InsightsTab({ study }: InsightsTabProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const [analytics, setAnalytics] = useState<StudyAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch actual analytics data
  const fetchAnalytics = useCallback(async () => {
    try {
      const response = await api.getStudyAnalytics(study.id);
      if (response.success && response.data) {
        setAnalytics(response.data);
      }
    } catch {
      // Use study data as fallback
    } finally {
      setIsLoading(false);
    }
  }, [study.id]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Use analytics data if available, otherwise fall back to study data
  const totalResponses = analytics?.total_responses ?? study.total_responses ?? 0;
  const avgCompletionTime = analytics?.average_completion_time ?? study.average_completion_time;

  const chartData = useMemo(() => generateResponseData(study, totalResponses), [study, totalResponses]);

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current && !isLoading) {
      hasAnimated.current = true;
      const items = contentRef.current.querySelectorAll(".animate-item");
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "power3.out",
        }
      );
    }
  }, [isLoading]);

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="p-6 max-w-3xl mx-auto space-y-8 text-[13px]">
          <section>
            <Skeleton className="h-6 w-24 mb-4" />
            <Separator className="mb-5" />
            <div className="grid grid-cols-3 gap-4 mb-5">
              {[1, 2, 3].map((i) => (
                <div key={i}>
                  <Skeleton className="h-4 w-20 mb-2" />
                  <Skeleton className="h-7 w-16" />
                </div>
              ))}
            </div>
            <Skeleton className="h-32 w-full" />
          </section>
        </div>
      </div>
    );
  }

  // Calculate completion percentage using real response count
  const completionPercent = study.target_responses
    ? Math.min(100, Math.round((totalResponses / study.target_responses) * 100))
    : null;

  // Check if study has been published
  const isPublished = !!study.first_published_at;

  return (
    <div ref={contentRef} className="h-full overflow-y-auto">
      <div className="p-6 max-w-3xl mx-auto space-y-8 text-[13px]">
        {/* Not Published Message */}
        {!isPublished && (
          <div className="animate-item flex items-start gap-3 p-4 bg-blue-500/10 border-[0.5px] border-blue-500/20 rounded-lg">
            <HugeiconsIcon icon={InformationCircleIcon} size={18} className="text-blue-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Insights available after publishing</p>
              <p className="text-xs text-blue-600/80 dark:text-blue-400/80 mt-1">
                Publish your study to start collecting participant responses and see insights here.
              </p>
            </div>
          </div>
        )}

        {/* Progress Section */}
        <section className="animate-item">
          <div className="mb-2 pb-3">
            <h2 className="text-base font-semibold">Progress</h2>
          </div>
          <Separator className="mb-5" />

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-4 mb-5">
            <div>
              <p className="text-muted-foreground mb-1">Responses</p>
              <p className="text-xl font-semibold">{totalResponses}</p>
            </div>

            <div>
              <p className="text-muted-foreground mb-1">Target</p>
              <p className="text-xl font-semibold">{study.target_responses || "—"}</p>
            </div>

            <div>
              <p className="text-muted-foreground mb-1">Done</p>
              <p className="text-xl font-semibold">
                {completionPercent !== null ? `${completionPercent}%` : "—"}
              </p>
            </div>
          </div>

          {/* Response Chart */}
          <div>
            <p className="text-muted-foreground mb-3">Response Growth</p>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="insightsResponseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="date" 
                    axisLine={{ stroke: "#2f2f2f", strokeWidth: 1 }}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "#9ca3af" }}
                    interval="preserveStartEnd"
                    ticks={chartData.length > 1 ? [chartData[0].date, chartData[chartData.length - 1].date] : undefined}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "#222222",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    labelStyle={{ color: "#d1d5db" }}
                    itemStyle={{ color: "#93c5fd" }}
                    cursor={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="responses"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#insightsResponseGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Performance Section */}
        <section className="animate-item">
          <div className="mb-2 pb-3">
            <h2 className="text-base font-semibold">Performance</h2>
          </div>
          <Separator className="mb-5" />

          <div className="space-y-3">
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Avg. Time</span>
              <span className="font-medium">
                {avgCompletionTime
                  ? `${Math.round(avgCompletionTime / 60)} min`
                  : "—"}
              </span>
            </div>

            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Completion</span>
              <span className="font-medium">
                {completionPercent !== null ? `${completionPercent}%` : "—"}
              </span>
            </div>
            
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Days Active</span>
              <span className="font-medium">
                {Math.ceil((new Date().getTime() - new Date(study.created_at).getTime()) / (1000 * 60 * 60 * 24))}
              </span>
            </div>
          </div>
        </section>

        {/* Key Dates Section */}
        <section className="animate-item">
          <div className="mb-2 pb-3">
            <h2 className="text-base font-semibold">Key Dates</h2>
          </div>
          <Separator className="mb-5" />

          <div className="space-y-3">
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Last Published</span>
              <span className="font-medium">
                {study.first_published_at
                  ? new Date(study.first_published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  : "Not published"}
              </span>
            </div>

            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Ends</span>
              <span className="font-medium">
                {(() => {
                  const hasEndDate = !!study.end_date;
                  const hasTargetResponses = !!study.target_responses && study.target_responses > 0;

                  if (!hasEndDate && !hasTargetResponses) {
                    return "Manually";
                  }

                  const dateStr = hasEndDate
                    ? new Date(study.end_date!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                    : null;
                  const responsesStr = hasTargetResponses
                    ? `${study.target_responses} responses`
                    : null;

                  if (hasEndDate && hasTargetResponses) {
                    return `${dateStr} or ${responsesStr}`;
                  }

                  return dateStr || responsesStr;
                })()}
              </span>
            </div>

            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Created</span>
              <span className="font-medium">
                {new Date(study.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
