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


