"use client";

import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Home01Icon,
  Settings01Icon,
  Logout01Icon,
  CreditCardIcon,
  UserGroupIcon,
  Store01Icon,
  Search01Icon,
  Delete02Icon,
  PropertyNewIcon,
  HelpCircleIcon,
  VolumeHighIcon,
  VolumeMute01Icon,
  ClipboardIcon,
  Award01Icon,
  GlobeIcon,
} from "@hugeicons/core-free-icons";
import { ChevronUp, ChevronDown } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { GlobalSearch } from "@/components/shared/global-search";
import { SettingsModal } from "@/components/shared/settings-modal";
import { api } from "@/lib/api";

interface NavItem {
  title: string;
  href: string;
  icon: typeof Home01Icon;
}

const mainNavItems: NavItem[] = [
  {
    title: "Home",
    href: "/home",
    icon: Home01Icon,
  },
  {
    title: "Participants",
    href: "/participants",
    icon: UserGroupIcon,
  },
  {
    title: "Trash",
    href: "/trash",
    icon: Delete02Icon,
  },
];

// Participant view nav items (for when user is participating in others' studies)
interface NavItemWithBadge extends NavItem {
  badge?: number;
}

const participantNavItems: NavItemWithBadge[] = [
  {
    title: "My Studies",
    href: "/my-studies",
    icon: ClipboardIcon,
  },
  {
    title: "Rewards",
    href: "/rewards",
    icon: Award01Icon,
  },
];

const bottomNavItems: NavItem[] = [
  {
    title: "Community",
    href: "/community",
    icon: GlobeIcon,
  },
  {
    title: "Vendors",
    href: "/vendors",
    icon: Store01Icon,
  },
  {
    title: "Billing",
    href: "/billing",
    icon: CreditCardIcon,
  },
];

const supportNavItems: NavItem[] = [
  {
    title: "What's New",
    href: "/whats-new",
    icon: PropertyNewIcon,
  },
  {
    title: "Help",
    href: "/help",
    icon: HelpCircleIcon,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const navRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [invitationCount, setInvitationCount] = useState(0);

  // Fetch invitation count for badge using dedicated endpoint
  useEffect(() => {
    async function fetchInvitationCount() {
      try {
        const response = await api.getPendingInvitationsCount();
        if (response.success && response.data?.count !== undefined) {
          setInvitationCount(response.data.count);
        }
      } catch {
        // Silently fail - badge just won't show
      }
    }

    if (user && user.participation_enabled !== false) {
      fetchInvitationCount();
    }
  }, [user]);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    // Staggered animation for nav items
    gsap.fromTo(
      "[data-nav-item]",
      { opacity: 0, x: -10 },
      {
        opacity: 1,
        x: 0,
        duration: 0.3,
        stagger: 0.05,
        ease: "power2.out",
        delay: 0.1,
      }
    );
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (email) {
      return email[0].toUpperCase();
    }
    return "U";
  };

  const isActive = (href: string) => {
    if (href === "/home") {
      return pathname === "/home";
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      <Sidebar collapsible="icon">
        {/* User Profile Header */}
        <SidebarHeader className="py-[3.5px] px-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center justify-between gap-2 rounded-lg p-1 pr-2 text-left transition-colors hover:bg-foreground/10 data-[state=open]:bg-foreground/10 cursor-pointer overflow-hidden outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0 border-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-md">
                <div className="flex items-center gap-3 min-w-0 flex-1 group-data-[collapsible=icon]:flex-none">
                  <Avatar size="lg" className="rounded-lg after:rounded-md border-none shrink-0 group-data-[collapsible=icon]:size-6 group-data-[collapsible=icon]:text-[10px] group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:after:rounded-md ">
                    <AvatarImage src={user?.avatar_url} alt={user?.name || user?.email} className="rounded-md border-none" />
                    <AvatarFallback className="text-xs rounded-md border-none bg-muted text-foreground/70">
                      {getInitials(user?.name, user?.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-[13px] font-medium">
                      {user?.name || "Workspace"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      Free plan
                    </span>
                  </div>
                </div>
                <div className="flex flex-col shrink-0 group-data-[collapsible=icon]:hidden">
                  <ChevronUp className="size-3 text-muted-foreground" />
                  <ChevronDown className="size-3 text-muted-foreground -mt-1" />
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              side="bottom"
              className="w-[--radix-dropdown-menu-trigger-width] min-w-56 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg"
            >
              <div className="flex items-center gap-3 px-2 py-2">
                <div className="flex flex-col overflow-hidden">
                  <span className="truncate text-[13px] text-muted-foreground">
                    {user?.email || "Workspace"}
                  </span>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setShowSettings(true)}
                className="cursor-pointer hover:bg-foreground/10!"
              >
                <HugeiconsIcon icon={Settings01Icon} size={16} strokeWidth={2} />
                <span>Settings</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleLogout}
                className="cursor-pointer hover:bg-foreground/10! text-destructive focus:text-destructive"
              >
                <HugeiconsIcon icon={Logout01Icon} size={16} strokeWidth={2} />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarHeader>
        <SidebarSeparator />
        <SidebarContent ref={navRef}>
          {/* Main Navigation */}
          <SidebarGroup className="mt-2">
            <SidebarGroupContent>
              <SidebarMenu>
                {/* Search Button */}
                <SidebarMenuItem data-nav-item>
                  <SidebarMenuButton
                    onClick={() => setShowSearch(true)}
                    tooltip="Search"
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon
                      icon={Search01Icon}
                      size={18}
                      strokeWidth={2}
                    />
                    Search
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {mainNavItems.map((item) => (
                  <SidebarMenuItem key={item.href} data-nav-item>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                      className="cursor-pointer"
                    >
                      <Link href={item.href}>
                        <HugeiconsIcon
                          icon={item.icon}
                          size={18}
                          strokeWidth={2}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Participant Navigation (My Studies & Rewards) - only shown if participation is enabled */}
          {(user?.participation_enabled !== false) && (
            <>
              <SidebarSeparator />
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {participantNavItems.map((item) => (
                      <SidebarMenuItem key={item.href} data-nav-item>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive(item.href)}
                          tooltip={item.title}
                          className="cursor-pointer"
                        >
                          <Link href={item.href} className="flex items-center justify-between w-full">
                            <span className="flex items-center gap-2">
                              <HugeiconsIcon
                                icon={item.icon}
                                size={18}
                                strokeWidth={2}
                              />
                              <span>{item.title}</span>
                            </span>
                            {item.href === "/my-studies" && invitationCount > 0 && (
                              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1.5 text-[10px] font-medium text-white">
                                {invitationCount}
                              </span>
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          )}

          <SidebarSeparator />

          {/* Bottom Navigation (Vendors & Billing) */}
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {bottomNavItems.map((item) => (
                  <SidebarMenuItem key={item.href} data-nav-item>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                      className="cursor-pointer"
                    >
                      <Link href={item.href}>
                        <HugeiconsIcon
                          icon={item.icon}
                          size={18}
                          strokeWidth={2}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                {/* Support Navigation (What's New & Help) */}
                {supportNavItems.map((item) => (
                  <SidebarMenuItem key={item.href} data-nav-item>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                      className="cursor-pointer"
                    >
                      <Link href={item.href}>
                        <HugeiconsIcon
                          icon={item.icon}
                          size={18}
                          strokeWidth={2}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        {/* Sound Toggle Footer */}
        <div className="mt-auto p-2 border-t-[0.5px] group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs text-muted-foreground">Sound</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors cursor-pointer"
                  >
                    <HugeiconsIcon
                      icon={isMuted ? VolumeMute01Icon : VolumeHighIcon}
                      size={16}
                      strokeWidth={2}
                      className="text-muted-foreground"
                    />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{isMuted ? "Unmute sounds" : "Mute sounds"}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </Sidebar>

      {/* Global Search Dialog */}
      <GlobalSearch open={showSearch} onOpenChange={setShowSearch} />

      {/* Settings Modal */}
      <SettingsModal open={showSettings} onOpenChange={setShowSettings} />
    </>
  );
}
