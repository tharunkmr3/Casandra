export interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
  hint?: string;
}

export interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

export type SlideLayout = "split" | "single";
export type MediaType = "media" | "figma";

export interface FlowNodeData {
  label: string;
  type: "questionnaire" | "media" | "prototype"; // Legacy - kept for backward compatibility
  layout: SlideLayout; // "split" = media/figma + questions, "single" = questions only
  mediaType: MediaType; // "media" = images/videos, "figma" = prototype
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


