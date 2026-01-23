export interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
  hint?: string;
  maxRating?: 5 | 10; // Scale for rating type (default: 5)
}

export interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

export type SlideLayout = "form" | "split" | "media";
export type MediaType = "media" | "figma";

export interface FlowNodeData {
  label: string;
  type: "questionnaire" | "media" | "prototype"; // Legacy - kept for backward compatibility
  layout: SlideLayout; // "form" = questions only, "split" = media/figma + questions, "media" = media only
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


