"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  useReactFlow,
  ReactFlowProvider,
  SelectionMode,
  type Node,
  type Edge,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type NodeTypes,
  type Viewport,
  BackgroundVariant,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Note01Icon,
  Image01Icon,
  PlayIcon,
  Delete02Icon,
  Cancel01Icon,
  Loading03Icon,
  Tick02Icon,
  Cancel02Icon,
  Copy01Icon,
  ClipboardIcon,
  Copy02Icon,
  CurvyRightDirectionIcon,
  InputCursorTextIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api, type Study } from "@/lib/api";
import { memo } from "react";
import { Handle, Position } from "@xyflow/react";

interface TaskFlowTabProps {
  study: Study;
  onUpdate: () => void;
}

type ContentType = "questionnaire" | "media" | "prototype";

interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
}

interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface FlowNodeData {
  label: string;
  type: ContentType;
  description?: string;
  instructions?: string;
  mediaItems?: MediaItem[];
  prototypeUrl?: string;
  questions?: TaskQuestion[];
}

const contentTypes: { value: ContentType; label: string; description: string; icon: typeof Note01Icon; emptyText: string; shortcut: string }[] = [
  {
    value: "questionnaire",
    label: "Questionnaire",
    description: "Group of questions",
    icon: InputCursorTextIcon,
    emptyText: "Click to add questionnaire",
    shortcut: "Q",
  },
  {
    value: "media",
    label: "Media",
    description: "Images and videos for feedback",
    icon: Image01Icon,
    emptyText: "Click to add media",
    shortcut: "M",
  },
  {
    value: "prototype",
    label: "Prototype",
    description: "Figma prototype with click recording",
    icon: CurvyRightDirectionIcon,
    emptyText: "Click to add Figma URL",
    shortcut: "P",
  },
];

// Flow Node Data with callbacks
type FlowNodeDataWithCallbacks = FlowNodeData & {
  onAddBefore?: (nodeId: string, event: React.MouseEvent) => void;
  onAddAfter?: (nodeId: string, event: React.MouseEvent) => void;
  isSelected?: boolean;
};

// Check if node has content
const hasNodeContent = (data: FlowNodeData): boolean => {
  if (data.type === "media") {
    return (data.mediaItems?.length || 0) > 0;
  }
  if (data.type === "questionnaire") {
    return (data.questions?.length || 0) > 0;
  }
  if (data.type === "prototype") {
    return !!data.prototypeUrl;
  }
  // Fallback - consider it has content if label is not default
  return data.label !== contentTypes.find(t => t.value === data.type)?.label;
};

// Check if URL is a video
const isVideoUrl = (url: string): boolean => {
  const videoExtensions = ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.ogg', '.m4v'];
  const lowerUrl = url.toLowerCase();
  return videoExtensions.some(ext => lowerUrl.includes(ext)) || 
         lowerUrl.includes('youtube.com') || 
         lowerUrl.includes('youtu.be') ||
         lowerUrl.includes('vimeo.com');
};

// Extract YouTube video ID from URL
const getYouTubeVideoId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
};

// Get YouTube thumbnail URL
const getYouTubeThumbnail = (url: string): string | null => {
  const videoId = getYouTubeVideoId(url);
  if (videoId) {
    return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  }
  return null;
};

// Get video thumbnail based on URL type
const getVideoThumbnail = (url: string): string | null => {
  // YouTube
  const ytThumbnail = getYouTubeThumbnail(url);
  if (ytThumbnail) return ytThumbnail;
  
  // For Vimeo, we'd need an API call, so return null for now
  // Direct video files don't have thumbnails
  return null;
};

// Block dimensions - increased height for bigger thumbnails
const BLOCK_WIDTH = 300;
const BLOCK_HEIGHT = 330; // Increased by 50% from 220

// Custom Flow Node Component - uniform size design
const FlowNode = memo(({ data, id }: { data: FlowNodeDataWithCallbacks; id: string }) => {
  const [isHovered, setIsHovered] = useState(false);
  const typeConfig = contentTypes.find((t) => t.value === data.type);
  const Icon = typeConfig?.icon || Note01Icon;
  const mediaItems = data.mediaItems || [];
  const hasMediaItems = mediaItems.length > 0;
  const questionCount = data.questions?.length || 0;
  const isEmpty = !hasNodeContent(data);
  
  // Get first media item for thumbnail
  const firstMedia = mediaItems[0];
  
  // Check if prototype has URL
  const hasPrototype = data.type === "prototype" && data.prototypeUrl;
  
  // Check if questionnaire has questions
  const hasQuestionnaire = data.type === "questionnaire" && questionCount > 0;

  return (
    <div 
      className="relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Invisible hover extension to include plus button areas */}
      <div className="absolute -inset-x-14 inset-y-0 pointer-events-auto" />
      
      {/* Block Type Label - Outside on top left */}
      <div className="absolute -top-6 left-0 flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
        <HugeiconsIcon icon={Icon} size={12} strokeWidth={1.5} />
        <span className="text-[10px] font-medium uppercase tracking-wide">{typeConfig?.label}</span>
      </div>
      
      {/* Left Plus Button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          data.onAddBefore?.(id, e);
        }}
        className={cn(
          "absolute -left-14 top-1/2 -translate-y-1/2 z-10",
          "size-8 rounded-full border-[0.5px] border-border bg-background shadow-md",
          "flex items-center justify-center cursor-pointer",
          "hover:bg-primary hover:text-primary-foreground hover:border-primary",
          "transition-all duration-200",
          isHovered ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
        )}
      >
        <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
      </button>

      {/* Right Plus Button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          data.onAddAfter?.(id, e);
        }}
        className={cn(
          "absolute -right-14 top-1/2 -translate-y-1/2 z-10",
          "size-8 rounded-full border-[0.5px] border-border bg-background shadow-md",
          "flex items-center justify-center cursor-pointer",
          "hover:bg-primary hover:text-primary-foreground hover:border-primary",
          "transition-all duration-200",
          isHovered ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
        )}
      >
        <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
      </button>

      {/* Node Card - Uniform Size Design */}
      <div 
        className={cn(
          "rounded-xl overflow-hidden transition-all",
          "bg-neutral-100 dark:bg-neutral-900 border-[0.5px]",
        data.isSelected 
            ? "border-blue-500 ring-2 ring-blue-500/20" 
            : "border-neutral-300 dark:border-neutral-700"
        )}
        style={{ width: BLOCK_WIDTH, height: BLOCK_HEIGHT }}
      >
        <Handle type="target" position={Position.Left} className="bg-neutral-400 dark:bg-neutral-600! w-2! h-2!" />
        
        {/* Content area - full block */}
        <div className="w-full h-full flex flex-col">
        {/* Media thumbnail preview */}
          {hasMediaItems && (
            <div className="relative flex-1 bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              {firstMedia.type === "video" ? (
                <>
                  {/* Show thumbnail for videos - use thumbnail if available, otherwise show video frame or placeholder */}
                  {firstMedia.thumbnail && firstMedia.thumbnail.startsWith("http") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={firstMedia.thumbnail}
                      alt={data.label}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // Hide the broken image and show placeholder
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : firstMedia.url && !firstMedia.url.includes("youtube") && !firstMedia.url.includes("vimeo") ? (
                    // For direct video files, try to show a frame
                    <video
                      src={firstMedia.url}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                      onLoadedData={(e) => {
                        // Seek to first frame to show thumbnail
                        e.currentTarget.currentTime = 0.1;
                      }}
                    />
                  ) : (
                    // Fallback placeholder for videos without thumbnails
                    <div className="w-full h-full flex items-center justify-center bg-neutral-300 dark:bg-neutral-700" />
                  )}
                  {/* Play icon overlay */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="size-12 rounded-full bg-black/60 flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={24} className="text-white ml-0.5" />
                    </div>
                  </div>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={firstMedia.thumbnail || firstMedia.url}
                  alt={data.label}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23374151' width='100' height='100'/%3E%3C/svg%3E";
                  }}
                />
              )}
              {/* Media count badge */}
              {mediaItems.length > 1 && (
                <div className="absolute top-2 right-2 px-2 py-1 rounded bg-black/60 text-white text-[10px] font-medium">
                  +{mediaItems.length - 1} more
                </div>
              )}
            </div>
          )}
        
          {/* Prototype preview */}
          {hasPrototype && (
            <div className="relative flex-1 bg-linear-to-br from-purple-500/10 to-purple-600/20 dark:from-purple-500/20 dark:to-purple-600/30 overflow-hidden flex flex-col items-center justify-center gap-2">
              <div className="size-14 rounded-xl bg-purple-500/20 flex items-center justify-center">
                <HugeiconsIcon icon={CurvyRightDirectionIcon} size={28} className="text-purple-500 dark:text-purple-400" />
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium">Figma Prototype</span>
              <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-purple-500 text-white text-[10px] font-medium">
                Figma
              </div>
            </div>
          )}
          
          {/* Questionnaire preview */}
          {hasQuestionnaire && (
            <div className="relative flex-1 bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/survey.jpg"
                alt="Survey"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          
          {/* Empty state - when no content (simplified - just show empty text) */}
          {isEmpty && (
            <div className="flex-1 flex items-center justify-center text-neutral-400 dark:text-neutral-500">
              <span className="text-xs">{typeConfig?.emptyText}</span>
            </div>
          )}
          
          {/* Bottom section with task name, instructions, and counts */}
          {!isEmpty && (
            <div className="px-3 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 mt-auto space-y-1.5">
              {/* Task name */}
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-200 truncate block">
                {data.label}
              </span>
              
              {/* Instructions - max 3 lines */}
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-3">
                {data.instructions || "No instructions added for users on this task"}
              </p>
              
              {/* Counts - aligned left */}
              <div className="flex items-center gap-2">
                {mediaItems.length > 0 && (
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                    {mediaItems.length} {mediaItems.length === 1 ? "item" : "items"}
                  </span>
                )}
                {questionCount > 0 && (
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                    {questionCount} {questionCount === 1 ? "Question" : "Questions"}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        
        <Handle type="source" position={Position.Right} className="bg-neutral-400 dark:bg-neutral-600! w-2! h-2!" />
      </div>
    </div>
  );
});

FlowNode.displayName = "FlowNode";

// Start Node Data with callback
type StartNodeData = {
  onAddAfter?: (nodeId: string, event: React.MouseEvent) => void;
};

// Start Node Component
const StartNode = memo(({ id, data }: { id: string; data: StartNodeData }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div 
      className="relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Invisible hover extension */}
      <div className="absolute -inset-x-4 -right-12 inset-y-0 pointer-events-auto" />
      
    <div className="px-4 py-2 rounded-full border-[0.5px] bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400 font-medium text-sm">
      Start
      <Handle type="source" position={Position.Right} className="bg-green-500! w-3! h-3!" />
      </div>
      
      {/* Plus Button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          data.onAddAfter?.(id, e);
        }}
        className={cn(
          "absolute -right-10 top-1/2 -translate-y-1/2 z-10",
          "size-6 rounded-full border-[0.5px] border-border bg-background shadow-md",
          "flex items-center justify-center cursor-pointer",
          "hover:bg-primary hover:text-primary-foreground hover:border-primary",
          "transition-all duration-200",
          isHovered ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
        )}
      >
        <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
      </button>
    </div>
  );
});

StartNode.displayName = "StartNode";

// End Node Data with callback
type EndNodeData = {
  onAddBefore?: (nodeId: string, event: React.MouseEvent) => void;
};

// End Node Component
const EndNode = memo(({ id, data }: { id: string; data: EndNodeData }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div 
      className="relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Invisible hover extension */}
      <div className="absolute -left-12 -inset-x-4 inset-y-0 pointer-events-auto" />
      
      {/* Plus Button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          data.onAddBefore?.(id, e);
        }}
        className={cn(
          "absolute -left-10 top-1/2 -translate-y-1/2 z-10",
          "size-6 rounded-full border-[0.5px] border-border bg-background shadow-md",
          "flex items-center justify-center cursor-pointer",
          "hover:bg-primary hover:text-primary-foreground hover:border-primary",
          "transition-all duration-200",
          isHovered ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
        )}
      >
        <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
      </button>
      
    <div className="px-4 py-2 rounded-full border-[0.5px] bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400 font-medium text-sm">
      <Handle type="target" position={Position.Left} className="bg-red-500! w-3! h-3!" />
      End
      </div>
    </div>
  );
});

EndNode.displayName = "EndNode";

const nodeTypes: NodeTypes = {
  flowNode: FlowNode,
  startNode: StartNode,
  endNode: EndNode,
};

const initialNodes: Node[] = [
  {
    id: "start",
    type: "startNode",
    position: { x: 50, y: 200 },
    data: {},
  },
  {
    id: "end",
    type: "endNode",
    position: { x: 600, y: 200 },
    data: {},
  },
];

const initialEdges: Edge[] = [];

// Wrapper component to provide ReactFlow context
export function TaskFlowTab(props: TaskFlowTabProps) {
  return (
    <ReactFlowProvider>
      <TaskFlowTabInner {...props} />
    </ReactFlowProvider>
  );
}

function TaskFlowTabInner({ study }: TaskFlowTabProps) {
  const { screenToFlowPosition, setViewport } = useReactFlow();
  
  // Viewport persistence key
  const viewportKey = `task-flow-viewport-${study.id}`;
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [showNodeEditor, setShowNodeEditor] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  
  // Insert position state for adding blocks before/after
  const [insertPosition, setInsertPosition] = useState<{ nodeId: string; position: "before" | "after" } | null>(null);
  
  // Menu position for inline dropdown
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  
  // Canvas click position for adding new nodes
  const [canvasClickPosition, setCanvasClickPosition] = useState<{ x: number; y: number } | null>(null);
  
  // Selected menu item index for keyboard navigation
  const [selectedMenuIndex, setSelectedMenuIndex] = useState(0);
  
  // Context menu state for nodes
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  
  // Canvas context menu state
  const [canvasContextMenu, setCanvasContextMenu] = useState<{ x: number; y: number; flowPosition: { x: number; y: number } } | null>(null);
  
  // Submenu hover state for "New Block"
  const [showNewBlockSubmenu, setShowNewBlockSubmenu] = useState(false);
  
  // Clipboard for copy/paste
  const [clipboard, setClipboard] = useState<Node | null>(null);
  
  // Node editor state
  const [editLabel, setEditLabel] = useState("");
  const [editInstructions, setEditInstructions] = useState("");
  const [editQuestions, setEditQuestions] = useState<TaskQuestion[]>([]);
  const [editMediaItems, setEditMediaItems] = useState<MediaItem[]>([]);
  const [editPrototypeUrl, setEditPrototypeUrl] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const viewportSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasLoadedRef = useRef(false);
  const isInitialLoadRef = useRef(true);
  const viewportLoadedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Menu dimensions for bounds calculation
  const MENU_WIDTH = 208; // w-52 = 13rem = 208px
  const MENU_HEIGHT = 300; // approximate height (smaller now)

  // Load flow data on mount
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    const loadFlow = async () => {
      try {
        const response = await api.getTaskFlow(study.id);
        if (response.success && response.data) {
          const { nodes: savedNodes, edges: savedEdges } = response.data;
          
          if (savedNodes && savedNodes.length > 0) {
            // Check if start and end nodes are saved
            const savedStartNode = savedNodes.find(n => n.id === "start");
            const savedEndNode = savedNodes.find(n => n.id === "end");
            const flowNodes = savedNodes.filter(n => n.id !== "start" && n.id !== "end");
            
            // Build nodes array with saved positions for start/end
            const allNodes: Node[] = [
              savedStartNode || initialNodes[0],
              ...flowNodes.map(n => ({
                ...n,
                type: n.type || "flowNode",
              })),
              savedEndNode || initialNodes[1],
            ];
            
            setNodes(allNodes);
          } else {
            // No saved nodes, use initial nodes
            setNodes(initialNodes);
          }
          
          setEdges(savedEdges || []);
        }
      } catch (error) {
        console.error("Failed to load flow:", error);
      } finally {
        setIsLoading(false);
        
        // Load saved viewport after flow loads
        setTimeout(() => {
          try {
            const savedViewport = localStorage.getItem(viewportKey);
            if (savedViewport) {
              const viewport = JSON.parse(savedViewport) as Viewport;
              setViewport(viewport, { duration: 0 });
            }
          } catch {
            // Ignore viewport load errors
          }
          viewportLoadedRef.current = true;
        }, 100);
        
        // Delay setting initial load to false to prevent immediate save
        setTimeout(() => {
          isInitialLoadRef.current = false;
        }, 500);
      }
    };

    loadFlow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [study.id, viewportKey]);

  // Auto-save effect
  useEffect(() => {
    // Don't save during initial load
    if (isInitialLoadRef.current || isLoading) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(() => {
      handleAutoSave();
    }, 1500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges, isLoading]);

  const handleAutoSave = async () => {
    setIsSaving(true);
    try {
      const response = await api.saveTaskFlow(study.id, {
        nodes: nodes as import("@/lib/api").TaskFlowNode[],
        edges: edges as import("@/lib/api").TaskFlowEdge[],
      });
      
      if (response.success) {
        setLastSaved(new Date());
      }
    } catch (error) {
      console.error("Failed to save:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const onNodesChange: OnNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const onConnect: OnConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    []
  );

  // Handle viewport changes - debounced save to localStorage
  const handleViewportChange = useCallback((viewport: Viewport) => {
    if (!viewportLoadedRef.current) return;
    
    if (viewportSaveTimeoutRef.current) {
      clearTimeout(viewportSaveTimeoutRef.current);
    }
    
    viewportSaveTimeoutRef.current = setTimeout(() => {
      localStorage.setItem(viewportKey, JSON.stringify(viewport));
    }, 300);
  }, [viewportKey]);

  const handleNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.type === "flowNode") {
      const nodeData = node.data as unknown as FlowNodeData;
      setSelectedNode(node);
      setEditLabel(nodeData.label || "");
      setEditInstructions(nodeData.instructions || "");
      setEditQuestions(nodeData.questions || []);
      setEditMediaItems(nodeData.mediaItems || []);
      setEditPrototypeUrl(nodeData.prototypeUrl || "");
      setNewMediaUrl("");
      setShowNodeEditor(true);
    }
  }, []);

  // Calculate menu position within bounds
  const calculateMenuPosition = useCallback((clickX: number, clickY: number) => {
    const container = containerRef.current;
    if (!container) return { x: clickX, y: clickY };
    
    const containerRect = container.getBoundingClientRect();
    const padding = 16; // padding from edges
    
    let x = clickX;
    let y = clickY;
    
    // Check right boundary
    if (x + MENU_WIDTH > containerRect.right - padding) {
      x = containerRect.right - MENU_WIDTH - padding;
    }
    
    // Check left boundary
    if (x < containerRect.left + padding) {
      x = containerRect.left + padding;
    }
    
    // Check bottom boundary
    if (y + MENU_HEIGHT > containerRect.bottom - padding) {
      y = containerRect.bottom - MENU_HEIGHT - padding;
    }
    
    // Check top boundary
    if (y < containerRect.top + padding) {
      y = containerRect.top + padding;
    }
    
    return { x, y };
  }, []);

  // Handle canvas double-click to add node at position
  const handlePaneClick = useCallback((event: React.MouseEvent) => {
    // Only trigger on double click
    if (event.detail !== 2) return;
    
    // Store screen coordinates for later conversion
    setCanvasClickPosition({
      x: event.clientX,
      y: event.clientY,
    });
    
    // Open menu at click position (bounded)
    const pos = calculateMenuPosition(event.clientX, event.clientY);
    setMenuPosition(pos);
    setInsertPosition(null); // No insert position, adding new
    setShowAddMenu(true);
  }, [calculateMenuPosition]);

  // Handlers for plus button clicks
  const handleAddBefore = useCallback((nodeId: string, event: React.MouseEvent) => {
    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();
    // Position menu right below the button, slightly to the left
    const pos = calculateMenuPosition(rect.left + rect.width / 2, rect.bottom + 4);
    setMenuPosition(pos);
    setInsertPosition({ nodeId, position: "before" });
    setShowAddMenu(true);
  }, [calculateMenuPosition]);

  const handleAddAfter = useCallback((nodeId: string, event: React.MouseEvent) => {
    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();
    // Position menu right below the button, slightly to the left  
    const pos = calculateMenuPosition(rect.left + rect.width / 2, rect.bottom + 4);
    setMenuPosition(pos);
    setInsertPosition({ nodeId, position: "after" });
    setShowAddMenu(true);
  }, [calculateMenuPosition]);

  const handleAddNode = useCallback((type: ContentType) => {
    const newNodeId = `node-${Date.now()}`;
    
    if (insertPosition) {
      // Insert before or after a specific node
      const { nodeId, position } = insertPosition;
      const referenceNode = nodes.find(n => n.id === nodeId);
      
      if (!referenceNode) {
        setShowAddMenu(false);
        setInsertPosition(null);
        setMenuPosition(null);
        return;
      }

      const xOffset = position === "before" ? -420 : 420;
      const newNode: Node = {
        id: newNodeId,
        type: "flowNode",
        position: { 
          x: referenceNode.position.x + xOffset, 
          y: referenceNode.position.y 
        },
        data: {
          label: "Untitled Task",
          type,
          questions: [],
        },
      };

      // Find edges connected to the reference node
      const incomingEdge = edges.find(e => e.target === nodeId);
      const outgoingEdge = edges.find(e => e.source === nodeId);

      setNodes((nds) => {
        // Shift nodes to make room
        const shiftAmount = 420;
        const updatedNodes = nds.map((n) => {
          if (position === "before") {
            // Shift reference node and all nodes after it to the right
            if (n.position.x >= referenceNode.position.x && n.id !== "start") {
              return { ...n, position: { ...n.position, x: n.position.x + shiftAmount } };
            }
          } else {
            // Shift all nodes after reference node to the right
            if (n.position.x > referenceNode.position.x && n.id !== "start") {
              return { ...n, position: { ...n.position, x: n.position.x + shiftAmount } };
            }
          }
          return n;
        });
        
        // Insert the new node
        const insertIndex = updatedNodes.findIndex(n => n.id === nodeId);
        if (position === "before") {
          updatedNodes.splice(insertIndex, 0, newNode);
        } else {
          updatedNodes.splice(insertIndex + 1, 0, newNode);
        }
        
        return updatedNodes;
      });

      setEdges((eds) => {
        let newEdges = [...eds];
        
        if (position === "before" && incomingEdge) {
          // Remove edge coming into reference node
          newEdges = newEdges.filter(e => e.id !== incomingEdge.id);
          // Add edge from previous node to new node
          newEdges.push({ 
            id: `e-${incomingEdge.source}-${newNodeId}`, 
            source: incomingEdge.source, 
            target: newNodeId, 
            animated: true 
          });
          // Add edge from new node to reference node
          newEdges.push({ 
            id: `e-${newNodeId}-${nodeId}`, 
            source: newNodeId, 
            target: nodeId, 
            animated: true 
          });
        } else if (position === "after" && outgoingEdge) {
          // Remove edge going out of reference node
          newEdges = newEdges.filter(e => e.id !== outgoingEdge.id);
          // Add edge from reference node to new node
          newEdges.push({ 
            id: `e-${nodeId}-${newNodeId}`, 
            source: nodeId, 
            target: newNodeId, 
            animated: true 
          });
          // Add edge from new node to next node
          newEdges.push({ 
            id: `e-${newNodeId}-${outgoingEdge.target}`, 
            source: newNodeId, 
            target: outgoingEdge.target, 
            animated: true 
          });
        } else if (position === "after" && !outgoingEdge) {
          // No outgoing edge, connect to end
          newEdges.push({ 
            id: `e-${nodeId}-${newNodeId}`, 
            source: nodeId, 
            target: newNodeId, 
            animated: true 
          });
          newEdges.push({ 
            id: `e-${newNodeId}-end`, 
            source: newNodeId, 
            target: "end", 
            animated: true 
          });
        }
        
        return newEdges;
      });

      setInsertPosition(null);
    } else if (canvasClickPosition) {
      // Add at canvas click position
      const flowPosition = screenToFlowPosition({
        x: canvasClickPosition.x,
        y: canvasClickPosition.y,
      });

      const newNode: Node = {
        id: newNodeId,
        type: "flowNode",
        position: { x: flowPosition.x, y: flowPosition.y },
        data: {
          label: "Untitled Task",
          type,
          questions: [],
        },
      };

      setNodes((nds) => [...nds, newNode]);
      setCanvasClickPosition(null);
    } else {
      // Add to end (default behavior)
    const existingFlowNodes = nodes.filter((n) => n.type === "flowNode");
    const lastFlowNode = existingFlowNodes[existingFlowNodes.length - 1];

    let xPos = 250;
    let yPos = 200;

    if (lastFlowNode) {
        xPos = lastFlowNode.position.x + 420;
      yPos = lastFlowNode.position.y;
    }

    const newNode: Node = {
      id: newNodeId,
      type: "flowNode",
      position: { x: xPos, y: yPos },
      data: {
          label: "Untitled Task",
        type,
          questions: [],
      },
    };

    setNodes((nds) => {
      const updatedNodes = nds.map((n) => {
        if (n.id === "end") {
            return { ...n, position: { x: xPos + 420, y: yPos } };
        }
        return n;
      });
      return [...updatedNodes, newNode];
    });

    const sourceId = lastFlowNode ? lastFlowNode.id : "start";
    setEdges((eds) => [
      ...eds.filter((e) => e.target !== "end" || e.source !== sourceId),
      { id: `e-${sourceId}-${newNodeId}`, source: sourceId, target: newNodeId, animated: true },
      { id: `e-${newNodeId}-end`, source: newNodeId, target: "end", animated: true },
    ]);
    }

    setShowAddMenu(false);
    setMenuPosition(null);
    setCanvasClickPosition(null);
  }, [nodes, edges, insertPosition, canvasClickPosition, screenToFlowPosition]);

  // Keyboard shortcuts for add menu
  useEffect(() => {
    if (!showAddMenu) {
      setSelectedMenuIndex(0);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Arrow navigation
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedMenuIndex((prev) => (prev + 1) % contentTypes.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedMenuIndex((prev) => (prev - 1 + contentTypes.length) % contentTypes.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleAddNode(contentTypes[selectedMenuIndex].value);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setShowAddMenu(false);
        setInsertPosition(null);
        setMenuPosition(null);
        setCanvasClickPosition(null);
      } else {
        // Check for shortcut keys
        const shortcut = e.key.toUpperCase();
        const matchingType = contentTypes.find((t) => t.shortcut === shortcut);
        if (matchingType) {
          e.preventDefault();
          handleAddNode(matchingType.value);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAddMenu, selectedMenuIndex, handleAddNode]);

  const handleDeleteNode = useCallback(() => {
    if (!selectedNode) return;
    
    setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
    setShowNodeEditor(false);
    setSelectedNode(null);
  }, [selectedNode]);

  // Context menu handlers
  const handleContextMenu = useCallback((event: MouseEvent | React.MouseEvent, node: Node) => {
    if (node.type !== "flowNode") return;
    event.preventDefault();
    
    const container = containerRef.current;
    if (!container) return;
    
    const containerRect = container.getBoundingClientRect();
    setContextMenu({
      x: event.clientX - containerRect.left,
      y: event.clientY - containerRect.top,
      nodeId: node.id,
    });
    setCanvasContextMenu(null);
  }, []);

  // Canvas context menu handler
  const handleCanvasContextMenu = useCallback((event: MouseEvent | React.MouseEvent) => {
    event.preventDefault();
    
    const container = containerRef.current;
    if (!container) return;
    
    const containerRect = container.getBoundingClientRect();
    const flowPos = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    
    setCanvasContextMenu({
      x: event.clientX - containerRect.left,
      y: event.clientY - containerRect.top,
      flowPosition: flowPos,
    });
    setContextMenu(null);
    setShowNewBlockSubmenu(false);
  }, [screenToFlowPosition]);

  const handleCopyNode = useCallback(() => {
    if (!contextMenu) return;
    const node = nodes.find(n => n.id === contextMenu.nodeId);
    if (node) {
      setClipboard({ ...node });
    }
    setContextMenu(null);
  }, [contextMenu, nodes]);

  const handleDuplicateNode = useCallback(() => {
    if (!contextMenu) return;
    const node = nodes.find(n => n.id === contextMenu.nodeId);
    if (!node || node.type !== "flowNode") return;

    const newNodeId = `node-${Date.now()}`;
    const newNode: Node = {
      ...node,
      id: newNodeId,
      position: { x: node.position.x + 50, y: node.position.y + 50 },
      data: { ...node.data },
    };

    setNodes((nds) => [...nds, newNode]);
    setContextMenu(null);
  }, [contextMenu, nodes]);

  const handlePasteNode = useCallback(() => {
    if (!clipboard) return;
    
    const newNodeId = `node-${Date.now()}`;
    const newNode: Node = {
      ...clipboard,
      id: newNodeId,
      position: { x: clipboard.position.x + 50, y: clipboard.position.y + 50 },
      data: { ...clipboard.data },
    };

    setNodes((nds) => [...nds, newNode]);
    setContextMenu(null);
  }, [clipboard]);

  // Add node from canvas context menu
  const handleAddNodeFromCanvas = useCallback((type: ContentType) => {
    if (!canvasContextMenu) return;
    
    const newNodeId = `node-${Date.now()}`;
    
    const newNode: Node = {
      id: newNodeId,
      type: "flowNode",
      position: canvasContextMenu.flowPosition,
      data: {
        label: "Untitled Task",
        type,
        questions: [],
      },
    };

    setNodes((nds) => [...nds, newNode]);
    setCanvasContextMenu(null);
    setShowNewBlockSubmenu(false);
  }, [canvasContextMenu]);

  // Paste from canvas context menu
  const handlePasteFromCanvas = useCallback(() => {
    if (!clipboard || !canvasContextMenu) return;
    
    const newNodeId = `node-${Date.now()}`;
    const newNode: Node = {
      ...clipboard,
      id: newNodeId,
      position: canvasContextMenu.flowPosition,
      data: { ...clipboard.data },
    };

    setNodes((nds) => [...nds, newNode]);
    setCanvasContextMenu(null);
  }, [clipboard, canvasContextMenu]);

  const handleDeleteFromContext = useCallback(() => {
    if (!contextMenu) return;
    const nodeId = contextMenu.nodeId;
    
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setContextMenu(null);
  }, [contextMenu]);

  // Global keyboard shortcuts for copy/paste/delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdKey = isMac ? e.metaKey : e.ctrlKey;

      if (cmdKey && e.key === 'd' && selectedNode) {
        e.preventDefault();
        const newNodeId = `node-${Date.now()}`;
        const newNode: Node = {
          ...selectedNode,
          id: newNodeId,
          position: { x: selectedNode.position.x + 50, y: selectedNode.position.y + 50 },
          data: { ...selectedNode.data },
        };
        setNodes((nds) => [...nds, newNode]);
      } else if (cmdKey && e.key === 'c' && selectedNode) {
        e.preventDefault();
        setClipboard({ ...selectedNode });
      } else if (cmdKey && e.key === 'v' && clipboard) {
        e.preventDefault();
        handlePasteNode();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNode) {
        // Don't delete if typing in an input
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        // Close side panel and delete
        setShowNodeEditor(false);
        handleDeleteNode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNode, clipboard, handlePasteNode, handleDeleteNode]);

  // Add media from URL
  const handleAddMediaFromUrl = () => {
    if (!newMediaUrl.trim()) return;
    
    const url = newMediaUrl.trim();
    const mediaType = isVideoUrl(url) ? "video" : "image";
    
    // Extract thumbnail for videos
    let thumbnail: string | undefined;
    if (mediaType === "video") {
      const videoThumbnail = getVideoThumbnail(url);
      if (videoThumbnail) {
        thumbnail = videoThumbnail;
      }
    }
    
    const newItem: MediaItem = {
      id: `media-${Date.now()}`,
      type: mediaType,
      url,
      thumbnail,
    };
    
    setEditMediaItems([...editMediaItems, newItem]);
    setNewMediaUrl("");
  };

  // Remove media item and delete from storage if it's an uploaded file
  const handleRemoveMediaItem = async (itemId: string) => {
    const itemToRemove = editMediaItems.find(item => item.id === itemId);
    
    if (itemToRemove) {
      // Check if this is an uploaded file (from our Supabase storage)
      const isUploadedFile = itemToRemove.url.includes('supabase') && itemToRemove.url.includes('study-media');
      
      if (isUploadedFile) {
        try {
          // Extract filename from URL
          const urlParts = itemToRemove.url.split('/');
          const fileName = urlParts[urlParts.length - 1];
          
          if (fileName) {
            const token = localStorage.getItem("access_token");
            await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media/${fileName}`, {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });
          }
        } catch (error) {
          console.error("Failed to delete media from storage:", error);
          // Continue with removing from UI even if storage delete fails
        }
      }
    }
    
    setEditMediaItems(editMediaItems.filter(item => item.id !== itemId));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedNode) return;

    const isVideo = file.type.startsWith("video/");

    setUploadingMedia(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("studyId", study.id);
      formData.append("nodeId", selectedNode.id);
      
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      
      let result;
      try {
        result = await response.json();
      } catch {
        console.error("Failed to parse upload response");
        result = { success: false, error: "Invalid server response" };
      }
      
      if (response.ok && result.success && result.data) {
        const newItem: MediaItem = {
          id: `media-${Date.now()}`,
          type: isVideo ? "video" : "image",
          url: result.data.url,
          // Don't set thumbnail for uploaded videos - let the <video> element show a frame
          // Only set thumbnail for images
          thumbnail: isVideo ? undefined : result.data.url,
        };
        setEditMediaItems([...editMediaItems, newItem]);
      } else {
        // Fall back to local URL for preview only
        const localUrl = URL.createObjectURL(file);
        const newItem: MediaItem = {
          id: `media-${Date.now()}`,
          type: isVideo ? "video" : "image",
          url: localUrl,
        };
        setEditMediaItems([...editMediaItems, newItem]);
      }
    } catch (error) {
      console.error("Upload error:", error);
      // Fall back to local URL
      const localUrl = URL.createObjectURL(file);
      const newItem: MediaItem = {
        id: `media-${Date.now()}`,
        type: file.type.startsWith("video/") ? "video" : "image",
        url: localUrl,
      };
      setEditMediaItems([...editMediaItems, newItem]);
    } finally {
      setUploadingMedia(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  };

  const handleAddQuestion = () => {
    const newQuestion: TaskQuestion = {
      id: `q-${Date.now()}`,
      text: "",
      type: "text",
    };
    setEditQuestions([...editQuestions, newQuestion]);
  };

  const handleUpdateQuestion = (id: string, updates: Partial<TaskQuestion>) => {
    setEditQuestions(editQuestions.map(q => 
      q.id === id ? { ...q, ...updates } : q
    ));
  };

  const handleRemoveQuestion = (id: string) => {
    setEditQuestions(editQuestions.filter(q => q.id !== id));
  };

  const handleSaveNode = () => {
    if (!selectedNode) return;

    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedNode.id
          ? {
              ...n,
              data: {
                ...n.data,
                label: editLabel,
                instructions: editInstructions,
                questions: editQuestions,
                mediaItems: editMediaItems,
                prototypeUrl: editPrototypeUrl,
              },
            }
          : n
      )
    );

    setShowNodeEditor(false);
    setSelectedNode(null);
  };

  const handleCloseSheet = () => {
    setShowNodeEditor(false);
    setSelectedNode(null);
  };

  const flowNodeCount = useMemo(() => nodes.filter((n) => n.type === "flowNode").length, [nodes]);

  // Inject callbacks into node data
  const nodesWithCallbacks = useMemo(() => {
    return nodes.map(node => {
      if (node.type === "flowNode") {
        return {
          ...node,
          data: {
            ...node.data,
            onAddBefore: handleAddBefore,
            onAddAfter: handleAddAfter,
            isSelected: selectedNode?.id === node.id,
          },
        };
      }
      if (node.type === "startNode") {
        return {
          ...node,
          data: {
            ...node.data,
            onAddAfter: handleAddAfter,
          },
        };
      }
      if (node.type === "endNode") {
        return {
          ...node,
          data: {
            ...node.data,
            onAddBefore: handleAddBefore,
          },
        };
      }
      return node;
    });
  }, [nodes, handleAddBefore, handleAddAfter, selectedNode?.id]);

  const selectedNodeType = selectedNode?.data?.type as ContentType | undefined;
  const selectedTypeConfig = selectedNodeType ? contentTypes.find(t => t.value === selectedNodeType) : null;

  if (isLoading) {
  return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <HugeiconsIcon icon={Loading03Icon} size={32} className="animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading task flow...</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <ReactFlow
        nodes={nodesWithCallbacks}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={handleNodeClick}
        onPaneClick={(e) => {
          handlePaneClick(e);
          setContextMenu(null);
          setCanvasContextMenu(null);
        }}
        onNodeContextMenu={handleContextMenu}
        onPaneContextMenu={handleCanvasContextMenu}
        onViewportChange={handleViewportChange}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: 0, y: 0, zoom: 0.75 }}
        minZoom={0.2}
        maxZoom={2}
        className="bg-background"
        proOptions={{ hideAttribution: true }}
        panOnScroll
        selectionOnDrag
        selectionMode={SelectionMode.Partial}
        panOnDrag={[1, 2]}
        selectNodesOnDrag={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} className="bg-muted/30!" />
        <Controls 
          position="bottom-right"
          className="bg-background! border! border-border! rounded-lg! shadow-md! m-4! [&>button]:bg-background! [&>button]:border-border! [&>button]:text-foreground! [&>button:hover]:bg-muted! [&>button]:fill-current! [&>button>svg]:fill-current!"
        />

        {/* Save Status Panel */}
        <Panel position="top-right" className="m-4!">
          <div className="px-3 py-2 rounded-lg bg-background/80 backdrop-blur border-[0.5px] border-border shadow-sm flex items-center gap-2">
            {isSaving ? (
              <>
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Saving...</span>
              </>
            ) : lastSaved ? (
              <>
                <HugeiconsIcon icon={Tick02Icon} size={14} className="text-green-500" />
                <span className="text-xs text-muted-foreground">
                  Saved {lastSaved.toLocaleTimeString()}
                </span>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">Auto-save enabled</span>
            )}
              </div>
        </Panel>

        {/* Info Panel */}
        <Panel position="bottom-left" className="m-4!">
          <div className="px-3 py-2 rounded-lg bg-background/80 backdrop-blur border-[0.5px] border-border shadow-sm">
            <p className="text-xs text-muted-foreground">
              {flowNodeCount} {flowNodeCount === 1 ? "task" : "tasks"} in flow
            </p>
          </div>
        </Panel>
      </ReactFlow>

      {/* Floating Add Menu - appears at plus button or canvas click location */}
      {showAddMenu && menuPosition && containerRef.current && (() => {
        // Calculate position relative to container
        const containerRect = containerRef.current.getBoundingClientRect();
        const relativeX = menuPosition.x - containerRect.left;
        const relativeY = menuPosition.y - containerRect.top;
        
        return (
          <>
            {/* Backdrop to close menu - pointer-events-none to allow zoom */}
            <div 
              className="absolute inset-0 z-40" 
              onClick={() => {
                setShowAddMenu(false);
                setInsertPosition(null);
                setMenuPosition(null);
              }}
            />
            {/* Floating menu - supports light/dark mode */}
            <div 
              className="absolute z-50 w-52 bg-popover border border-border/50 rounded-lg shadow-lg overflow-hidden"
              style={{ 
                left: relativeX, 
                top: relativeY,
              }}
            >
            {/* Header */}
            <div className="px-3 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              {insertPosition 
                ? `Insert ${insertPosition.position === "before" ? "Before" : "After"}`
                : "Add Block"
              }
            </div>
            
            {/* Options */}
            <div className="pb-1">
              {contentTypes.map((type, index) => (
                <button
                  key={type.value}
                  className={cn(
                    "w-full px-3 py-2 flex items-center justify-between cursor-pointer transition-colors group",
                    selectedMenuIndex === index ? "bg-muted" : "hover:bg-muted"
                  )}
                  onClick={() => handleAddNode(type.value)}
                  onMouseEnter={() => setSelectedMenuIndex(index)}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={cn(
                      "flex size-7 items-center justify-center rounded-md transition-colors border border-border/50",
                      selectedMenuIndex === index ? "bg-muted-foreground/10" : "bg-muted/50 group-hover:bg-muted-foreground/10"
                    )}>
                      <HugeiconsIcon icon={type.icon} size={14} strokeWidth={1.5} className="text-muted-foreground" />
                    </div>
                    <span className="font-medium text-xs text-foreground">{type.label}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground font-mono">{type.shortcut}</span>
                </button>
              ))}
            </div>
          </div>
        </>
        );
      })()}

      {/* Node Context Menu */}
      {contextMenu && (
        <>
          <div 
            className="absolute inset-0 z-40"
            onClick={() => setContextMenu(null)}
          />
          <div
            className="absolute z-50 w-48 bg-popover border border-border/50 rounded-lg shadow-lg overflow-hidden py-1"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              onClick={handleDuplicateNode}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted cursor-pointer text-sm"
            >
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={Copy02Icon} size={14} className="text-muted-foreground" />
                <span>Duplicate</span>
              </div>
              <span className="text-xs text-muted-foreground">⌘D</span>
            </button>
            <button
              onClick={handleCopyNode}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted cursor-pointer text-sm"
            >
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={Copy01Icon} size={14} className="text-muted-foreground" />
                <span>Copy</span>
              </div>
              <span className="text-xs text-muted-foreground">⌘C</span>
            </button>
            <button
              onClick={handlePasteNode}
              disabled={!clipboard}
                      className={cn(
                "w-full px-3 py-2 flex items-center justify-between cursor-pointer text-sm",
                clipboard ? "hover:bg-muted" : "opacity-50 cursor-not-allowed"
                      )}
                    >
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={ClipboardIcon} size={14} className="text-muted-foreground" />
                <span>Paste</span>
                    </div>
              <span className="text-xs text-muted-foreground">⌘V</span>
            </button>
            <div className="border-t border-border my-1" />
            <button
              onClick={handleDeleteFromContext}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-destructive/10 cursor-pointer text-sm text-destructive"
            >
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={Delete02Icon} size={14} />
                <span>Delete</span>
              </div>
              <span className="text-xs">⌫</span>
            </button>
          </div>
        </>
      )}

      {/* Canvas Context Menu */}
      {canvasContextMenu && (
        <>
          <div 
            className="absolute inset-0 z-40"
            onClick={() => {
              setCanvasContextMenu(null);
              setShowNewBlockSubmenu(false);
            }}
          />
          <div
            className="absolute z-50 w-48 bg-popover border border-border/50 rounded-lg shadow-lg py-1"
            style={{ left: canvasContextMenu.x, top: canvasContextMenu.y }}
          >
            {/* New Block with submenu */}
            <div 
              className="relative group"
              onMouseEnter={() => setShowNewBlockSubmenu(true)}
              onMouseLeave={() => setShowNewBlockSubmenu(false)}
            >
              <button
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted cursor-pointer text-sm"
              >
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={Add01Icon} size={14} className="text-muted-foreground" />
                  <span>New Block</span>
                </div>
                <span className="text-xs text-muted-foreground">▶</span>
              </button>
              
              {/* Invisible hover bridge extending to the right */}
              {showNewBlockSubmenu && (
                <div className="absolute top-0 left-full w-4 h-full" />
              )}
              
              {/* Submenu */}
              {showNewBlockSubmenu && (
                <div 
                  className="absolute left-[calc(100%+4px)] top-0 w-52 bg-popover border border-border/50 rounded-lg shadow-lg py-1 z-60"
                  onMouseEnter={() => setShowNewBlockSubmenu(true)}
                >
                  {contentTypes.map((type) => (
                    <button
                      key={type.value}
                      onClick={() => handleAddNodeFromCanvas(type.value)}
                      className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted cursor-pointer text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "flex size-6 items-center justify-center rounded-md border border-border/50 bg-muted/50"
                        )}>
                          <HugeiconsIcon icon={type.icon} size={12} className="text-muted-foreground" />
                        </div>
                        <span>{type.label}</span>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">{type.shortcut}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <div className="border-t border-border my-1" />
            
            {/* Paste */}
            <button
              onClick={handlePasteFromCanvas}
              disabled={!clipboard}
              className={cn(
                "w-full px-3 py-2 flex items-center justify-between text-sm",
                clipboard ? "hover:bg-muted cursor-pointer" : "opacity-50 cursor-not-allowed"
              )}
            >
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={ClipboardIcon} size={14} className="text-muted-foreground" />
                <span>Paste</span>
              </div>
              <span className="text-xs text-muted-foreground">⌘V</span>
            </button>
          </div>
        </>
      )}

      {/* Node Editor Sheet - slides from right, covers canvas only */}
                    <div
                      className={cn(
          "absolute top-0 right-0 h-full w-[400px] bg-background border-l border-border shadow-xl transition-transform duration-300 ease-out z-50 flex flex-col",
          showNodeEditor ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Sheet Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-3">
            {selectedTypeConfig && (
              <div className="flex size-8 items-center justify-center rounded-lg border-[0.5px] bg-muted border-border">
                <HugeiconsIcon icon={selectedTypeConfig.icon} size={16} strokeWidth={1.5} className="text-muted-foreground" />
                    </div>
            )}
                    <div>
              <h3 className="font-semibold text-sm">Edit Task</h3>
              <p className="text-xs text-muted-foreground capitalize">{selectedNodeType?.replace("_", " ")}</p>
                    </div>
                  </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleCloseSheet}
            className="size-8 cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel02Icon} size={18} strokeWidth={2} />
          </Button>
        </div>

        {/* Sheet Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Task Label */}
          <div className="space-y-2">
            <Label htmlFor="label">Task Name</Label>
            <Input
              id="label"
              value={editLabel}
              onChange={(e) => setEditLabel(e.target.value)}
              placeholder="Enter task name"
            />
          </div>

          {/* Task Instructions */}
            <div className="space-y-2">
            <Label htmlFor="instructions">Task Instructions</Label>
            <Textarea
              id="instructions"
              value={editInstructions}
              onChange={(e) => setEditInstructions(e.target.value)}
              placeholder="Enter instructions for this task..."
              className="min-h-[80px] resize-none"
            />
                  </div>

          {/* Media Section for media type */}
          {selectedNodeType === "media" && (
            <div className="space-y-3">
              <Label>Media (Images & Videos)</Label>
              
              {/* Existing media items as list */}
              {editMediaItems.length > 0 && (
                <div className="space-y-2">
                  {editMediaItems.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-3 p-2 rounded-lg border border-border bg-muted/30 group">
                      {/* Thumbnail */}
                      <div className="relative w-16 h-12 rounded overflow-hidden shrink-0 bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center">
                        {item.type === "video" ? (
                          <>
                            {item.thumbnail && item.thumbnail.startsWith("http") ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumbnail}
                                alt=""
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : item.url && !item.url.includes("youtube") && !item.url.includes("vimeo") ? (
                              <video
                                src={item.url}
                                className="w-full h-full object-cover"
                                muted
                                playsInline
                                preload="metadata"
                                onLoadedData={(e) => {
                                  // Seek to show a frame
                                  e.currentTarget.currentTime = 0.1;
                                }}
                              />
                            ) : null}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="size-5 rounded-full bg-black/60 flex items-center justify-center">
                                <HugeiconsIcon icon={PlayIcon} size={10} className="text-white ml-0.5" />
                              </div>
                            </div>
                          </>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.thumbnail || item.url}
                            alt=""
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                      </div>
                      
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">
                          {item.type === "video" ? "Video" : "Image"} {index + 1}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {item.url.length > 40 ? `${item.url.slice(0, 40)}...` : item.url}
                        </p>
                      </div>
                      
                      {/* Type badge */}
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium uppercase bg-muted text-muted-foreground">
                        {item.type}
                      </span>
                      
                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={() => handleRemoveMediaItem(item.id)}
                        className="size-6 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-destructive/10 text-destructive"
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Add from URL */}
              <div className="flex gap-2">
                <Input
                  value={newMediaUrl}
                  onChange={(e) => setNewMediaUrl(e.target.value)}
                  placeholder="Paste image or video URL..."
                  onKeyDown={(e) => e.key === "Enter" && handleAddMediaFromUrl()}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddMediaFromUrl}
                  disabled={!newMediaUrl.trim()}
                  className="cursor-pointer shrink-0"
                >
                  Add
                </Button>
              </div>
              
              {/* Upload button */}
              <div 
                className="border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/50"
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingMedia ? (
                  <div className="flex items-center justify-center gap-2 py-2">
                    <HugeiconsIcon icon={Loading03Icon} size={20} className="animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 py-2">
                    <HugeiconsIcon icon={Image01Icon} size={24} className="text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Click to upload images or videos</p>
                    <p className="text-xs text-muted-foreground">PNG, JPG, GIF, MP4, WebM up to 100MB</p>
          </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/*,video/*"
                onChange={handleFileUpload}
              />
            </div>
          )}

          {/* Figma Prototype Embed for prototype type */}
          {selectedNodeType === "prototype" && (
            <div className="space-y-2">
              <Label htmlFor="prototypeUrl">Figma Embed Code</Label>
              <Textarea
                id="prototypeUrl"
                value={editPrototypeUrl}
                onChange={(e) => setEditPrototypeUrl(e.target.value)}
                placeholder='<iframe src="https://embed.figma.com/proto/..." allowfullscreen></iframe>'
                className="min-h-[80px] resize-none font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                In Figma, click Share → Get embed code → Copy the iframe code
              </p>
              {editPrototypeUrl && (
                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <HugeiconsIcon icon={CurvyRightDirectionIcon} size={32} />
                    <span className="text-xs">Figma Prototype</span>
                    <span className="text-[10px] text-muted-foreground/60 max-w-[200px] text-center px-4">
                      {editPrototypeUrl.includes("embed.figma.com") ? "✓ Valid embed code" : "Paste the iframe embed code from Figma"}
                    </span>
                  </div>
                  <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-purple-500/80 text-white text-[10px] font-medium">
                    Figma
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Questions Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Questions</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddQuestion}
                className="cursor-pointer"
              >
                <HugeiconsIcon icon={Add01Icon} size={14} />
                Add
              </Button>
            </div>
            
            {editQuestions.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                No questions added yet.
              </p>
            ) : (
              <div className="space-y-3">
                {editQuestions.map((question, index) => (
                  <div key={question.id} className="flex gap-2 items-start p-3 bg-muted/50 rounded-lg">
                    <span className="text-xs text-muted-foreground mt-2 w-5">{index + 1}.</span>
                    <div className="flex-1 space-y-2">
                      <Textarea
                        value={question.text}
                        onChange={(e) => handleUpdateQuestion(question.id, { text: e.target.value })}
                        placeholder="Enter your question..."
                        className="min-h-[60px] resize-none"
                      />
                      <select
                        value={question.type}
                        onChange={(e) => handleUpdateQuestion(question.id, { type: e.target.value as TaskQuestion["type"] })}
                        className="text-sm border border-border rounded-md px-2 py-1 bg-background w-full"
                      >
                        <option value="text">Text response</option>
                        <option value="rating">Rating (1-5)</option>
                        <option value="choice">Multiple choice</option>
                        <option value="datetime">Date & Time</option>
                      </select>
                      
                      {/* Options for Multiple choice */}
                      {question.type === "choice" && (
                        <div className="space-y-2 pt-2 border-t border-border mt-2">
                          <Label className="text-xs">Options</Label>
                          {(question.options || []).map((option, optIndex) => (
                            <div key={optIndex} className="flex gap-2 items-center">
                              <Input
                                value={option}
                                onChange={(e) => {
                                  const newOptions = [...(question.options || [])];
                                  newOptions[optIndex] = e.target.value;
                                  handleUpdateQuestion(question.id, { options: newOptions });
                                }}
                                placeholder={`Option ${optIndex + 1}`}
                                className="h-8 text-sm"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  const newOptions = (question.options || []).filter((_, i) => i !== optIndex);
                                  handleUpdateQuestion(question.id, { options: newOptions });
                                }}
                                className="size-7 cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
                              >
                                <HugeiconsIcon icon={Cancel01Icon} size={12} />
                              </Button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const newOptions = [...(question.options || []), ""];
                              handleUpdateQuestion(question.id, { options: newOptions });
                            }}
                            className="cursor-pointer w-full h-8 text-xs"
                          >
                            <HugeiconsIcon icon={Add01Icon} size={12} />
                            Add Option
                          </Button>
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveQuestion(question.id)}
                      className="size-8 cursor-pointer text-destructive hover:text-destructive shrink-0"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sheet Footer */}
        <div className="border-t border-border px-4 py-3 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDeleteNode}
            className="cursor-pointer text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} />
            Delete
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCloseSheet}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveNode}
              className="cursor-pointer"
            >
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
