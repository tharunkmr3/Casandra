"use client";

import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  SparklesIcon,
  ChartLineData03Icon,
  Target01Icon,
  UserGroupIcon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  BulbIcon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Study } from "@/lib/api";

interface AnalysisTabProps {
  study: Study;
}

interface Pattern {
  id: string;
  title: string;
  description: string;
  confidence: number;
  type: "insight" | "issue" | "recommendation";
  affectedResponses: number;
}

interface Metric {
  label: string;
  value: string;
  change?: number;
  icon: typeof ChartLineData03Icon;
}

// Mock AI analysis data
const mockPatterns: Pattern[] = [
  {
    id: "1",
    title: "Navigation confusion on checkout flow",
    description: "65% of users hesitated at step 3, indicating unclear next actions. Consider adding progress indicators.",
    confidence: 92,
    type: "issue",
    affectedResponses: 28,
  },
  {
    id: "2",
    title: "High satisfaction with new design",
    description: "Users rated the visual design 4.5/5 on average. Color scheme and typography received positive feedback.",
    confidence: 88,
    type: "insight",
    affectedResponses: 35,
  },
  {
    id: "3",
    title: "Add confirmation dialog",
    description: "Based on user feedback, adding a confirmation step before form submission would reduce errors by ~40%.",
    confidence: 78,
    type: "recommendation",
    affectedResponses: 15,
  },
  {
    id: "4",
    title: "Mobile responsiveness issues",
    description: "12 users on mobile devices reported difficulty tapping small buttons. Minimum target size of 44px recommended.",
    confidence: 85,
    type: "issue",
    affectedResponses: 12,
  },
];

const mockMetrics: Metric[] = [
  { label: "Avg. Completion Time", value: "6m 24s", change: -12, icon: ChartLineData03Icon },
  { label: "Success Rate", value: "87%", change: 5, icon: Target01Icon },
  { label: "Drop-off Rate", value: "13%", change: -8, icon: UserGroupIcon },
  { label: "Satisfaction Score", value: "4.2/5", change: 0.3, icon: SparklesIcon },
];

export function AnalysisTab({ study }: AnalysisTabProps) {
  const [patterns, setPatterns] = useState<Pattern[]>(mockPatterns);
  const [metrics, setMetrics] = useState<Metric[]>(mockMetrics);
  const [isGenerating, setIsGenerating] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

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

  const handleRegenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
    }, 2000);
  };

  const getPatternIcon = (type: Pattern["type"]) => {
    switch (type) {
      case "issue":
        return AlertCircleIcon;
      case "insight":
        return BulbIcon;
      case "recommendation":
        return CheckmarkCircle02Icon;
      default:
        return SparklesIcon;
    }
  };

  const getPatternColor = (type: Pattern["type"]) => {
    switch (type) {
      case "issue":
        return "text-red-500 bg-red-500/10 border-red-500/30";
      case "insight":
        return "text-blue-500 bg-blue-500/10 border-blue-500/30";
      case "recommendation":
        return "text-green-500 bg-green-500/10 border-green-500/30";
      default:
        return "text-muted-foreground bg-muted/50 border-border";
    }
  };

  const totalResponses = study.total_responses || 0;

  if (totalResponses === 0) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center space-y-4 max-w-md">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/50 mx-auto">
            <HugeiconsIcon icon={SparklesIcon} size={32} strokeWidth={1.5} className="text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-semibold text-lg">Analysis unavailable</h3>
            <p className="text-sm text-muted-foreground mt-1">
              AI analysis will be available once you have collected at least 5 responses.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={contentRef} className="p-6 space-y-6">
      {/* Header */}
      <div className="animate-item flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <HugeiconsIcon icon={SparklesIcon} size={20} strokeWidth={2} className="text-primary" />
            AI Analysis
          </h2>
          <p className="text-sm text-muted-foreground">
            Insights generated from {totalResponses} responses
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRegenerate}
          disabled={isGenerating}
          className="cursor-pointer"
        >
          {isGenerating ? "Analyzing..." : "Regenerate"}
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="animate-item grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <Card key={index} className="border-[0.5px]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
                  <HugeiconsIcon icon={metric.icon} size={16} strokeWidth={2} className="text-primary" />
                </div>
                {metric.change !== undefined && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs",
                      metric.change > 0
                        ? "text-green-600 border-green-500/30"
                        : metric.change < 0
                        ? "text-red-600 border-red-500/30"
                        : ""
                    )}
                  >
                    {metric.change > 0 ? "+" : ""}
                    {metric.change}
                    {typeof metric.change === "number" && metric.change !== 0 ? "%" : ""}
                  </Badge>
                )}
              </div>
              <p className="text-2xl font-semibold">{metric.value}</p>
              <p className="text-xs text-muted-foreground">{metric.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Patterns & Insights */}
      <div className="animate-item">
        <h3 className="text-sm font-medium mb-3">Patterns & Insights</h3>
        <div className="space-y-3">
          {patterns.map((pattern) => (
            <Card
              key={pattern.id}
              className="border-[0.5px] cursor-pointer hover:bg-muted/30 transition-colors"
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-lg border-[0.5px]",
                      getPatternColor(pattern.type)
                    )}
                  >
                    <HugeiconsIcon icon={getPatternIcon(pattern.type)} size={20} strokeWidth={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-sm">{pattern.title}</p>
                      <Badge variant="secondary" className="text-xs capitalize">
                        {pattern.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{pattern.description}</p>
                    <div className="flex items-center gap-4 mt-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Confidence</span>
                        <Progress value={pattern.confidence} className="w-24 h-1.5" />
                        <span className="text-xs font-medium">{pattern.confidence}%</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {pattern.affectedResponses} responses affected
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground mt-1" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Summary */}
      <Card className="animate-item border-[0.5px] bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <HugeiconsIcon icon={BulbIcon} size={16} strokeWidth={2} className="text-primary" />
            Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Based on the analysis of {totalResponses} responses, users generally had a positive experience with the test content.
            The main areas for improvement are navigation clarity and mobile responsiveness. The new design received
            strong positive feedback, with users particularly appreciating the visual aesthetics. Consider implementing
            the recommended changes to improve the overall user experience by an estimated 15-20%.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

