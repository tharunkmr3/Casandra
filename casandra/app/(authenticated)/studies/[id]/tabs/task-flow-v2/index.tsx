"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import gsap from "gsap";
import useEmblaCarousel from "embla-carousel-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, useMotionValue } from "motion/react";
import { toast } from "sonner";
import { api, type Study, type TaskFlowNode as ApiTaskFlowNode } from "@/lib/api";
import type { TaskFlowNode } from "./types";
import { DockCircleHorizontal } from "./dock-circle";
import { AddStepDivider } from "./add-step-divider";
import { IntroSlide } from "./intro-slide";
import { TaskSlide } from "./task-slide";

interface PendingDeletion {
  task: TaskFlowNode;
  position: number;
  timeoutId: NodeJS.Timeout;
}

interface TaskFlowV2TabProps {
  study: Study;
  onUpdate: () => void;
}

export function TaskFlowV2Tab({ study, onUpdate }: TaskFlowV2TabProps) {
  const [tasks, setTasks] = useState<TaskFlowNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [pendingDeletions, setPendingDeletions] = useState<Map<string, PendingDeletion>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<Record<number, HTMLDivElement>>({});
  
  const mouseX = useMotionValue(Infinity);

  // Embla Carousel setup
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "center",
    containScroll: false,
    slidesToScroll: 1,
    startIndex: 0,
  });

  // Sync Embla with activeStep
  useEffect(() => {
    if (!emblaApi) return;
    
    const onSelect = () => {
      setActiveStep(emblaApi.selectedScrollSnap());
    };
    
    emblaApi.on("select", onSelect);
    onSelect();
    
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  // Navigate via embla
  const goToPrevious = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const goToNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback((index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  // Check if can scroll
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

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

  // Cleanup pending deletion timeouts on unmount
  useEffect(() => {
    return () => {
      pendingDeletions.forEach((deletion) => {
        clearTimeout(deletion.timeoutId);
      });
    };
  }, [pendingDeletions]);

  // Fetch task flow data
  const fetchTaskFlow = useCallback(async () => {
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const flowNodes = response.data.nodes
          .filter((n) => n.type === "flowNode")
          .sort((a, b) => a.position.x - b.position.x) as unknown as TaskFlowNode[];
        setTasks(flowNodes);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [study.id]);

  useEffect(() => {
    fetchTaskFlow();
  }, [fetchTaskFlow]);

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

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        goToPrevious();
      } else if (e.key === "ArrowRight") {
        goToNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToPrevious, goToNext]);

  // Add new step at position
  const addStep = useCallback(async (position: number) => {
    const newNodeId = `node-${Date.now()}`;
    
    const existingPositions = tasks.map((t) => t.position.x).sort((a, b) => a - b);
    let xPos = 250;
    
    if (position === 0) {
      xPos = existingPositions[0] ? existingPositions[0] - 420 : 250;
    } else if (position >= existingPositions.length) {
      xPos = existingPositions[existingPositions.length - 1] ? existingPositions[existingPositions.length - 1] + 420 : 250;
    } else {
      const prevX = existingPositions[position - 1];
      const nextX = existingPositions[position];
      xPos = (prevX + nextX) / 2;
    }
    
    const newTask: TaskFlowNode = {
      id: newNodeId,
      type: "flowNode",
      position: { x: xPos, y: 200 },
      data: {
        label: "New task",
        type: "media", // Legacy field for backward compatibility
        layout: "split", // Default to split view
        mediaType: "media", // Default to media
        questions: [],
      },
    };
    
    setTasks((prevTasks) => {
      const newTasks = [...prevTasks];
      newTasks.splice(position, 0, newTask);
      return newTasks;
    });
    
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = [...response.data.nodes];
        const flowNodeIndex = updatedNodes.findIndex((n, i) => {
          const flowNodesBefore = updatedNodes.slice(0, i + 1).filter((fn) => fn.type === "flowNode").length;
          return flowNodesBefore === position;
        });
        
        if (flowNodeIndex === -1) {
          updatedNodes.push(newTask as unknown as ApiTaskFlowNode);
        } else {
          updatedNodes.splice(flowNodeIndex + 1, 0, newTask as unknown as ApiTaskFlowNode);
        }
        
        await api.saveTaskFlow(study.id, {
          nodes: updatedNodes,
          edges: response.data.edges,
        });
        onUpdate();
      }
    } catch (error) {
      console.error("Failed to save new step:", error);
    }
    
    setTimeout(() => {
      setActiveStep(position);
    }, 100);
  }, [tasks, study.id, onUpdate]);

  // Soft delete task (with undo capability)
  const softDeleteTask = useCallback((taskId: string) => {
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return;
    
    const taskToDelete = tasks[taskIndex];
    
    // Remove from display immediately
    setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));
    
    // Set up the actual deletion after 5 seconds
    const timeoutId = setTimeout(async () => {
      // Actually delete from API
      try {
        const response = await api.getTaskFlow(study.id);
        if (response.success && response.data) {
          const updatedNodes = response.data.nodes.filter((node) => node.id !== taskId);
          const updatedEdges = response.data.edges.filter(
            (edge) => edge.source !== taskId && edge.target !== taskId
          );
          
          await api.saveTaskFlow(study.id, {
            nodes: updatedNodes,
            edges: updatedEdges,
          });
          onUpdate();
        }
      } catch (error) {
        console.error("Failed to delete task:", error);
      }
      
      // Remove from pending deletions
      setPendingDeletions((prev) => {
        const next = new Map(prev);
        next.delete(taskId);
        return next;
      });
    }, 5000);
    
    // Store pending deletion
    setPendingDeletions((prev) => {
      const next = new Map(prev);
      next.set(taskId, {
        task: taskToDelete,
        position: taskIndex,
        timeoutId,
      });
      return next;
    });
    
    // Show toast with undo
    toast.message(`"${taskToDelete.data.label || "Untitled Task"}" deleted`, {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          // Cancel the deletion timeout (using the one captured in this closure)
          clearTimeout(timeoutId);
          
          // Restore the task to its original position
          setTasks((prevTasks) => {
            const newTasks = [...prevTasks];
            // Insert at original position (or at end if position is out of bounds)
            const insertAt = Math.min(taskIndex, newTasks.length);
            newTasks.splice(insertAt, 0, taskToDelete);
            return newTasks;
          });
          
          // Remove from pending deletions
          setPendingDeletions((prev) => {
            const next = new Map(prev);
            next.delete(taskId);
            return next;
          });
        },
      },
    });
  }, [tasks, study.id, onUpdate]);

  // Update task data (instructions, questions, media, prototype)
  const updateTask = useCallback(async (taskId: string, updates: Partial<TaskFlowNode["data"]>) => {
    // Update local state
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId
          ? { ...task, data: { ...task.data, ...updates } }
          : task
      )
    );
    
    // Save to API
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = response.data.nodes.map((node) =>
          node.id === taskId
            ? { ...node, data: { ...node.data, ...updates } }
            : node
        );
        
        await api.saveTaskFlow(study.id, {
          nodes: updatedNodes,
          edges: response.data.edges,
        });
        onUpdate();
      }
    } catch (error) {
      console.error("Failed to update task:", error);
    }
  }, [study.id, onUpdate]);

  if (isLoading) {
    return (
      <div className="absolute inset-0 flex flex-col overflow-hidden bg-black">
        {/* Carousel Skeleton */}
        <div className="flex-1 overflow-hidden flex items-center">
          <div className="flex items-center w-full h-full">
            {/* Peek of previous slide */}
            <div className="shrink-0 w-[4%] h-[70%] rounded-r-lg bg-neutral-200/50 dark:bg-neutral-700/50" />
            
            {/* Main slide skeleton */}
            <div className="flex-1 px-3 h-full flex items-center">
              <div className="w-full aspect-video rounded-lg border border-border/50 overflow-hidden flex flex-row">
                {/* Left - Generative background placeholder */}
                <div className="w-[60%] bg-neutral-200 dark:bg-neutral-700" />
                {/* Right - Content */}
                <div className="w-[40%] bg-neutral-100 dark:bg-neutral-800 p-12 flex flex-col justify-center gap-4">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-full max-w-sm" />
                  <Skeleton className="h-4 w-3/4 max-w-sm" />
                  <div className="flex gap-4 mt-4">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
              </div>
            </div>
            
            {/* Divider skeleton */}
            <div className="shrink-0 w-10 flex items-center justify-center">
              <Skeleton className="size-8 rounded-full" />
            </div>
            
            {/* Peek of next slide */}
            <div className="shrink-0 w-[4%] h-[70%] rounded-l-lg bg-neutral-200/50 dark:bg-neutral-700/50" />
          </div>
        </div>

        {/* Bottom Navigation Skeleton */}
        <div className="h-12 shrink-0 flex items-center justify-between bg-neutral-800 px-6 border-t border-border/50">
          <Skeleton className="h-4 w-20" />
          <div className="flex gap-3">
            <Skeleton className="size-2 rounded-full" />
            <Skeleton className="size-2 rounded-full" />
            <Skeleton className="size-2 rounded-full" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div ref={containerRef} className="absolute inset-0 flex flex-col overflow-hidden bg-black">
        {/* Intro slide with add task divider */}
        <div className="flex-1 overflow-hidden py-4">
          <div className="flex h-full justify-center px-6">
            {/* Intro Slide */}
            <div className="relative flex-[0_0_95%] max-w-[95%] h-full">
              <div className="h-full">
                <IntroSlide study={study} totalTasks={0} onUpdate={onUpdate} />
              </div>
              {/* Divider after intro - positioned at right edge */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                <AddStepDivider position={0} onAddStep={addStep} orientation="vertical" />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Navigation */}
        <div className="h-12 shrink-0 flex items-center justify-center px-6 border-t border-border bg-neutral-800">
          <div className="flex items-center gap-3">
            <div className="size-2.5 rounded-full bg-foreground" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="absolute inset-0 flex flex-col overflow-hidden bg-neutral-900">
      {/* Embla Carousel Container */}
      <div className="flex-1 overflow-hidden py-4" ref={emblaRef}>
        <div className="flex h-full pl-[2.5%]">
          {/* Intro Slide */}
          <div 
            className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== 0 ? 'cursor-pointer' : ''}`}
            onClick={() => activeStep !== 0 && scrollTo(0)}
          >
            <div
              ref={(el) => {
                if (el) slidesRef.current[0] = el;
              }}
              className={`h-full transition-opacity duration-300 ${activeStep !== 0 ? 'opacity-40' : 'opacity-100'}`}
            >
              <IntroSlide study={study} totalTasks={tasks.length} onUpdate={onUpdate} />
            </div>
            {/* Divider after intro - positioned at right edge */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
              <AddStepDivider position={0} onAddStep={addStep} orientation="vertical" />
            </div>
          </div>
          
          {/* Task Slides with dividers */}
          {tasks.map((task, index) => (
            <div 
              key={task.id} 
              className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== index + 1 ? 'cursor-pointer' : ''}`}
              onClick={() => activeStep !== index + 1 && scrollTo(index + 1)}
            >
              <div
                ref={(el) => {
                  if (el) slidesRef.current[index + 1] = el;
                }}
                className={`h-full transition-opacity duration-300 ${activeStep !== index + 1 ? 'opacity-40' : 'opacity-100'}`}
              >
                <TaskSlide
                  task={task}
                  studyId={study.id}
                  onDelete={() => softDeleteTask(task.id)}
                  onUpdateTask={(updates) => updateTask(task.id, updates)}
                  showEditor={true}
                />
              </div>
              {/* Divider after each task - positioned at right edge */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                <AddStepDivider position={index + 1} onAddStep={addStep} orientation="vertical" />
              </div>
            </div>
          ))}
          
          {/* Spacer at end for last slide centering */}
          <div className="flex-[0_0_2.5%] min-w-0" />
        </div>
      </div>

      {/* Bottom Navigation - Carousel Style */}
      <div className="h-12 shrink-0 flex items-center justify-between px-6 border-t border-border bg-neutral-800">
        {/* Previous Button */}
        <button
          onClick={goToPrevious}
          disabled={!canScrollPrev}
          className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer min-w-[100px] ${
            canScrollPrev
              ? "text-muted-foreground hover:text-foreground"
              : "text-muted-foreground/30 cursor-not-allowed"
          }`}
        >
          <HugeiconsIcon icon={ArrowLeft02Icon} size={16} />
          <span>Previous</span>
        </button>

        {/* Dot Navigation */}
        <motion.div
          className="flex items-center gap-3 overflow-visible"
          onMouseMove={(e) => mouseX.set(e.clientX)}
          onMouseLeave={() => mouseX.set(Infinity)}
        >
          <DockCircleHorizontal
            index={0}
            mouseX={mouseX}
            isActive={activeStep === 0}
            onClick={() => scrollTo(0)}
            label="Intro"
          />
          {tasks.map((task, index) => (
            <DockCircleHorizontal
              key={task.id}
              index={index + 1}
              mouseX={mouseX}
              isActive={index + 1 === activeStep}
              onClick={() => scrollTo(index + 1)}
              label={task.data.label || `Task ${index + 1}`}
            />
          ))}
        </motion.div>

        {/* Next Button */}
        <button
          onClick={goToNext}
          disabled={!canScrollNext}
          className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer min-w-[100px] justify-end ${
            canScrollNext
              ? "text-muted-foreground hover:text-foreground"
              : "text-muted-foreground/30 cursor-not-allowed"
          }`}
        >
          <span>Next</span>
          <HugeiconsIcon icon={ArrowRight02Icon} size={16} />
        </button>
      </div>
    </div>
  );
}

