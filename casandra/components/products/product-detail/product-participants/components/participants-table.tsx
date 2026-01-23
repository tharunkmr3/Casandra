"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ProductRole, ProductLocation, ProductParticipant } from "@/lib/api";

interface ParticipantsTableProps {
  participants: ProductParticipant[];
  roles: ProductRole[];
  locations: ProductLocation[];
  hoveredRow: string | null;
  onHoverRow: (id: string | null) => void;
  onUpdateParticipant: (
    participant: ProductParticipant,
    updates: { role_id?: string | null; location_id?: string | null }
  ) => void;
  onRemoveClick: (participant: ProductParticipant) => void;
}

const statusColors = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  inactive: "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-500",
  removed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export function ParticipantsTable({
  participants,
  roles,
  locations,
  hoveredRow,
  onHoverRow,
  onUpdateParticipant,
  onRemoveClick,
}: ParticipantsTableProps) {
  return (
    <div className="rounded-lg border-[0.5px] overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[250px]">Participant</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {participants.map((participant) => (
            <TableRow
              key={participant.id}
              onMouseEnter={() => onHoverRow(participant.id)}
              onMouseLeave={() => onHoverRow(null)}
            >
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {participant.participant?.full_name ||
                      `${participant.participant?.first_name || ""} ${participant.participant?.last_name || ""}`.trim() ||
                      "Unknown"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {participant.participant?.email}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Select
                  value={participant.role_id || "none"}
                  onValueChange={(v) =>
                    onUpdateParticipant(participant, {
                      role_id: v === "none" ? null : v,
                    })
                  }
                >
                  <SelectTrigger className="h-7 w-[120px] text-xs">
                    <SelectValue placeholder="No role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No role</SelectItem>
                    {roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        <div className="flex items-center gap-2">
                          <div
                            className="size-2 rounded-full"
                            style={{ backgroundColor: role.color }}
                          />
                          {role.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Select
                  value={participant.location_id || "none"}
                  onValueChange={(v) =>
                    onUpdateParticipant(participant, {
                      location_id: v === "none" ? null : v,
                    })
                  }
                >
                  <SelectTrigger className="h-7 w-[120px] text-xs">
                    <SelectValue placeholder="No location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No location</SelectItem>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Badge
                  variant="secondary"
                  className={`text-[10px] px-1.5 py-0 capitalize ${statusColors[participant.status]}`}
                >
                  {participant.status}
                </Badge>
              </TableCell>
              <TableCell>
                {hoveredRow === participant.id && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 cursor-pointer text-destructive hover:text-destructive"
                        onClick={() => onRemoveClick(participant)}
                      >
                        <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Remove from product</TooltipContent>
                  </Tooltip>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
