"use client";

import { useMemo, useRef, useEffect } from "react";
import gsap from "gsap";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import { Separator } from "@/components/ui/separator";
import type { Study } from "@/lib/api";

// Generate response data for the chart based on study data
function generateResponseData(study: Study) {
  const createdDate = new Date(study.created_at);
  const today = new Date();
  const daysDiff = Math.max(1, Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)));
  const totalResponses = study.total_responses || 0;
  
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
  const chartData = useMemo(() => generateResponseData(study), [study]);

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
          stagger: 0.08,
          ease: "power3.out",
        }
      );
    }
  }, []);

  return (
    <div ref={contentRef} className="h-full overflow-y-auto">
      <div className="p-6 max-w-3xl mx-auto space-y-8 text-[13px]">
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
              <p className="text-xl font-semibold">{study.total_responses || 0}</p>
            </div>
            
            <div>
              <p className="text-muted-foreground mb-1">Target</p>
              <p className="text-xl font-semibold">{study.target_responses || "—"}</p>
            </div>
            
            <div>
              <p className="text-muted-foreground mb-1">Done</p>
              <p className="text-xl font-semibold">
                {study.target_responses 
                  ? `${Math.min(100, Math.round((study.total_responses / study.target_responses) * 100))}%`
                  : "—"}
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
                {study.average_completion_time
                  ? `${Math.round(study.average_completion_time / 60)} min`
                  : "—"}
              </span>
            </div>
            
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Completion</span>
              <span className="font-medium">
                {study.target_responses 
                  ? `${Math.min(100, Math.round((study.total_responses / study.target_responses) * 100))}%`
                  : "—"}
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

        {/* Timeline Section */}
        <section className="animate-item">
          <div className="mb-2 pb-3">
            <h2 className="text-base font-semibold">Timeline</h2>
          </div>
          <Separator className="mb-5" />
          
          <div className="space-y-3">
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">Started</span>
              <span className="font-medium">
                {study.status === "draft" 
                  ? "Not started" 
                  : new Date(study.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </div>
            
            <div className="flex items-center py-1.5">
              <span className="text-muted-foreground w-36 shrink-0">End Date</span>
              <span className="font-medium">
                {study.end_date 
                  ? new Date(study.end_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  : "—"}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
