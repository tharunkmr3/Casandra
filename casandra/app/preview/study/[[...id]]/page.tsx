"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Tick02Icon,
  GiftIcon,
  CheckmarkCircle02Icon,
  Add01Icon,
  Delete02Icon,
  LockPasswordIcon,
} from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { api, type Study, type TaskFlowData, type InterviewAvailability } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ParticipantIntroSlide, ParticipantTaskSlide } from "./components";

interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
}

interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface FlowNodeData {
  label: string;
  type: "questionnaire" | "media" | "prototype";
  layout?: "split" | "single";
  mediaType?: "media" | "figma";
  description?: string;
  instructions?: string;
  mediaItems?: MediaItem[];
  prototypeUrl?: string;
  questions?: TaskQuestion[];
}

interface TaskFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}

interface TaskResponse {
  questionId: string;
  value: string | number | string[];
}

type PreviewStep = "intro" | "task" | "availability" | "completed";

export default function StudyPreviewPage() {
  const params = useParams();
  useRouter(); // Keep for future navigation
  const { user, isLoading: authLoading } = useAuth();
  const slugArray = params.id as string[] | undefined;
  const studyId = slugArray?.[0] || "";

  const [study, setStudy] = useState<Study | null>(null);
  const [, setTaskFlow] = useState<TaskFlowData | null>(null);
  const [tasks, setTasks] = useState<TaskFlowNode[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessMessage, setAccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentStep, setCurrentStep] = useState<PreviewStep>("intro");
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [hasConsented, setHasConsented] = useState(false);
  const [responses, setResponses] = useState<Record<string, TaskResponse[]>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [startTime] = useState<number>(Date.now());

  // Interview availability state
  const [interviewInterested, setInterviewInterested] = useState<boolean | null>(null);
  const [interviewAvailability, setInterviewAvailability] = useState<InterviewAvailability[]>([
    { date: "", time: "" }
  ]);

  const slidesRef = useRef<Record<number, HTMLDivElement>>({});

  // Embla Carousel setup
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "center",
    containScroll: false,
    slidesToScroll: 1,
    startIndex: 0,
    watchDrag: false, // Disable drag - navigation via buttons only
  });

  // Fetch study and task flow data
  const fetchData = useCallback(async () => {
    if (!studyId) {
      setIsLoading(false);
      return;
    }

    // Wait for auth to finish loading
    if (authLoading) {
      return;
    }

    try {
      const [studyRes, taskFlowRes] = await Promise.all([
        api.getStudy(studyId),
        api.getTaskFlow(studyId),
      ]);

      if (studyRes.success && studyRes.data) {
        const studyData = studyRes.data;
        setStudy(studyData);

        // Check access control if anonymous participation is not allowed
        if (!studyData.allow_anonymous_participation) {
          if (!user) {
            // User is not logged in
            setAccessDenied(true);
            setAccessMessage("You need to log in to participate in this study.");
            setIsLoading(false);
            return;
          }

          // Study owner (researcher) always has access
          if (studyData.created_by === user.id) {
            // User is the study owner, allow access
          } else {
            // Check if user is an active participant with access to this study
            try {
              const myStudiesRes = await api.getMyStudies();
              if (myStudiesRes.success && myStudiesRes.data) {
                const hasAccess = myStudiesRes.data.some((s) => s.id === studyId);
                if (!hasAccess) {
                  setAccessDenied(true);
                  setAccessMessage("You don't have access to this study. Please contact the researcher if you believe this is an error.");
                  setIsLoading(false);
                  return;
                }
              } else {
                // Failed to verify access
                setAccessDenied(true);
                setAccessMessage("Unable to verify your access to this study. Please try again.");
                setIsLoading(false);
                return;
              }
            } catch {
              setAccessDenied(true);
              setAccessMessage("Unable to verify your access to this study. Please try again.");
              setIsLoading(false);
              return;
            }
          }
        }
      }

      if (taskFlowRes.success && taskFlowRes.data) {
        setTaskFlow(taskFlowRes.data);
        const flowNodes = taskFlowRes.data.nodes
          .filter((n) => n.type === "flowNode")
          .sort((a, b) => a.position.x - b.position.x) as unknown as TaskFlowNode[];
        setTasks(flowNodes);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [studyId, authLoading, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Animate slides on load
  useEffect(() => {
    if (!isLoading) {
      const slideElements = Object.values(slidesRef.current).filter(Boolean);
      if (slideElements.length > 0) {
      gsap.fromTo(
          slideElements,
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
    }
  }, [isLoading, tasks.length]);

  // Navigate via embla
  const scrollTo = useCallback((index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  // Check if can scroll
  const [, setCanScrollPrev] = useState(false);
  const [, setCanScrollNext] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;
    
    const onSelect = () => {
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };
    
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    onSelect();
    
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  // Calculate progress
  const hasAvailabilityStep = study?.ask_for_availability ?? false;
  const totalSteps = tasks.length + 1 + (hasAvailabilityStep ? 1 : 0) + 1; // intro + tasks + availability? + completed
  const currentStepNumber =
    currentStep === "intro"
      ? 1
      : currentStep === "task"
      ? currentTaskIndex + 2
      : currentStep === "availability"
      ? tasks.length + 2
      : totalSteps;
  const progress = (currentStepNumber / totalSteps) * 100;

  // Get current task
  const currentTask = tasks[currentTaskIndex];

  // Validate required questions
  const validateCurrentTask = (): boolean => {
    if (!currentTask) return true;

    const questions = currentTask.data.questions || [];
    const taskResponses = responses[currentTask.id] || [];
    const errors: Record<string, string> = {};

    questions.forEach((q) => {
      if (!q.isOptional) {
        const response = taskResponses.find((r) => r.questionId === q.id);
        if (!response || !response.value || (Array.isArray(response.value) && response.value.length === 0)) {
          errors[q.id] = "Required";
        }
      }
    });

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle response updates
  const updateResponse = (taskId: string, questionId: string, value: string | number | string[]) => {
    setResponses((prev) => {
      const taskResponses = prev[taskId] || [];
      const existingIndex = taskResponses.findIndex((r) => r.questionId === questionId);

      if (existingIndex >= 0) {
        taskResponses[existingIndex] = { questionId, value };
      } else {
        taskResponses.push({ questionId, value });
      }

      return { ...prev, [taskId]: [...taskResponses] };
    });

    if (validationErrors[questionId]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[questionId];
        return newErrors;
      });
    }
  };

  // Get response value for a question
  const getResponseValue = (taskId: string, questionId: string): string | number | string[] | undefined => {
    const taskResponses = responses[taskId] || [];
    const response = taskResponses.find((r) => r.questionId === questionId);
    return response?.value;
  };

  // Navigation handlers
  const handleStart = () => {
    if (!hasConsented) return;
    setCurrentStep("task");
    setCurrentTaskIndex(0);
    scrollTo(1); // Go to first task
  };

  const handleNext = async () => {
    if (currentStep === "task") {
      if (!validateCurrentTask()) return;

      if (currentTaskIndex < tasks.length - 1) {
        setCurrentTaskIndex((prev) => prev + 1);
        scrollTo(currentTaskIndex + 2); // +2 because intro is at 0
      } else {
        // Last task - go to availability if enabled, otherwise submit
        if (study?.ask_for_availability) {
          setCurrentStep("availability");
          scrollTo(tasks.length + 1);
        } else {
          await submitResponses();
        }
      }
    } else if (currentStep === "availability") {
      await submitResponses();
    }
  };

  const handleBack = () => {
    if (currentStep === "task" && currentTaskIndex > 0) {
      setCurrentTaskIndex((prev) => prev - 1);
      scrollTo(currentTaskIndex); // Go to previous task
    } else if (currentStep === "availability") {
      setCurrentStep("task");
      setCurrentTaskIndex(tasks.length - 1);
      scrollTo(tasks.length);
    }
  };

  // Submit responses to the API
  const submitResponses = async () => {
    if (!study) return;

    setIsSubmitting(true);
    try {
      const formattedAnswers: Record<string, Record<string, { value: string | number | string[]; type: string }>> = {};

      Object.entries(responses).forEach(([taskId, taskResponses]) => {
        const task = tasks.find((t) => t.id === taskId);
        if (!task) return;

        formattedAnswers[taskId] = {};
        taskResponses.forEach((response) => {
          const question = task.data.questions?.find((q) => q.id === response.questionId);
          formattedAnswers[taskId][response.questionId] = {
            value: response.value,
            type: question?.type || "text",
          };
        });
      });

      const timeSpent = Math.round((Date.now() - startTime) / 1000);

      const validAvailability = interviewInterested
        ? interviewAvailability.filter(slot => slot.date && slot.time)
        : [];

      const result = await api.submitStudyResponse(study.id, {
        answers: formattedAnswers,
        time_spent: timeSpent,
        status: "completed",
        device_info: {
          userAgent: navigator.userAgent,
          language: navigator.language,
          screenWidth: window.screen.width,
          screenHeight: window.screen.height,
        },
        interview_interested: interviewInterested,
        interview_availability: validAvailability.length > 0 ? validAvailability : undefined,
      });

      if (result.success) {
        setCurrentStep("completed");
        scrollTo(tasks.length + (hasAvailabilityStep ? 2 : 1));
      }
    } catch {
      setCurrentStep("completed");
      scrollTo(tasks.length + (hasAvailabilityStep ? 2 : 1));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format reward text
  const getRewardText = () => {
    if (!study) return "";
    if (study.reward_type === "none") return "No reward";
    if (study.reward_type === "cash") return `$${study.reward_amount?.toFixed(2)} cash`;
    if (study.reward_type === "giftcard") return `$${study.reward_amount?.toFixed(2)} gift card`;
    return "";
  };

  // Determine if we're on the last step before completion
  // "Finish" should only appear once - on the final step before submitting
  const isLastStepBeforeSubmit = 
    (currentStep === "task" && currentTaskIndex === tasks.length - 1 && !hasAvailabilityStep) ||
    (currentStep === "availability");

  if (!studyId) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg font-medium">No study selected</p>
          <p className="text-sm text-muted-foreground">Please select a study to preview.</p>
        </div>
      </div>
    );
  }

  if (isLoading || authLoading) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <HugeiconsIcon icon={Loading03Icon} className="size-10 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading study...</p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="max-w-md text-center space-y-6 p-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <HugeiconsIcon icon={LockPasswordIcon} className="size-8 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold">Access Restricted</h1>
            <p className="text-sm text-muted-foreground">{accessMessage}</p>
          </div>
          <div className="flex flex-col gap-2">
            {!user ? (
              <>
                <Link href="/login">
                  <Button className="w-full cursor-pointer">Log In</Button>
                </Link>
                <p className="text-xs text-muted-foreground">
                  Don&apos;t have an account?{" "}
                  <Link href="/signup" className="text-foreground hover:underline">
                    Sign up
                  </Link>
                </p>
              </>
            ) : (
              <Link href="/my-studies">
                <Button variant="outline" className="w-full cursor-pointer">
                  View My Studies
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!study) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg font-medium">Study not found</p>
          <p className="text-sm text-muted-foreground">This study may have been deleted or is no longer available.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-neutral-700 flex flex-col overflow-hidden">
      {/* Header with progress */}
      <header className="shrink-0 bg-neutral-800 border-b-[0.5px] border-neutral-600 z-10">
        <div className="px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {study.product?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={study.product.logo_url}
                alt={study.product.name}
                className="size-5 rounded object-cover"
              />
            ) : (
              <div className="size-5 rounded bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
                {study.product?.name?.charAt(0) || "S"}
              </div>
            )}
            <span className="text-sm font-medium truncate max-w-[200px] text-white">{study.name}</span>
          </div>
          <div className="text-xs text-neutral-400">
            Step {currentStepNumber} of {totalSteps}
          </div>
        </div>
        <Progress value={progress} className="h-0.5 rounded-none" />
      </header>

      {/* Carousel Content */}
      <div className="flex-1 overflow-hidden" ref={emblaRef}>
        <div className="flex h-full w-full">
          {/* Intro Slide */}
          <div
            ref={(el) => { if (el) slidesRef.current[0] = el; }}
            className="flex-[0_0_100%] min-w-0"
          >
            <ParticipantIntroSlide
              study={study}
              totalTasks={tasks.length}
              hasConsented={hasConsented}
              onConsentChange={setHasConsented}
              onStart={handleStart}
            />
              </div>

          {/* Task Slides */}
          {tasks.map((task, index) => (
            <div
              key={task.id}
              ref={(el) => { if (el) slidesRef.current[index + 1] = el; }}
              className="flex-[0_0_100%] min-w-0"
            >
              <div className="h-full">
                <ParticipantTaskSlide
                  task={task}
                  responses={responses[task.id] || []}
                  validationErrors={currentTaskIndex === index ? validationErrors : {}}
                  onUpdateResponse={(questionId, value) => updateResponse(task.id, questionId, value)}
                  getResponseValue={(questionId) => getResponseValue(task.id, questionId)}
                />
            </div>
          </div>
          ))}

          {/* Availability Slide (if enabled) */}
          {hasAvailabilityStep && (
            <div
              ref={(el) => { if (el) slidesRef.current[tasks.length + 1] = el; }}
              className="flex-[0_0_100%] min-w-0"
            >
              <div className="h-full">
                <div className="h-full flex flex-col bg-background overflow-hidden">
                  <AvailabilitySlideContent
            interviewInterested={interviewInterested}
            setInterviewInterested={setInterviewInterested}
            interviewAvailability={interviewAvailability}
            setInterviewAvailability={setInterviewAvailability}
                  />
              </div>
              </div>
                </div>
              )}

          {/* Completed Slide */}
          <div
            ref={(el) => { if (el) slidesRef.current[tasks.length + (hasAvailabilityStep ? 2 : 1)] = el; }}
            className="flex-[0_0_100%] min-w-0"
          >
            <div className="h-full">
              <div className="h-full flex flex-col bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <CompletedSlideContent study={study} getRewardText={getRewardText} />
            </div>
          </div>
    </div>
          </div>
        </div>

      {/* Bottom Navigation */}
      {currentStep !== "intro" && currentStep !== "completed" && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-3 py-2 rounded-full bg-neutral-900/80 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg">
          {/* Previous Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBack}
            disabled={currentStep === "task" && currentTaskIndex === 0}
            className={cn(
              "h-8 px-3 rounded-full cursor-pointer",
              (currentStep === "task" && currentTaskIndex === 0)
                ? "text-white/20"
                : "text-white/70 hover:text-white hover:bg-white/10"
            )}
          >
            <ChevronLeft className="size-4 mr-1" />
            Back
          </Button>

          {/* Step indicator */}
          <div className="flex items-center gap-2 px-3">
            {currentStep === "task" && (
              <span className="text-xs text-white/60">
                Task {currentTaskIndex + 1} of {tasks.length}
          </span>
            )}
            {currentStep === "availability" && (
              <span className="text-xs text-white/60">
                Interview availability
              </span>
        )}
      </div>

          {/* Next/Finish Button */}
          <Button
            size="sm"
            onClick={handleNext}
            disabled={isSubmitting || (currentStep === "availability" && interviewInterested === null)}
            className="h-8 px-4 rounded-full cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin mr-1" />
                Submitting...
              </>
            ) : isLastStepBeforeSubmit ? (
              <>
                Submit
                <HugeiconsIcon icon={Tick02Icon} size={14} className="ml-1" />
              </>
            ) : (
              <>
                Next
                <ChevronRight className="size-4 ml-1" />
              </>
            )}
          </Button>
        </div>
      )}

      {/* Dot Navigation */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-2 rounded-full bg-neutral-900/60 backdrop-blur-sm border-[0.5px] border-white/10" style={{ display: currentStep === "intro" || currentStep === "completed" ? "none" : "none" }}>
        {/* Hide dots for simpler UX */}
        </div>
      </div>
    );
  }

// Availability slide content component
interface AvailabilitySlideContentProps {
  interviewInterested: boolean | null;
  setInterviewInterested: (value: boolean | null) => void;
  interviewAvailability: InterviewAvailability[];
  setInterviewAvailability: (value: InterviewAvailability[]) => void;
}

function AvailabilitySlideContent({
  interviewInterested,
  setInterviewInterested,
  interviewAvailability,
  setInterviewAvailability,
}: AvailabilitySlideContentProps) {
  const timeOptions = generateTimeOptions();

  const addAvailabilitySlot = () => {
    setInterviewAvailability([...interviewAvailability, { date: "", time: "" }]);
  };

  const removeAvailabilitySlot = (index: number) => {
    if (interviewAvailability.length > 1) {
      setInterviewAvailability(interviewAvailability.filter((_, i) => i !== index));
    }
  };

  const updateAvailabilitySlot = (index: number, field: "date" | "time", value: string) => {
    const updated = [...interviewAvailability];
    updated[index] = { ...updated[index], [field]: value };
    setInterviewAvailability(updated);
  };

  return (
    <div className="flex-1 flex flex-row min-h-0">
      {/* Left Panel - Empty for now, image to be added later */}
      <div 
        className="w-[60%] bg-neutral-200 dark:bg-neutral-700"
        style={{
          backgroundImage: 'url(/bg_empty_state.svg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      {/* Right Panel - Content */}
      <div className="w-[40%] bg-neutral-100 dark:bg-neutral-800 border-l border-border overflow-y-auto flex items-center justify-center">
        <div className="w-full max-w-md p-8 lg:p-12 space-y-6 text-left">
          {/* Header - Left aligned */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground/70">One last thing!</p>
            <h1 className="text-2xl font-semibold text-foreground">
              Will you be interested in participating in an interview if needed?
            </h1>
          </div>

          {/* Yes/No Selection - Left aligned */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setInterviewInterested(true)}
              className={cn(
                "px-6 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer",
                interviewInterested === true
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/10 text-primary hover:bg-primary/20"
              )}
            >
              Yes, I&apos;m interested
            </button>
            <button
              type="button"
              onClick={() => setInterviewInterested(false)}
              className={cn(
                "px-6 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer",
                interviewInterested === false
                  ? "bg-neutral-300 dark:bg-neutral-600 text-foreground"
                  : "bg-neutral-200 dark:bg-neutral-700 text-muted-foreground hover:bg-neutral-300 dark:hover:bg-neutral-600 hover:text-foreground"
              )}
            >
              No, thanks
            </button>
          </div>

          {/* Availability Slots */}
          {interviewInterested === true && (
            <div className="space-y-4 pt-4 border-t-[0.5px] border-border">
              <p className="text-sm font-medium text-foreground/70">
                Please provide your available time slots for an interview
              </p>

              <div className="space-y-3">
                {interviewAvailability.map((slot, index) => (
                  <div key={index} className="flex items-center gap-2 placeholder:text-neutral-400">
                    <DatePicker
                      value={slot.date ? new Date(slot.date) : undefined}
                      onChange={(date) => updateAvailabilitySlot(index, "date", date ? date.toISOString().split("T")[0] : "")}
                      placeholder="Select date"
                      minDate={new Date()}
                      className="flex-1"
                    />
                    <Select
                      value={slot.time}
                      onValueChange={(value) => updateAvailabilitySlot(index, "time", value)}
                    >
                      <SelectTrigger className="w-[130px]">
                        <SelectValue placeholder="Select time">
                          {slot.time ? formatTimeDisplay(slot.time) : "Select time"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px]">
                        {timeOptions.map((time) => (
                          <SelectItem key={time} value={time}>
                            {formatTimeDisplay(time)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {interviewAvailability.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeAvailabilitySlot(index)}
                        className="shrink-0 size-9 h-4 cursor-pointer text-neutral-400 hover:text-destructive"
                      >
                        <HugeiconsIcon icon={Delete02Icon} size={16} />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={addAvailabilitySlot}
                className="w-full cursor-pointer h-8 hover:bg-neutral-200 dark:hover:bg-neutral-700"
              >
                <HugeiconsIcon icon={Add01Icon} size={14} />
                Add another availability
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Completed slide content component
interface CompletedSlideContentProps {
  study: Study;
  getRewardText: () => string;
}

function CompletedSlideContent({ study, getRewardText }: CompletedSlideContentProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-6 max-w-md">
        <div className="inline-flex items-center justify-center size-16 rounded-full bg-green-500/10">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={32} className="text-green-500" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">Thank you!</h1>
          <p className="text-muted-foreground">
            Your responses have been submitted successfully.
          </p>
        </div>

        {/* Reward Card */}
        {study.reward_type !== "none" && (
          <div className="p-4 bg-green-500/5 border-[0.5px] border-green-500/20 rounded-lg">
            <div className="flex items-center gap-3 justify-center">
              <div className="size-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={GiftIcon} size={20} className="text-green-500" />
              </div>
              <div className="text-left">
                <p className="text-xs text-muted-foreground">Your reward</p>
                <p className="font-semibold text-green-600 dark:text-green-400">
                  {getRewardText()}
                </p>
              </div>
            </div>
            <Button className="w-full mt-4 cursor-pointer" variant="outline">
              View in Rewards
              <ChevronRight className="size-4" />
        </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          You can safely close this window
        </p>
      </div>
    </div>
  );
}

// Utility functions
function generateTimeOptions(): string[] {
  const times: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const h = hour.toString().padStart(2, "0");
      const m = minute.toString().padStart(2, "0");
      times.push(`${h}:${m}`);
    }
  }
  return times;
}

function formatTimeDisplay(time: string): string {
  if (!time) return "";
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}
