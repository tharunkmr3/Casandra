import type { Participant, ParticipantGroup, ParticipantCustomColumn } from "@/lib/api";
import {
  UserIcon,
  UserGroupIcon,
  Mail01Icon,
  AiPhone01Icon,
  Tag01Icon,
  Calendar03Icon,
  File01Icon,
  Chart01Icon,
  Wallet01Icon,
  StarIcon,
  BookmarkIcon,
  Flag01Icon,
  Location01Icon,
  Building01Icon,
  Home01Icon,
  Globe02Icon,
  Image01Icon,
  FolderIcon,
  EyeIcon,
  Settings01Icon,
  Search01Icon,
  GiftIcon,
} from "@hugeicons/core-free-icons";

// Extended participant type with additional fields
export interface ExtendedParticipant extends Participant {
  linked_products_count?: number;
  _rowNumber?: number;
}

// Filter tag interface
export interface FilterTag {
  id: string;
  key: string;
  values: string[];
  operator?: string;
  icon?: string;
}

// Filter option interface
export interface FilterOption {
  key: string;
  label: string;
  icon: string | null;
  options: Array<{ value: string; label: string; color?: string }>;
  multiSelect: boolean;
  type?: string;
}

// Cell selection interface
export interface CellSelection {
  rowIndex: number;
  columnId: string;
}

// Icon mapping for filter icons
export const iconMap: Record<string, typeof UserIcon> = {
  UserIcon,
  UserGroupIcon,
  Mail01Icon,
  AiPhone01Icon,
  Tag01Icon,
  Calendar03Icon,
  File01Icon,
  Chart01Icon,
  Wallet01Icon,
  StarIcon,
  BookmarkIcon,
  Flag01Icon,
  Location01Icon,
  Building01Icon,
  Home01Icon,
  Globe02Icon,
  Image01Icon,
  FolderIcon,
  EyeIcon,
  Settings01Icon,
  Search01Icon,
  GiftIcon,
};

// Preset colors for groups
export const PRESET_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899",
  "#06B6D4", "#84CC16", "#F97316", "#6366F1", "#14B8A6", "#A855F7",
];


// Re-export types from API
export type { Participant, ParticipantGroup, ParticipantCustomColumn };
