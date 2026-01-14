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
  CheckmarkCircle02Icon,
  ClockIcon,
  LockIcon,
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
  CheckmarkCircle02Icon,
  ClockIcon,
  LockIcon,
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
};

// Preset colors for groups
export const PRESET_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899",
  "#06B6D4", "#84CC16", "#F97316", "#6366F1", "#14B8A6", "#A855F7",
];

// Status configuration
export const statusConfig: Record<string, { label: string; bg: string; text: string; icon: typeof Mail01Icon }> = {
  pending_invitation: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
  linked: { label: "Linked", bg: "rgba(16, 185, 129, 0.15)", text: "#10B981", icon: CheckmarkCircle02Icon },
  unlinked: { label: "Unlinked", bg: "rgba(107, 114, 128, 0.15)", text: "#9CA3AF", icon: UserIcon },
  opted_out: { label: "Opted Out", bg: "rgba(239, 68, 68, 0.15)", text: "#EF4444", icon: LockIcon },
  // Old status values (backward compatibility)
  pending: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
  invited: { label: "Invited", bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6", icon: Mail01Icon },
  active: { label: "Linked", bg: "rgba(16, 185, 129, 0.15)", text: "#10B981", icon: CheckmarkCircle02Icon },
  inactive: { label: "Unlinked", bg: "rgba(107, 114, 128, 0.15)", text: "#9CA3AF", icon: UserIcon },
  blocked: { label: "Opted Out", bg: "rgba(239, 68, 68, 0.15)", text: "#EF4444", icon: LockIcon },
};

// Status options for filters
export const statusOptions = [
  { value: "pending_invitation", label: "Pending Invitation" },
  { value: "linked", label: "Linked" },
  { value: "unlinked", label: "Unlinked" },
  { value: "opted_out", label: "Opted Out" },
];

// Re-export types from API
export type { Participant, ParticipantGroup, ParticipantCustomColumn };
