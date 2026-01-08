"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { DragDropVerticalIcon } from "@hugeicons/core-free-icons";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, useMotionValue, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api, type Study, type TaskFlowNode as ApiTaskFlowNode } from "@/lib/api";
import type { TaskFlowNode } from "./types";
import { DockCircle } from "./dock-circle";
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
  const [activeStep, setActiveStep] = useState(-1);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [pendingDeletions, setPendingDeletions] = useState<Map<string, PendingDeletion>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<Record<number, HTMLDivElement>>({});
  
  const mouseY = useMotionValue(Infinity);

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
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.1,
            ease: "power3.out",
          }
        );
      }
    }
  }, [isLoading, tasks.length]);

  // Track currently visible step with Intersection Observer
  useEffect(() => {
    if (isLoading || tasks.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const slideIndex = Object.entries(slidesRef.current).find(
              ([, el]) => el === entry.target
            )?.[0];
            if (slideIndex !== undefined) {
              setActiveStep(parseInt(slideIndex, 10));
            }
          }
        });
      },
      {
        root: contentRef.current,
        rootMargin: "-40% 0px -40% 0px",
        threshold: 0,
      }
    );

    Object.values(slidesRef.current).forEach((slide) => {
      if (slide) observer.observe(slide);
    });

    return () => observer.disconnect();
  }, [isLoading, tasks.length]);

  // Navigate to step
  const scrollToStep = useCallback((index: number) => {
    const slide = slidesRef.current[index];
    if (slide && contentRef.current) {
      slide.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Add new step at position
  const addStep = useCallback(async (type: "questionnaire" | "media" | "prototype", position: number) => {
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
        label: "Untitled Task",
        type,
        questions: [],
      },
    };
    
    setTasks((prevTasks) => {
      const newTasks = [...prevTasks];
      newTasks.splice(position, 0, newTask);
      return newTasks;
    });
    
    setEditingTaskId(newNodeId);
    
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
      scrollToStep(position);
    }, 100);
  }, [tasks, study.id, onUpdate, scrollToStep]);

  // Update task label
  const updateTaskLabel = useCallback(async (taskId: string, newLabel: string) => {
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId
          ? { ...task, data: { ...task.data, label: newLabel || "Untitled Task" } }
          : task
      )
    );
    
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = response.data.nodes.map((node) =>
          node.id === taskId
            ? { ...node, data: { ...node.data, label: newLabel || "Untitled Task" } }
            : node
        );
        
        await api.saveTaskFlow(study.id, {
          nodes: updatedNodes,
          edges: response.data.edges,
        });
        onUpdate();
      }
    } catch (error) {
      console.error("Failed to update task label:", error);
    }
  }, [study.id, onUpdate]);

  // Finish editing task
  const finishEditing = useCallback(() => {
    setEditingTaskId(null);
  }, []);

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
      <div className="absolute inset-0 flex overflow-hidden">
        {/* Left Navigation Skeleton */}
        <div className="w-10 shrink-0 flex flex-col items-center justify-center py-8 gap-3">
          <Skeleton className="size-2 rounded-full" />
          <Skeleton className="size-2 rounded-full" />
          <Skeleton className="size-2 rounded-full" />
        </div>

        {/* Main Content Skeleton */}
        <div className="flex-1 overflow-hidden p-8 pl-0 space-y-6">
          {/* Goal Skeleton */}
          <div className="space-y-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-5 w-64" />
          </div>
          
          {/* Intro Slide Skeleton */}
          <div className="aspect-video border border-border rounded-md overflow-hidden">
            <div className="p-2 flex items-center justify-between border-b border-border">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
            <div className="flex-1 bg-neutral-100 dark:bg-neutral-800 shadow-md p-8 flex flex-col items-center justify-center gap-4">
              <Skeleton className="h-8 w-48 bg-muted" />
              <Skeleton className="h-4 w-64 bg-muted" />
              <Skeleton className="h-20 w-full max-w-md bg-muted rounded-lg" />
            </div>
          </div>
          
          {/* Task Slide Skeleton */}
          <div className="aspect-video border border-border rounded-md overflow-hidden">
            <div className="p-2 flex items-center justify-between border-b border-border">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="flex flex-1 bg-neutral-100 dark:bg-neutral-800 shadow-md">
              <div className="w-[60%] p-6 flex items-center justify-center">
                <Skeleton className="w-full h-48 bg-muted rounded-lg" />
              </div>
              <div className="w-[40%] p-6 border-l border-border/30 space-y-4">
                <Skeleton className="h-4 w-24 bg-muted" />
                <Skeleton className="h-16 w-full bg-muted rounded-lg" />
                <Skeleton className="h-4 w-20 bg-muted" />
                <Skeleton className="h-12 w-full bg-muted rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="absolute inset-0 flex flex-col">
        {/* Goal Section */}
        {study.goal && (
          <div className="px-8 pt-6 pb-2">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Goal</span>
              <p className="text-base text-foreground leading-relaxed">{study.goal}</p>
            </div>
          </div>
        )}
        
        {/* Empty state with add button */}
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="text-center space-y-4 max-w-md">
            <div className="inline-flex items-center justify-center size-16 rounded-full bg-muted/50">
              <HugeiconsIcon icon={DragDropVerticalIcon} size={32} className="text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">No tasks yet</h3>
              <p className="text-sm text-muted-foreground">
                Start building your study by adding tasks below.
              </p>
            </div>
          </div>
          
          {/* Add first task */}
          <div className="mt-8 w-full max-w-2xl px-8">
            <AddStepDivider position={0} onAddStep={addStep} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="absolute inset-0 flex overflow-visible">
      {/* Left Navigation - Floating Dock Style */}
      <motion.div
        className="w-10 shrink-0 flex flex-col items-center justify-center py-8 gap-3 overflow-visible z-10"
        onMouseMove={(e) => mouseY.set(e.clientY)}
        onMouseLeave={() => mouseY.set(Infinity)}
      >
        <DockCircle
          index={-1}
          mouseY={mouseY}
          isActive={activeStep === -1}
          onClick={() => scrollToStep(-1)}
          label="Intro"
        />
        {tasks.map((_, index) => (
          <DockCircle
            key={index}
            index={index}
            mouseY={mouseY}
            isActive={index === activeStep}
            onClick={() => scrollToStep(index)}
          />
        ))}
      </motion.div>

      {/* Main Content Area */}
      <div ref={contentRef} className="flex-1 overflow-y-auto overflow-x-visible">
        <div>
          {/* Goal Section */}
          {study.goal && (
            <div className="px-8 pl-0 pt-6 pb-2">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Goal</span>
                <p className="text-base text-foreground leading-relaxed">{study.goal}</p>
              </div>
            </div>
          )}
          
          {/* Intro Slide */}
          <div
            ref={(el) => {
              if (el) slidesRef.current[-1] = el;
            }}
            className="opacity-0 p-8 pl-0 py-4"
          >
            <IntroSlide study={study} totalTasks={tasks.length} onUpdate={onUpdate} />
          </div>
          
          <AddStepDivider position={0} onAddStep={addStep} />
          
          {/* Task Slides */}
          <AnimatePresence mode="popLayout">
            {tasks.map((task, index) => (
              <motion.div 
                key={task.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <div
                  ref={(el) => {
                    if (el) slidesRef.current[index] = el;
                  }}
                  className={cn(
                    "p-8 pl-0 py-4",
                    editingTaskId !== task.id && "opacity-0"
                  )}
                >
                  <TaskSlide
                    task={task}
                    index={index}
                    totalTasks={tasks.length}
                    studyId={study.id}
                    isEditing={editingTaskId === task.id}
                    onUpdateLabel={(label) => updateTaskLabel(task.id, label)}
                    onFinishEditing={finishEditing}
                    onDelete={() => softDeleteTask(task.id)}
                    onUpdateTask={(updates) => updateTask(task.id, updates)}
                    showEditor={true}
                  />
                </div>
                <AddStepDivider position={index + 1} onAddStep={addStep} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

