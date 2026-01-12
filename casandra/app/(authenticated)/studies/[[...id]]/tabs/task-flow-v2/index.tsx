"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import gsap from "gsap";
import useEmblaCarousel from "embla-carousel-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion, useMotionValue, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { api, type Study, type TaskFlowNode as ApiTaskFlowNode } from "@/lib/api";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { SHORTCUTS, matchesShortcut, getShortcutText } from "@/lib/keyboard-shortcuts";
import { undo, redo, pushAction } from "@/lib/task-flow-history";
import { 
  hasClipboardMedia, 
  getClipboardMedia, 
  showEmptyClipboardToast,
} from "@/lib/task-flow-clipboard";
import type { TaskFlowNode, MediaItem } from "./types";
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
  
  // Context menu coordination - use key to force close media menus when main area is right-clicked
  const [mediaMenuKey, setMediaMenuKey] = useState(0);
  
  // Close media menus when main menu area is right-clicked
  const handleMainContextMenuOpen = useCallback(() => {
    setMediaMenuKey(prev => prev + 1);
  }, []);
  
  // Close main context menu when media menu opens - we can't control main menu directly
  // but media items stopPropagation prevents main menu from opening
  const handleMediaContextMenuOpen = useCallback(() => {
    // Media items already call stopPropagation, so main menu won't open
  }, []);
  
  // Placeholder for compatibility
  const handleMediaContextMenuClosed = useCallback(() => {
    // No-op
  }, []);
  
  // Focus mode
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;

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

  // Move task in position
  const moveTask = useCallback(async (taskId: string, direction: "left" | "right") => {
    const currentIndex = tasks.findIndex(t => t.id === taskId);
    if (currentIndex === -1) return;
    
    const newIndex = direction === "left" ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= tasks.length) return;
    
    // Update local state
    const newTasks = [...tasks];
    const [movedTask] = newTasks.splice(currentIndex, 1);
    newTasks.splice(newIndex, 0, movedTask);
    
    // Update positions to maintain order
    const updatedTasks = newTasks.map((task, index) => ({
      ...task,
      position: { ...task.position, x: index * 420 + 250 }
    }));
    
    setTasks(updatedTasks);
    
    // Navigate to new position
    scrollTo(newIndex + 1); // +1 because intro slide is at index 0
    
    // Save to API
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = response.data.nodes.map(node => {
          const updatedTask = updatedTasks.find(t => t.id === node.id);
          if (updatedTask) {
            return { ...node, position: updatedTask.position };
          }
          return node;
        });
        
        await api.saveTaskFlow(study.id, {
          nodes: updatedNodes,
          edges: response.data.edges,
        });
        onUpdate();
      }
    } catch (error) {
      console.error("Failed to move task:", error);
    }
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Get current task
  const getCurrentTask = useCallback(() => {
    if (activeStep === 0) return null; // Intro slide
    return tasks[activeStep - 1];
  }, [activeStep, tasks]);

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
    
    // Store previous state for undo
    const previousTasks = [...tasks];
    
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
    
    // Push to history for undo/redo
    pushAction({
      type: "slide-add",
      description: "Added new slide",
      undo: () => {
        setTasks(previousTasks);
      },
      redo: () => {
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          newTasks.splice(position, 0, newTask);
          return newTasks;
        });
      },
    });
    
    // Navigate to the new slide (position + 1 because intro is at 0)
    setTimeout(() => {
      scrollTo(position + 1);
    }, 100);
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Duplicate task
  const duplicateTask = useCallback(async (taskId: string) => {
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return;
    
    const taskToDuplicate = tasks[taskIndex];
    const newNodeId = `node-${Date.now()}`;
    
    // Calculate position for the duplicated task (insert after the original)
    const insertPosition = taskIndex + 1;
    let xPos: number;
    
    if (insertPosition >= tasks.length) {
      // If at the end, place it after the last task
      xPos = taskToDuplicate.position.x + 420;
    } else {
      // Place between original and next task
      const nextTask = tasks[insertPosition];
      xPos = (taskToDuplicate.position.x + nextTask.position.x) / 2;
    }
    
    // Deep clone the task data
    const duplicatedTask: TaskFlowNode = {
      id: newNodeId,
      type: "flowNode",
      position: { x: xPos, y: taskToDuplicate.position.y },
      data: {
        ...JSON.parse(JSON.stringify(taskToDuplicate.data)),
        label: `${taskToDuplicate.data.label || "Task"} (Copy)`,
      },
    };
    
    // Update media items with new IDs to avoid conflicts
    if (duplicatedTask.data.mediaItems) {
      duplicatedTask.data.mediaItems = duplicatedTask.data.mediaItems.map((item, i) => ({
        ...item,
        id: `media-${Date.now()}-${i}`,
      }));
    }
    
    // Update question IDs to avoid conflicts
    if (duplicatedTask.data.questions) {
      duplicatedTask.data.questions = duplicatedTask.data.questions.map((q, i) => ({
        ...q,
        id: `q-${Date.now()}-${i}`,
      }));
    }
    
    // Store previous state for undo
    const previousTasks = [...tasks];
    
    // Update local state
    setTasks((prevTasks) => {
      const newTasks = [...prevTasks];
      newTasks.splice(insertPosition, 0, duplicatedTask);
      return newTasks;
    });
    
    // Save to API
    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = [...response.data.nodes];
        // Find the position to insert
        const flowNodeIndex = updatedNodes.findIndex((n) => n.id === taskId);
        
        if (flowNodeIndex === -1) {
          updatedNodes.push(duplicatedTask as unknown as ApiTaskFlowNode);
        } else {
          updatedNodes.splice(flowNodeIndex + 1, 0, duplicatedTask as unknown as ApiTaskFlowNode);
        }
        
        await api.saveTaskFlow(study.id, {
          nodes: updatedNodes,
          edges: response.data.edges,
        });
        onUpdate();
      }
    } catch (error) {
      console.error("Failed to duplicate task:", error);
    }
    
    // Push to history for undo/redo
    pushAction({
      type: "slide-duplicate",
      description: `Duplicated "${taskToDuplicate.data.label || "Untitled Task"}"`,
      undo: () => {
        setTasks(previousTasks);
      },
      redo: () => {
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          newTasks.splice(insertPosition, 0, duplicatedTask);
          return newTasks;
        });
      },
    });
    
    // Navigate to the duplicated slide
    setTimeout(() => {
      scrollTo(insertPosition + 1); // +1 because intro slide is at index 0
    }, 100);
    
    toast.success(`"${taskToDuplicate.data.label || "Untitled Task"}" duplicated`);
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Soft delete task (with undo capability)
  const softDeleteTask = useCallback((taskId: string) => {
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return;
    
    const taskToDelete = tasks[taskIndex];
    const isLastSlide = taskIndex === tasks.length - 1;
    
    // Remove from display immediately
    setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));
    
    // If deleting the last slide, navigate to the new last slide (or intro if no slides left)
    if (isLastSlide) {
      const newLastIndex = tasks.length - 1; // After deletion, this will be the new total
      setTimeout(() => {
        scrollTo(newLastIndex); // newLastIndex because intro is at 0
      }, 100);
    }
    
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
    
    // Push to history for undo/redo
    pushAction({
      type: "slide-delete",
      description: `Deleted "${taskToDelete.data.label || "Untitled Task"}"`,
      undo: () => {
        // Cancel the deletion timeout
        clearTimeout(timeoutId);
        // Restore the task
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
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
      redo: () => {
        setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));
      },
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
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Keyboard navigation and shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }
      
      // History shortcuts (check first as they're universal)
      // Undo (Cmd+Z)
      if (matchesShortcut(e, SHORTCUTS.HISTORY.UNDO)) {
        e.preventDefault();
        undo();
        return;
      }
      
      // Redo (Cmd+Shift+Z)
      if (matchesShortcut(e, SHORTCUTS.HISTORY.REDO)) {
        e.preventDefault();
        redo();
        return;
      }
      
      // Check more specific shortcuts first (with modifiers)
      
      // Slide move shortcuts (Ctrl+Shift+Arrow)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.MOVE_LEFT)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          const currentIndex = tasks.findIndex(t => t.id === currentTask.id);
          if (currentIndex > 0) {
            moveTask(currentTask.id, "left");
          }
        }
        return;
      }
      
      if (matchesShortcut(e, SHORTCUTS.SLIDE.MOVE_RIGHT)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          const currentIndex = tasks.findIndex(t => t.id === currentTask.id);
          if (currentIndex < tasks.length - 1) {
            moveTask(currentTask.id, "right");
          }
        }
        return;
      }
      
      // Delete shortcut (Shift + Backspace)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.DELETE)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          softDeleteTask(currentTask.id);
        }
        return;
      }
      
      // Duplicate shortcut (Cmd+D)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.DUPLICATE)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          duplicateTask(currentTask.id);
        }
        return;
      }
      
      // Navigation shortcuts (plain arrows - no modifiers)
      if (e.key === "ArrowLeft" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        goToPrevious();
        return;
      }
      
      if (e.key === "ArrowRight" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        goToNext();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToPrevious, goToNext, getCurrentTask, moveTask, tasks, softDeleteTask, duplicateTask]);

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

  // Paste media to current slide
  const handlePasteToCurrentSlide = useCallback(() => {
    const currentTask = getCurrentTask();
    if (!currentTask) {
      toast.error("Select a task slide to paste media");
      return;
    }
    
    if (!hasClipboardMedia()) {
      showEmptyClipboardToast();
      return;
    }
    
    const clipboardItems = getClipboardMedia();
    if (!clipboardItems || clipboardItems.length === 0) {
      showEmptyClipboardToast();
      return;
    }
    
    const existingMedia = currentTask.data.mediaItems || [];
    const newMedia = clipboardItems as MediaItem[];
    const updatedMedia = [...existingMedia, ...newMedia];
    
    updateTask(currentTask.id, { mediaItems: updatedMedia });
    toast.success(`Pasted ${newMedia.length} item${newMedia.length > 1 ? "s" : ""}`);
  }, [getCurrentTask, updateTask]);

  // Exit focus mode button handler
  const handleExitFocusMode = useCallback(() => {
    focusMode?.setFocusMode(false);
  }, [focusMode]);

  // Get current task for context menu actions
  const currentTask = getCurrentTask();
  const currentTaskIndex = currentTask ? tasks.findIndex(t => t.id === currentTask.id) : -1;
  const canMoveCurrentLeft = currentTaskIndex > 0;
  const canMoveCurrentRight = currentTaskIndex >= 0 && currentTaskIndex < tasks.length - 1;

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

        {/* Bottom Navigation Skeleton - Floating Pill */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-2 py-1.5 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10">
          <Skeleton className="size-8 rounded-full bg-white/10" />
          <div className="flex gap-2.5 px-2">
            <Skeleton className="size-2.5 rounded-full bg-white/20" />
            <Skeleton className="size-2.5 rounded-full bg-white/10" />
            <Skeleton className="size-2.5 rounded-full bg-white/10" />
          </div>
          <Skeleton className="size-8 rounded-full bg-white/10" />
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div ref={containerRef} className="absolute inset-0 flex flex-col overflow-hidden bg-black">
        {/* Exit focus mode button */}
        {isFocusMode && (
          <div className="absolute top-4 right-4 z-50">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExitFocusMode}
                    className="bg-neutral-900/80 border-neutral-700 hover:bg-neutral-800 text-white cursor-pointer"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} className="mr-1.5" />
                    Exit Focus Mode
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>Exit focus mode</span>
                  <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.FOCUS_MODE)}</span>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
        
        {/* Intro slide with add task divider */}
        <div className={`flex-1 overflow-hidden py-12 ${isFocusMode ? 'flex items-center justify-center' : ''}`}>
          <div className={`flex h-full justify-center px-6 ${isFocusMode ? 'max-h-[85vh]' : ''}`}>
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

        {/* Bottom Navigation - Floating Pill - hidden in focus mode */}
        <div 
          className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg transition-all duration-300 ease-in-out"
        >
          <div className="flex items-center gap-2.5">
            <div className="size-2.5 rounded-full bg-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div 
          ref={containerRef} 
          className="absolute inset-0 flex flex-col overflow-hidden bg-neutral-700"
          onContextMenu={handleMainContextMenuOpen}
        >
          {/* Exit focus mode button */}
          {isFocusMode && (
            <div className="absolute top-4 right-4 z-50">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExitFocusMode}
                      className="bg-neutral-900/80 border-neutral-700 hover:bg-neutral-800 text-white cursor-pointer"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} className="mr-1.5" />
                      Exit Focus Mode
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Exit focus mode</span>
                    <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.FOCUS_MODE)}</span>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
          
          {/* Embla Carousel Container */}
          <div 
            className="flex-1 overflow-hidden py-12 w-full" 
            ref={emblaRef}
          >
            <div className={`flex h-full w-full pl-[2.5%] ${isFocusMode ? 'max-h-[85vh] mx-auto' : ''}`}>
              {/* Intro Slide */}
              <div 
                className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== 0 ? 'cursor-pointer' : ''}`}
                onClick={() => activeStep !== 0 && scrollTo(0)}
              >
                <div
                  ref={(el) => {
                    if (el) slidesRef.current[0] = el;
                  }}
                  className={`h-full transition-opacity duration-300 shadow-md rounded-lg ${activeStep !== 0 ? 'opacity-40' : 'opacity-100'}`}
                >
                  <IntroSlide study={study} totalTasks={tasks.length} onUpdate={onUpdate} />
                </div>
                {/* Divider after intro - positioned at right edge */}
                <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                  <AddStepDivider position={0} onAddStep={addStep} orientation="vertical" />
                </div>
              </div>
              
              {/* Task Slides with dividers */}
              <AnimatePresence mode="popLayout">
                {tasks.map((task, index) => (
                  <motion.div 
                    key={task.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, x: 50 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: -50 }}
                    transition={{
                      layout: { type: "spring", stiffness: 300, damping: 30 },
                      opacity: { duration: 0.2 },
                      scale: { duration: 0.2 },
                    }}
                    className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== index + 1 ? 'cursor-pointer' : ''}`}
                    onClick={() => activeStep !== index + 1 && scrollTo(index + 1)}
                  >
                    <div
                      ref={(el) => {
                        if (el) slidesRef.current[index + 1] = el;
                      }}
                      className={`h-full transition-opacity duration-300 shadow-md rounded-lg ${activeStep !== index + 1 ? 'opacity-40' : 'opacity-100'}`}
                    >
                      <TaskSlide
                        task={task}
                        studyId={study.id}
                        onDelete={() => softDeleteTask(task.id)}
                        onDuplicate={() => duplicateTask(task.id)}
                        onUpdateTask={(updates) => updateTask(task.id, updates)}
                        onMoveLeft={index > 0 ? () => moveTask(task.id, "left") : undefined}
                        onMoveRight={index < tasks.length - 1 ? () => moveTask(task.id, "right") : undefined}
                        canMoveLeft={index > 0}
                        canMoveRight={index < tasks.length - 1}
                        showEditor={true}
                        isActive={activeStep === index + 1}
                        onMediaContextMenuOpen={handleMediaContextMenuOpen}
                        closeMediaContextMenu={mediaMenuKey}
                        onMediaContextMenuClosed={handleMediaContextMenuClosed}
                      />
                    </div>
                    {/* Divider after each task - positioned at right edge */}
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                      <AddStepDivider position={index + 1} onAddStep={addStep} orientation="vertical" />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              {/* Spacer at end for last slide centering */}
              <div className="flex-[0_0_2.5%] min-w-0" />
            </div>
          </div>

          {/* Bottom Navigation - Floating Pill - hidden in focus mode */}
          <div 
            className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-2 py-1.5 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg transition-all duration-300 ease-in-out"
          >
            {/* Previous Button */}
            <button
              onClick={goToPrevious}
              disabled={!canScrollPrev}
              className={`flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer ${
                canScrollPrev
                  ? "text-white/70 hover:text-white hover:bg-white/10"
                  : "text-white/20 cursor-not-allowed"
              }`}
            >
              <ChevronLeft className="size-5" />
            </button>

            {/* Dot Navigation */}
            <motion.div
              className="flex items-center gap-2.5 px-2 overflow-visible"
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
              className={`flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer ${
                canScrollNext
                  ? "text-white/70 hover:text-white hover:bg-white/10"
                  : "text-white/20 cursor-not-allowed"
              }`}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      </ContextMenuTrigger>
      
      {/* Context Menu */}
      <ContextMenuContent className="w-56">
        <ContextMenuItem onClick={goToPrevious} disabled={!canScrollPrev} className="cursor-pointer">
          Previous slide
          <ContextMenuShortcut>←</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onClick={goToNext} disabled={!canScrollNext} className="cursor-pointer">
          Next slide
          <ContextMenuShortcut>→</ContextMenuShortcut>
        </ContextMenuItem>
        
        {currentTask && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem 
              onClick={() => moveTask(currentTask.id, "left")} 
              disabled={!canMoveCurrentLeft}
              className="cursor-pointer"
            >
              Move slide left
              <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.MOVE_LEFT)}</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem 
              onClick={() => moveTask(currentTask.id, "right")} 
              disabled={!canMoveCurrentRight}
              className="cursor-pointer"
            >
              Move slide right
              <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.MOVE_RIGHT)}</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem 
              onClick={() => duplicateTask(currentTask.id)}
              className="cursor-pointer"
            >
              Duplicate slide
              <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.DUPLICATE)}</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem 
              onClick={() => softDeleteTask(currentTask.id)}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              Delete slide
              <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.DELETE)}</ContextMenuShortcut>
            </ContextMenuItem>
          </>
        )}
        
        <ContextMenuSeparator />
        <ContextMenuItem 
          onClick={handlePasteToCurrentSlide}
          disabled={activeStep === 0}
          className="cursor-pointer"
        >
          Paste
          <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem 
          onClick={() => focusMode?.toggleFocusMode()}
          className="cursor-pointer"
        >
          {isFocusMode ? "Exit focus mode" : "Enter focus mode"}
          <ContextMenuShortcut>{getShortcutText(SHORTCUTS.FOCUS_MODE)}</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
