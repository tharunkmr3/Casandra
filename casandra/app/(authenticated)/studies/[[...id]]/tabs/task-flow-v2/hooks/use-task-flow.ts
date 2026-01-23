"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { toast } from "sonner";
import { api, type Study, type TaskFlowNode as ApiTaskFlowNode } from "@/lib/api";
import { pushAction } from "@/lib/task-flow-history";
import type { TaskFlowNode, MediaItem } from "../types";

interface PendingDeletion {
  task: TaskFlowNode;
  position: number;
  timeoutId: NodeJS.Timeout;
}

export function useTaskFlow(study: Study, onUpdate: () => void) {
  const [tasks, setTasks] = useState<TaskFlowNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [pendingDeletions, setPendingDeletions] = useState<Map<string, PendingDeletion>>(new Map());

  // Embla Carousel setup
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "center",
    containScroll: "trimSnaps",
    slidesToScroll: 1,
    startIndex: 0,
  });

  // Scroll state
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  // Sync Embla with activeStep
  useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => {
      setActiveStep(emblaApi.selectedScrollSnap());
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

  // Navigation
  const goToPrevious = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const goToNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback((index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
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

  // Get current task
  const getCurrentTask = useCallback(() => {
    if (activeStep === 0) return null;
    return tasks[activeStep - 1];
  }, [activeStep, tasks]);

  // Move task in position
  const moveTask = useCallback(async (taskId: string, direction: "left" | "right") => {
    const currentIndex = tasks.findIndex(t => t.id === taskId);
    if (currentIndex === -1) return;

    const newIndex = direction === "left" ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= tasks.length) return;

    const newTasks = [...tasks];
    const [movedTask] = newTasks.splice(currentIndex, 1);
    newTasks.splice(newIndex, 0, movedTask);

    const updatedTasks = newTasks.map((task, index) => ({
      ...task,
      position: { ...task.position, x: index * 420 + 250 }
    }));

    setTasks(updatedTasks);
    scrollTo(newIndex + 1);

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
        type: "media",
        layout: "split",
        mediaType: "media",
        questions: [],
      },
    };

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

    pushAction({
      type: "slide-add",
      description: "Added new slide",
      undo: () => setTasks(previousTasks),
      redo: () => {
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          newTasks.splice(position, 0, newTask);
          return newTasks;
        });
      },
    });

    setTimeout(() => scrollTo(position + 1), 100);
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Duplicate task
  const duplicateTask = useCallback(async (taskId: string) => {
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return;

    const taskToDuplicate = tasks[taskIndex];
    const newNodeId = `node-${Date.now()}`;
    const insertPosition = taskIndex + 1;

    let xPos: number;
    if (insertPosition >= tasks.length) {
      xPos = taskToDuplicate.position.x + 420;
    } else {
      const nextTask = tasks[insertPosition];
      xPos = (taskToDuplicate.position.x + nextTask.position.x) / 2;
    }

    const duplicatedTask: TaskFlowNode = {
      id: newNodeId,
      type: "flowNode",
      position: { x: xPos, y: taskToDuplicate.position.y },
      data: {
        ...JSON.parse(JSON.stringify(taskToDuplicate.data)),
        label: `${taskToDuplicate.data.label || "Task"} (Copy)`,
      },
    };

    if (duplicatedTask.data.mediaItems) {
      duplicatedTask.data.mediaItems = duplicatedTask.data.mediaItems.map((item, i) => ({
        ...item,
        id: `media-${Date.now()}-${i}`,
      }));
    }

    if (duplicatedTask.data.questions) {
      duplicatedTask.data.questions = duplicatedTask.data.questions.map((q, i) => ({
        ...q,
        id: `q-${Date.now()}-${i}`,
      }));
    }

    const previousTasks = [...tasks];

    setTasks((prevTasks) => {
      const newTasks = [...prevTasks];
      newTasks.splice(insertPosition, 0, duplicatedTask);
      return newTasks;
    });

    try {
      const response = await api.getTaskFlow(study.id);
      if (response.success && response.data) {
        const updatedNodes = [...response.data.nodes];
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

    pushAction({
      type: "slide-duplicate",
      description: `Duplicated "${taskToDuplicate.data.label || "Untitled Task"}"`,
      undo: () => setTasks(previousTasks),
      redo: () => {
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          newTasks.splice(insertPosition, 0, duplicatedTask);
          return newTasks;
        });
      },
    });

    setTimeout(() => scrollTo(insertPosition + 1), 100);
    toast.success(`"${taskToDuplicate.data.label || "Untitled Task"}" duplicated`);
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Soft delete task (with undo capability)
  const softDeleteTask = useCallback((taskId: string) => {
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return;

    const taskToDelete = tasks[taskIndex];
    const isLastSlide = taskIndex === tasks.length - 1;

    setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));

    if (isLastSlide) {
      const newLastIndex = tasks.length - 1;
      setTimeout(() => scrollTo(newLastIndex), 100);
    }

    const timeoutId = setTimeout(async () => {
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

      setPendingDeletions((prev) => {
        const next = new Map(prev);
        next.delete(taskId);
        return next;
      });
    }, 5000);

    setPendingDeletions((prev) => {
      const next = new Map(prev);
      next.set(taskId, { task: taskToDelete, position: taskIndex, timeoutId });
      return next;
    });

    pushAction({
      type: "slide-delete",
      description: `Deleted "${taskToDelete.data.label || "Untitled Task"}"`,
      undo: () => {
        clearTimeout(timeoutId);
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          const insertAt = Math.min(taskIndex, newTasks.length);
          newTasks.splice(insertAt, 0, taskToDelete);
          return newTasks;
        });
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

    toast.message(`"${taskToDelete.data.label || "Untitled Task"}" deleted`, {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          clearTimeout(timeoutId);
          setTasks((prevTasks) => {
            const newTasks = [...prevTasks];
            const insertAt = Math.min(taskIndex, newTasks.length);
            newTasks.splice(insertAt, 0, taskToDelete);
            return newTasks;
          });
          setPendingDeletions((prev) => {
            const next = new Map(prev);
            next.delete(taskId);
            return next;
          });
        },
      },
    });
  }, [tasks, study.id, onUpdate, scrollTo]);

  // Update task data
  const updateTask = useCallback(async (taskId: string, updates: Partial<TaskFlowNode["data"]>) => {
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId
          ? { ...task, data: { ...task.data, ...updates } }
          : task
      )
    );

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

  return {
    tasks,
    isLoading,
    activeStep,
    emblaRef,
    canScrollPrev,
    canScrollNext,
    goToPrevious,
    goToNext,
    scrollTo,
    getCurrentTask,
    moveTask,
    addStep,
    duplicateTask,
    softDeleteTask,
    updateTask,
  };
}
