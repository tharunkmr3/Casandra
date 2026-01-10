"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  ArrowLeft01Icon,
  Tick02Icon,
  GiftIcon,
  InformationCircleIcon,
  StarIcon,
  CheckmarkCircle02Icon,
  PlayIcon,
  CurvyRightDirectionIcon,
  Add01Icon,
  Delete02Icon,
  Calendar01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

type PreviewStep = "instructions" | "task" | "availability" | "completed";

export default function StudyPreviewPage() {
  const params = useParams();
  const slugArray = params.id as string[] | undefined;
  const studyId = slugArray?.[0] || "";

  const [study, setStudy] = useState<Study | null>(null);
  const [, setTaskFlow] = useState<TaskFlowData | null>(null);
  const [tasks, setTasks] = useState<TaskFlowNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentStep, setCurrentStep] = useState<PreviewStep>("instructions");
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

  const contentRef = useRef<HTMLDivElement>(null);

  // Fetch study and task flow data
  const fetchData = useCallback(async () => {
    if (!studyId) {
      setIsLoading(false);
      return;
    }
    try {
      const [studyRes, taskFlowRes] = await Promise.all([
        api.getStudy(studyId),
        api.getTaskFlow(studyId),
      ]);

      if (studyRes.success && studyRes.data) {
        setStudy(studyRes.data);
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
  }, [studyId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Animate content changes
  useEffect(() => {
    if (!isLoading && contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: "power2.out" }
      );
    }
  }, [isLoading, currentStep, currentTaskIndex]);

  // Calculate progress (instructions + tasks + availability (if enabled) + completed)
  const hasAvailabilityStep = study?.ask_for_availability ?? false;
  const totalSteps = tasks.length + 2 + (hasAvailabilityStep ? 1 : 0);
  const currentStepNumber =
    currentStep === "instructions"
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
  };

  const handleNext = async () => {
    if (currentStep === "task") {
      if (!validateCurrentTask()) return;

      if (currentTaskIndex < tasks.length - 1) {
        setCurrentTaskIndex((prev) => prev + 1);
      } else {
        // Go to availability step if enabled, otherwise submit
        if (study?.ask_for_availability) {
          setCurrentStep("availability");
        } else {
          await submitResponses();
        }
      }
    } else if (currentStep === "availability") {
      await submitResponses();
    }
  };

  // Submit responses to the API
  const submitResponses = async () => {
    if (!study) return;

    setIsSubmitting(true);
    try {
      // Convert responses to the API format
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

      // Filter out empty availability slots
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
      }
    } catch {
      // Still show completed even if submission fails (for preview mode)
      setCurrentStep("completed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (currentStep === "task" && currentTaskIndex > 0) {
      setCurrentTaskIndex((prev) => prev - 1);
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

  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <HugeiconsIcon icon={Loading03Icon} className="size-10 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading study...</p>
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
    <div className="h-screen w-screen bg-background flex flex-col overflow-hidden">
      {/* Header with progress */}
      <header className="shrink-0 bg-background border-b-[0.5px] border-border z-10">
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
            <span className="text-sm font-medium truncate max-w-[200px]">{study.name}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Step {currentStepNumber} of {totalSteps}
          </div>
        </div>
        <Progress value={progress} className="h-0.5 rounded-none" />
      </header>

      {/* Main content */}
      <main ref={contentRef} className="flex-1 overflow-hidden">
        {/* Instructions Step */}
        {currentStep === "instructions" && (
          <div className="h-full flex items-center justify-center p-6">
            <div className="w-full max-w-lg space-y-6">
              {/* Study Info */}
              <div className="text-center space-y-2">
                <h1 className="text-2xl font-semibold">{study.name}</h1>
                {study.goal && (
                  <p className="text-muted-foreground">{study.goal}</p>
                )}
              </div>

              {/* Instructions */}
              {study.instructions && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                    Instructions
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {study.instructions}
                    </p>
                  </div>
                </div>
              )}

              {/* Reward Info */}
              {study.reward_type !== "none" && (
                <div className="flex items-center gap-4 p-4 bg-green-500/5 border-[0.5px] border-green-500/20 rounded-lg">
                  <div className="size-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0">
                    <HugeiconsIcon icon={GiftIcon} size={20} className="text-green-500" />
                  </div>
                  <div>
                    <p className="font-medium text-green-600 dark:text-green-400">
                      {getRewardText()}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Reward upon completion
                    </p>
                  </div>
                </div>
              )}

              {/* Study details */}
              <div className="flex justify-center gap-8 text-sm text-center">
                <div>
                  <span className="text-muted-foreground block">Tasks</span>
                  <p className="font-medium">{tasks.length}</p>
                </div>
                <div>
                  <span className="text-muted-foreground block">Est. time</span>
                  <p className="font-medium">{Math.max(tasks.length * 2, 5)} min</p>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t-[0.5px] border-border" />

              {/* Consent Section */}
              <div className="flex items-start gap-3">
                <Checkbox
                  id="consent"
                  checked={hasConsented}
                  onCheckedChange={(checked) => setHasConsented(checked === true)}
                  className="mt-0.5"
                />
                <Label htmlFor="consent" className="text-sm leading-relaxed cursor-pointer text-muted-foreground">
                  I understand that my responses will be collected and used for research purposes.
                  I agree to participate in this study.
                </Label>
              </div>

              {/* Start Button */}
              <Button
                size="lg"
                onClick={handleStart}
                disabled={!hasConsented}
                className="w-full cursor-pointer"
              >
                Start Study
                <ChevronRight className="size-4.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Task Steps */}
        {currentStep === "task" && currentTask && (
          <TaskStepContent
            task={currentTask}
            taskIndex={currentTaskIndex}
            totalTasks={tasks.length}
            responses={responses[currentTask.id] || []}
            validationErrors={validationErrors}
            onUpdateResponse={(questionId, value) => updateResponse(currentTask.id, questionId, value)}
            getResponseValue={(questionId) => getResponseValue(currentTask.id, questionId)}
            onBack={handleBack}
            onNext={handleNext}
            canGoBack={currentTaskIndex > 0}
            isLastTask={currentTaskIndex === tasks.length - 1}
            isSubmitting={isSubmitting}
          />
        )}

        {/* Availability Step */}
        {currentStep === "availability" && (
          <InterviewAvailabilityStep
            interviewInterested={interviewInterested}
            setInterviewInterested={setInterviewInterested}
            interviewAvailability={interviewAvailability}
            setInterviewAvailability={setInterviewAvailability}
            onFinish={handleNext}
            isSubmitting={isSubmitting}
          />
        )}

        {/* Completed Step */}
        {currentStep === "completed" && (
          <div className="h-full flex items-center justify-center p-6">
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
        )}
      </main>
    </div>
  );
}

// Task Step Content Component with Split View
interface TaskStepContentProps {
  task: TaskFlowNode;
  taskIndex: number;
  totalTasks: number;
  responses: TaskResponse[];
  validationErrors: Record<string, string>;
  onUpdateResponse: (questionId: string, value: string | number | string[]) => void;
  getResponseValue: (questionId: string) => string | number | string[] | undefined;
  onBack: () => void;
  onNext: () => void;
  canGoBack: boolean;
  isLastTask: boolean;
  isSubmitting?: boolean;
}

function TaskStepContent({
  task,
  taskIndex,
  totalTasks,
  validationErrors,
  onUpdateResponse,
  getResponseValue,
  onBack,
  onNext,
  canGoBack,
  isLastTask,
  isSubmitting = false,
}: TaskStepContentProps) {
  const hasMedia = task.data.type === "media" && (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = task.data.type === "prototype" && task.data.prototypeUrl;
  const hasContent = hasMedia || hasPrototype;
  const questions = task.data.questions || [];

  // Resizable panel state - default 30% for right panel
  const [rightPanelWidth, setRightPanelWidth] = useState(30);
  const isDragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const newWidth = ((containerRect.right - e.clientX) / containerRect.width) * 100;

      // Clamp between 25% and 40%
      setRightPanelWidth(Math.min(40, Math.max(25, newWidth)));
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Full width layout for questionnaire-only tasks
  if (!hasContent) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-6 py-8">
            {/* Task Header */}
            <div className="text-center mb-8">
              <h2 className="text-xl font-semibold mb-1">{task.data.label}</h2>
              {task.data.instructions && (
                <p className="text-muted-foreground">{task.data.instructions}</p>
              )}
            </div>

            {/* Questions */}
            {questions.length > 0 && (
              <div className="space-y-6">
                {questions.map((question, index) => (
                  <QuestionItem
                    key={question.id}
                    question={question}
                    index={index}
                    value={getResponseValue(question.id)}
                    error={validationErrors[question.id]}
                    onChange={(value) => onUpdateResponse(question.id, value)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Navigation Footer */}
        <div className="shrink-0 border-t-[0.5px] border-border px-6 py-4 flex items-center justify-between bg-background">
          <Button
            variant="ghost"
            onClick={onBack}
            disabled={!canGoBack || isSubmitting}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
            Back
          </Button>
          <span className="text-sm text-muted-foreground">
            Task {taskIndex + 1} of {totalTasks}
          </span>
          <Button onClick={onNext} disabled={isSubmitting} className="cursor-pointer">
            {isSubmitting ? (
              <>
                <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                {isLastTask ? "Finish" : "Next"}
                {isLastTask ? <HugeiconsIcon icon={Tick02Icon} size={16} /> : <ChevronRight className="size-4" />}
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Split view layout for media/prototype tasks
  return (
    <div ref={containerRef} className="h-full flex">
      {/* Left Panel - Media/Prototype */}
      <div
        className="h-full flex items-center justify-center p-6"
        style={{ width: `${100 - rightPanelWidth}%` }}
      >
        {hasMedia && (
          <MediaViewer mediaItems={task.data.mediaItems || []} />
        )}
        {hasPrototype && (
          <PrototypeViewer url={task.data.prototypeUrl || ""} />
        )}
      </div>

      {/* Resizable Divider */}
      <div
        className="w-1 bg-border hover:bg-primary/50 cursor-col-resize transition-colors shrink-0"
        onMouseDown={handleMouseDown}
      />

      {/* Right Panel - Instructions & Questions */}
      <div
        className="h-full flex flex-col bg-background"
        style={{ width: `${rightPanelWidth}%` }}
      >
        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-5 space-y-5">
            {/* Task Title */}
            <div>
              <h2 className="text-lg font-semibold">{task.data.label}</h2>
              <span className="text-xs text-muted-foreground capitalize">{task.data.type}</span>
            </div>

            {/* Instructions */}
            {task.data.instructions && (
              <>
                <div className="border-t-[0.5px] border-border" />
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium mb-2">
                    <HugeiconsIcon icon={InformationCircleIcon} size={14} className="text-blue-500" />
                    Instructions
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {task.data.instructions}
                  </p>
                </div>
              </>
            )}

            {/* Questions */}
            {questions.length > 0 && (
              <>
                <div className="border-t-[0.5px] border-border" />
                <div>
                  <p className="text-sm font-medium mb-4">
                    Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
                  </p>
                  <div className="space-y-5">
                    {questions.map((question, index) => (
                      <QuestionItem
                        key={question.id}
                        question={question}
                        index={index}
                        value={getResponseValue(question.id)}
                        error={validationErrors[question.id]}
                        onChange={(value) => onUpdateResponse(question.id, value)}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Navigation Footer - Fixed at bottom */}
        <div className="shrink-0 border-t-[0.5px] border-border px-5 py-3 flex items-center justify-between bg-background">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            disabled={!canGoBack || isSubmitting}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
            Back
          </Button>
          <span className="text-xs text-muted-foreground">
            {taskIndex + 1} / {totalTasks}
          </span>
          <Button size="sm" onClick={onNext} disabled={isSubmitting} className="cursor-pointer">
            {isSubmitting ? (
              <>
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                {isLastTask ? "Finish" : "Next"}
                {isLastTask ? <HugeiconsIcon icon={Tick02Icon} size={14} /> : <ChevronRight className="size-3.5" />}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Media Viewer Component
function MediaViewer({ mediaItems }: { mediaItems: MediaItem[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeItem = mediaItems[activeIndex];

  return (
    <div className="w-full max-w-full flex flex-col items-center gap-4">
      {/* Main viewer */}
      <div className="w-full max-w-4xl">
        {activeItem.type === "video" ? (
          <video
            src={activeItem.url}
            controls
            className="w-full h-auto rounded-lg"
            poster={activeItem.thumbnail}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeItem.url}
            alt=""
            className="w-full h-auto rounded-lg"
          />
        )}
      </div>

      {/* Thumbnails */}
      {mediaItems.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {mediaItems.map((item, index) => (
            <button
              key={item.id}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "relative w-14 h-10 rounded overflow-hidden shrink-0 border-2 transition-all cursor-pointer",
                index === activeIndex
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-transparent hover:border-border opacity-60 hover:opacity-100"
              )}
            >
              {item.type === "video" ? (
                <>
                  {item.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={12} className="text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-4 rounded-full bg-black/60 flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={8} className="text-white" />
                    </div>
                  </div>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.thumbnail || item.url} alt="" className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Prototype Viewer Component
function PrototypeViewer({ url }: { url: string }) {
  const getEmbedUrl = (input: string): string => {
    if (input.includes("<iframe")) {
      const srcMatch = input.match(/src=["']([^"']+)["']/);
      if (srcMatch && srcMatch[1]) {
        return srcMatch[1];
      }
    }
    if (input.includes("embed.figma.com")) {
      return input.trim();
    }
    return input.trim();
  };

  const embedUrl = getEmbedUrl(url);
  const isValidEmbed = embedUrl.includes("embed.figma.com");

  if (!isValidEmbed) {
    return (
      <div className="w-full max-w-4xl aspect-video rounded-lg bg-muted/50 flex items-center justify-center">
        <div className="text-center p-6">
          <HugeiconsIcon icon={CurvyRightDirectionIcon} size={32} className="text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">Invalid Figma Embed</p>
          <p className="text-xs text-muted-foreground max-w-[280px]">
            The prototype embed code appears to be invalid.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full max-w-full">
      <iframe
        src={embedUrl}
        className="w-full h-full rounded-lg border-0"
        allowFullScreen
      />
    </div>
  );
}

// Question Item Component (no cards)
interface QuestionItemProps {
  question: TaskQuestion;
  index: number;
  value: string | number | string[] | undefined;
  error?: string;
  onChange: (value: string | number | string[]) => void;
}

function QuestionItem({ question, index, value, error, onChange }: QuestionItemProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <span className="text-xs text-muted-foreground font-mono shrink-0 mt-0.5">
          {index + 1}.
        </span>
        <div className="flex-1">
          <p className={cn("text-sm", error && "text-destructive")}>
            {question.text}
            {question.isOptional && (
              <span className="text-muted-foreground ml-1">(Optional)</span>
            )}
            {error && (
              <span className="text-destructive text-xs ml-2">• {error}</span>
            )}
          </p>
        </div>
      </div>

      {/* Question Input */}
      <div className="pl-5">
        {question.type === "text" && (
          <Textarea
            value={(value as string) || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type your answer..."
            rows={2}
            className={cn("resize-none text-sm", error && "border-destructive")}
          />
        )}

        {question.type === "rating" && (
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                onClick={() => onChange(rating)}
                className={cn(
                  "size-9 rounded-md border-[0.5px] flex items-center justify-center transition-all cursor-pointer text-sm",
                  value === rating
                    ? "bg-yellow-500/10 border-yellow-500 text-yellow-500"
                    : "border-border hover:border-yellow-500/50 hover:bg-yellow-500/5"
                )}
              >
                <HugeiconsIcon
                  icon={StarIcon}
                  size={16}
                  className={value !== undefined && rating <= (value as number) ? "fill-current" : ""}
                />
              </button>
            ))}
          </div>
        )}

        {question.type === "choice" && question.options && (
          <div className="space-y-1.5">
            {question.options.map((option, optIndex) => (
              <label
                key={optIndex}
                className={cn(
                  "flex items-center gap-2 p-2.5 rounded-md border-[0.5px] cursor-pointer transition-all text-sm",
                  (value as string[])?.includes(option) || value === option
                    ? "bg-primary/5 border-primary"
                    : "border-border hover:border-primary/50"
                )}
              >
                <Checkbox
                  checked={(value as string[])?.includes(option) || value === option}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      onChange(option);
                    } else {
                      onChange("");
                    }
                  }}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        )}

        {question.type === "datetime" && (
          <Input
            type="datetime-local"
            value={(value as string) || ""}
            onChange={(e) => onChange(e.target.value)}
            className={cn("text-sm", error && "border-destructive")}
          />
        )}
      </div>
    </div>
  );
}

// Generate time options for select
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

// Format time for display
function formatTimeDisplay(time: string): string {
  if (!time) return "";
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}

// Interview Availability Step Component
interface InterviewAvailabilityStepProps {
  interviewInterested: boolean | null;
  setInterviewInterested: (value: boolean | null) => void;
  interviewAvailability: InterviewAvailability[];
  setInterviewAvailability: (value: InterviewAvailability[]) => void;
  onFinish: () => void;
  isSubmitting: boolean;
}

function InterviewAvailabilityStep({
  interviewInterested,
  setInterviewInterested,
  interviewAvailability,
  setInterviewAvailability,
  onFinish,
  isSubmitting,
}: InterviewAvailabilityStepProps) {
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

  const canFinish = interviewInterested !== null && (
    !interviewInterested ||
    interviewAvailability.some(slot => slot.date && slot.time)
  );

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="w-full max-w-lg space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center size-12 rounded-full bg-primary/10 mb-2">
            <HugeiconsIcon icon={Calendar01Icon} size={24} className="text-primary" />
          </div>
          <h1 className="text-xl font-semibold">One last thing!</h1>
          <p className="text-muted-foreground text-sm">
            Will you be interested in participating in an interview if needed?
          </p>
        </div>

        {/* Yes/No Selection */}
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => setInterviewInterested(true)}
            className={cn(
              "px-6 py-3 rounded-lg border-[0.5px] text-sm font-medium transition-all cursor-pointer",
              interviewInterested === true
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border hover:border-primary/50 hover:bg-muted/50"
            )}
          >
            Yes, I&apos;m interested
          </button>
          <button
            type="button"
            onClick={() => setInterviewInterested(false)}
            className={cn(
              "px-6 py-3 rounded-lg border-[0.5px] text-sm font-medium transition-all cursor-pointer",
              interviewInterested === false
                ? "bg-muted text-foreground border-border"
                : "border-border hover:border-primary/50 hover:bg-muted/50"
            )}
          >
            No, thanks
          </button>
        </div>

        {/* Availability Slots (shown only if interested) */}
        {interviewInterested === true && (
          <div className="space-y-4 pt-4 border-t-[0.5px] border-border">
            <p className="text-sm text-muted-foreground text-center">
              Please provide your available time slots for an interview
            </p>

            <div className="space-y-3">
              {interviewAvailability.map((slot, index) => (
                <div key={index} className="flex items-center gap-2">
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
                      className="shrink-0 size-9 cursor-pointer text-muted-foreground hover:text-destructive"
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
              className="w-full cursor-pointer"
            >
              <HugeiconsIcon icon={Add01Icon} size={14} />
              Add another availability
            </Button>
          </div>
        )}

        {/* Finish Button */}
        <Button
          size="lg"
          onClick={onFinish}
          disabled={!canFinish || isSubmitting}
          className="w-full cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              Finish
              <HugeiconsIcon icon={Tick02Icon} size={16} />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
