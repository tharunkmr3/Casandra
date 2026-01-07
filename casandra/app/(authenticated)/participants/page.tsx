"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Search01Icon,
  UserGroupIcon,
  FilterIcon,
  MoreVerticalIcon,
  Edit02Icon,
  Delete02Icon,
  Mail02Icon,
  UserIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmptyState, StatsCard } from "@/components/shared";
import { api, type Participant, type TesterGroup } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function ParticipantsPage() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [groups, setGroups] = useState<TesterGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState({
    totalParticipants: 0,
    activeParticipants: 0,
    totalTestsCompleted: 0,
    pendingParticipants: 0,
  });

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await api.getTesterGroups();
      if (response.success && response.data) {
        setGroups(response.data);
      }
    } catch {
      // Handle error
    }
  }, []);

  const fetchParticipants = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.getParticipants({
        page,
        limit: 15,
        status: statusFilter === "all" ? undefined : statusFilter,
        group_id: groupFilter === "all" ? undefined : groupFilter,
        search: search || undefined,
      });

      if (response.success && response.data) {
        setParticipants(response.data.items);
        setTotalPages(response.data.totalPages);
        setTotal(response.data.total);

        // Calculate stats
        const allParticipants = response.data.items;
        setStats({
          totalParticipants: response.data.total,
          activeParticipants: allParticipants.filter((p) => p.status === "active").length,
          totalTestsCompleted: allParticipants.reduce(
            (acc, p) => acc + (p.total_tests_completed || 0),
            0
          ),
          pendingParticipants: allParticipants.filter((p) => p.status === "pending").length,
        });
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, groupFilter, search]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  // Animate stats and table on initial load
  useEffect(() => {
    if (!isLoading && !hasAnimated.current) {
      hasAnimated.current = true;
      
      if (statsRef.current) {
        gsap.fromTo(
          statsRef.current.children,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.1,
            ease: "power3.out",
          }
        );
      }
      
      if (tableRef.current) {
        gsap.fromTo(
          tableRef.current.querySelectorAll("tbody tr"),
          { opacity: 0, x: -10 },
          {
            opacity: 1,
            x: 0,
            duration: 0.3,
            stagger: 0.03,
            delay: 0.2,
            ease: "power2.out",
          }
        );
      }
    }
  }, [isLoading]);

  // Debounced search
  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setPage(1);
    }, 300);
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleGroupFilterChange = (value: string) => {
    setGroupFilter(value);
    setPage(1);
  };

  const handleDeleteParticipant = async (participant: Participant) => {
    if (confirm(`Are you sure you want to delete "${participant.email}"?`)) {
      try {
        await api.deleteParticipant(participant.id);
        fetchParticipants();
      } catch {
        // Handle error
      }
    }
  };

  const statusConfig = {
    pending: {
      color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      icon: Clock01Icon,
    },
    active: {
      color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      icon: CheckmarkCircle02Icon,
    },
    inactive: {
      color: "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-500",
      icon: Cancel01Icon,
    },
    blocked: {
      color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      icon: Cancel01Icon,
    },
  };

  const getDisplayName = (participant: Participant) => {
    if (participant.full_name) return participant.full_name;
    if (participant.first_name || participant.last_name) {
      return `${participant.first_name || ""} ${participant.last_name || ""}`.trim();
    }
    return participant.email.split("@")[0];
  };

  return (
    <>
      <PageHeader title="Participants">
        <Button className="cursor-pointer" size="sm">
          <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
          Add Participant
        </Button>
      </PageHeader>

      <MainPanel>
        {/* Stats cards */}
        <div ref={statsRef} className="grid grid-cols-1 gap-4 mb-6 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Total Participants"
            value={stats.totalParticipants}
            icon={UserGroupIcon}
            delay={0}
          />
          <StatsCard
            title="Active"
            value={stats.activeParticipants}
            icon={CheckmarkCircle02Icon}
            delay={1}
          />
          <StatsCard
            title="Tests Completed"
            value={stats.totalTestsCompleted}
            icon={UserIcon}
            delay={2}
          />
          <StatsCard
            title="Pending"
            value={stats.pendingParticipants}
            icon={Clock01Icon}
            delay={3}
          />
        </div>

        {/* Filters and search bar */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                strokeWidth={2}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder="Search participants..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-64 pl-9"
              />
            </div>

            {/* Status filter */}
            <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
              <SelectTrigger className="w-36">
                <HugeiconsIcon icon={FilterIcon} size={14} strokeWidth={2} className="mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>

            {/* Group filter */}
            <Select value={groupFilter} onValueChange={handleGroupFilterChange}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All Groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className="size-2 rounded-full"
                        style={{ backgroundColor: group.color || "#3B82F6" }}
                      />
                      {group.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="text-sm text-muted-foreground">
            {total} participant{total !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && participants.length === 0 && (
          <EmptyState
            icon={UserGroupIcon}
            title={
              search || statusFilter !== "all" || groupFilter !== "all"
                ? "No participants found"
                : "No participants yet"
            }
            description={
              search || statusFilter !== "all" || groupFilter !== "all"
                ? "Try adjusting your search or filters"
                : "Add participants to your tester pool to invite them to studies"
            }
            action={
              !search && statusFilter === "all" && groupFilter === "all"
                ? {
                    label: "Add Participant",
                    onClick: () => {},
                    icon: Add01Icon,
                  }
                : undefined
            }
          />
        )}

        {/* Participants table */}
        {!isLoading && participants.length > 0 && (
          <div className="rounded-lg border-[0.5px] border-border overflow-hidden">
            <Table ref={tableRef}>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[300px]">Participant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead className="text-right">Tests</TableHead>
                  <TableHead className="text-right">Earnings</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {participants.map((participant) => (
                  <TableRow
                    key={participant.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredRow(participant.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 items-center justify-center rounded-full bg-muted/50 border-[0.5px] border-border">
                          <span className="text-xs font-medium text-muted-foreground">
                            {getDisplayName(participant).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">
                            {getDisplayName(participant)}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {participant.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-xs capitalize",
                          statusConfig[participant.status].color
                        )}
                      >
                        {participant.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {participant.group ? (
                        <div className="flex items-center gap-2">
                          <div
                            className="size-2 rounded-full"
                            style={{ backgroundColor: participant.group.color || "#3B82F6" }}
                          />
                          <span className="text-sm">{participant.group.name}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {participant.total_tests_completed}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      ${(participant.total_earnings || 0).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <div
                        className={cn(
                          "transition-opacity",
                          hoveredRow === participant.id ? "opacity-100" : "opacity-0"
                        )}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="size-7 p-0">
                              <HugeiconsIcon
                                icon={MoreVerticalIcon}
                                size={16}
                                strokeWidth={2}
                              />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem className="cursor-pointer">
                              <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
                              <span>Edit</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer">
                              <HugeiconsIcon icon={Mail02Icon} size={16} strokeWidth={2} />
                              <span>Send Email</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDeleteParticipant(participant)}
                              className="cursor-pointer text-destructive focus:text-destructive"
                            >
                              <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
                              <span>Delete</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination */}
        {!isLoading && totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="cursor-pointer"
            >
              Previous
            </Button>
            <span className="px-4 text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="cursor-pointer"
            >
              Next
            </Button>
          </div>
        )}
      </MainPanel>
    </>
  );
}

