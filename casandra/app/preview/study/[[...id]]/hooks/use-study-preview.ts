"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import gsap from "gsap";
import { api, type Study, type TaskFlowData, type InterviewAvailability } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSessionRecording } from "./use-session-recording";
import { useScreenRecording } from "./use-screen-recording";

export interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
}

export interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

export interface FlowNodeData {
  label: string;
  type: "questionnaire" | "media" | "prototype";
  layout?: "form" | "split" | "media";
  mediaType?: "media" | "figma";
  description?: string;
  instructions?: string;
  mediaItems?: MediaItem[];
  prototypeUrl?: string;
  questions?: TaskQuestion[];
}

export interface TaskFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}

export interface TaskResponse {
  questionId: string;
  value: string | number | string[];
}

export type PreviewStep = "intro" | "task" | "availability" | "completed";

interface UseStudyPreviewProps {
  studyId: string;
}

export function useStudyPreview({ studyId }: UseStudyPreviewProps) {
  const { user, isLoading: authLoading } = useAuth();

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
  const [participantId, setParticipantId] = useState<string | null>(null);

  // Interview availability state
  const [interviewInterested, setInterviewInterested] = useState<boolean | null>(null);
  const [interviewAvailability, setInterviewAvailability] = useState<InterviewAvailability[]>([
    { date: "", time: "" }
  ]);

  // Recording hooks
  const sessionRecording = useSessionRecording();
  const screenRecording = useScreenRecording();

  // Track if screen recording permission was rejected (for fallback)
  const [screenRecordingRejected, setScreenRecordingRejected] = useState(false);

  const slidesRef = useRef<Record<number, HTMLDivElement>>({});

  // Embla Carousel setup
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "center",
    containScroll: false,
    slidesToScroll: 1,
    startIndex: 0,
    watchDrag: false,
  });

  // Fetch study and task flow data
  const fetchData = useCallback(async () => {
    if (!studyId) {
      setIsLoading(false);
      return;
    }

    if (authLoading) {
      return;
    }

    try {
      // Fetch study, task flow, and participant data in parallel
      const promises: [
        Promise<{ success: boolean; data?: Study }>,
        Promise<{ success: boolean; data?: TaskFlowData }>,
        Promise<{ success: boolean; data?: { id: string } | null }> | null
      ] = [
        api.getStudy(studyId),
        api.getTaskFlow(studyId),
        user ? api.getMyParticipant() : Promise.resolve({ success: true, data: null }),
      ];

      const [studyRes, taskFlowRes, participantRes] = await Promise.all(promises);

      // Set participant ID if available
      if (participantRes?.success && participantRes.data?.id) {
        setParticipantId(participantRes.data.id);
      }

      if (studyRes.success && studyRes.data) {
        const studyData = studyRes.data;
        setStudy(studyData);

        // Check access control if anonymous participation is not allowed
        if (!studyData.allow_anonymous_participation) {
          if (!user) {
            setAccessDenied(true);
            setAccessMessage("You need to log in to participate in this study.");
            setIsLoading(false);
            return;
          }

          // Study owner (researcher) always has access
          if (studyData.created_by !== user.id) {
            try {
              // Check both invited and participated studies for access
              const [invitedRes, participatedRes] = await Promise.all([
                api.getMyInvitedStudies(),
                api.getMyParticipatedStudies(),
              ]);

              const invitedAccess = invitedRes.success && invitedRes.data?.some((s) => s.study_id === studyId);
              const participatedAccess = participatedRes.success && participatedRes.data?.some((s) => s.study_id === studyId);

              if (!invitedAccess && !participatedAccess) {
                setAccessDenied(true);
                setAccessMessage("You don't have access to this study. Please contact the researcher if you believe this is an error.");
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
      // Handle error silently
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

  // Start session recording when study loads (to capture intro slide)
  const recordingStartedRef = useRef(false);
  useEffect(() => {
    if (!isLoading && study && !recordingStartedRef.current && !accessDenied) {
      if (study.recording_type === "session_replay") {
        sessionRecording.startRecording();
        recordingStartedRef.current = true;
      }
    }
  }, [isLoading, study, accessDenied, sessionRecording]);

  // Navigate via embla
  const scrollTo = useCallback((index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  // Calculate progress
  const hasAvailabilityStep = study?.ask_for_availability ?? false;
  const totalSteps = tasks.length + 1 + (hasAvailabilityStep ? 1 : 0) + 1;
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

  // Validate required questions (skip for fullwidth/media-only slides)
  const validateCurrentTask = (): boolean => {
    if (!currentTask) return true;

    // Skip validation for fullwidth slides - they don't show questions
    if (currentTask.data.layout === "media") {
      return true;
    }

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

  // Submit responses to the API
  const submitResponses = async () => {
    if (!study) return;

    setIsSubmitting(true);
    try {
      const formattedAnswers: Record<string, Record<string, { value: string | number | string[]; type: string }>> = {};

      Object.entries(responses).forEach(([taskId, taskResponses]) => {
        const task = tasks.find((t) => t.id === taskId);
        if (!task) return;

        // Skip fullwidth slides - they don't have questions to submit
        if (task.data.layout === "media") return;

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

      // Stop and collect recordings
      let sessionRecordingUrl: string | undefined;
      let screenRecordingUrl: string | undefined;

      if (study.recording_type === "session_replay") {
        const events = sessionRecording.stopRecording();
        if (events.length > 0) {
          try {
            const uploadResult = await api.uploadSessionRecording(events, study.id);
            if (uploadResult.success && uploadResult.data?.url) {
              sessionRecordingUrl = uploadResult.data.url;
            }
          } catch (uploadError) {
            console.error("Failed to upload session recording:", uploadError);
          }
        }
      } else if (study.recording_type === "screen_recording") {
        if (screenRecordingRejected) {
          // User rejected screen recording - upload fallback session recording
          const events = sessionRecording.stopRecording();
          if (events.length > 0) {
            try {
              const uploadResult = await api.uploadSessionRecording(events, study.id);
              if (uploadResult.success && uploadResult.data?.url) {
                sessionRecordingUrl = uploadResult.data.url;
              }
            } catch (uploadError) {
              console.error("Failed to upload fallback session recording:", uploadError);
            }
          }
        } else {
          // Normal screen recording flow
          const videoBlob = await screenRecording.stopRecording();
          if (videoBlob) {
            try {
              const uploadResult = await api.uploadScreenRecording(videoBlob, study.id);
              if (uploadResult.success && uploadResult.data?.url) {
                screenRecordingUrl = uploadResult.data.url;
              }
            } catch (uploadError) {
              console.error("Failed to upload screen recording:", uploadError);
            }
          }
        }
      }

      const result = await api.submitStudyResponse(study.id, {
        participant_id: participantId || undefined,
        participant_name: user?.name || undefined,
        participant_email: user?.email || undefined,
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
        session_recording_url: sessionRecordingUrl,
        screen_recording_url: screenRecordingUrl,
        screen_recording_rejected: screenRecordingRejected || undefined,
        is_preview: true, // Preview responses are not counted for insights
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

  // Navigation handlers
  const handleStart = async () => {
    if (!hasConsented) return;

    // Start screen recording if needed (requires user permission)
    // Session recording already started when study loaded
    if (study?.recording_type === "screen_recording") {
      const granted = await screenRecording.requestPermission();
      if (granted) {
        screenRecording.startRecording();
      } else {
        // Fallback to session recording when screen recording permission is denied
        setScreenRecordingRejected(true);
        sessionRecording.startRecording();
      }
    }

    setCurrentStep("task");
    setCurrentTaskIndex(0);
    scrollTo(1);
  };

  const handleNext = async () => {
    if (currentStep === "task") {
      if (!validateCurrentTask()) return;

      if (currentTaskIndex < tasks.length - 1) {
        setCurrentTaskIndex((prev) => prev + 1);
        scrollTo(currentTaskIndex + 2);
      } else {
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
      scrollTo(currentTaskIndex);
    } else if (currentStep === "availability") {
      setCurrentStep("task");
      setCurrentTaskIndex(tasks.length - 1);
      scrollTo(tasks.length);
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
  const isLastStepBeforeSubmit =
    (currentStep === "task" && currentTaskIndex === tasks.length - 1 && !hasAvailabilityStep) ||
    (currentStep === "availability");

  return {
    // State
    study,
    tasks,
    accessDenied,
    accessMessage,
    isLoading,
    authLoading,
    user,
    currentStep,
    currentTaskIndex,
    currentTask,
    hasConsented,
    responses,
    validationErrors,
    isSubmitting,
    interviewInterested,
    interviewAvailability,

    // Computed values
    hasAvailabilityStep,
    totalSteps,
    currentStepNumber,
    progress,
    isLastStepBeforeSubmit,

    // Refs
    slidesRef,
    emblaRef,

    // Setters
    setHasConsented,
    setInterviewInterested,
    setInterviewAvailability,

    // Handlers
    handleStart,
    handleNext,
    handleBack,
    updateResponse,
    getResponseValue,
    getRewardText,
  };
}
