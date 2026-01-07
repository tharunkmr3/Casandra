"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Home01Icon,
  Settings01Icon,
  Logout01Icon,
  CreditCardIcon,
  PackageIcon,
  UserGroupIcon,
  Store01Icon,
  Add01Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";
import { ChevronUp, ChevronDown } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarGroupAction,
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
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { api, type Product } from "@/lib/api";
import { CreateProductDialog } from "@/components/products/create-product-dialog";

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
    title: "Billing",
    href: "/billing",
    icon: CreditCardIcon,
  },
  {
    title: "Vendors",
    href: "/vendors",
    icon: Store01Icon,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const navRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [showCreateProductDialog, setShowCreateProductDialog] = useState(false);
  const [isCreatingStudy, setIsCreatingStudy] = useState(false);

  const fetchProducts = useCallback(async () => {
    const res = await api.getProducts({ limit: 10 });
    if (res.success && res.data) {
      setProducts(res.data.items);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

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

  const handleCreateStudy = async (productId: string) => {
    setIsCreatingStudy(true);
    try {
      const response = await api.createStudy({
        product_id: productId,
        name: "Untitled",
        study_type: "combined",
      });
      if (response.success && response.data) {
        router.push(`/studies/${response.data.id}`);
      }
    } catch {
      // Handle error
    } finally {
      setIsCreatingStudy(false);
    }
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
    <Sidebar collapsible="icon">
      {/* User Profile Header */}
      <SidebarHeader className="p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center justify-between gap-2 rounded-lg p-1 pr-2 text-left transition-colors hover:bg-foreground/10 data-[state=open]:bg-foreground/10 cursor-pointer overflow-hidden outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0 border-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-md">
              <div className="flex items-center gap-3 min-w-0 flex-1 group-data-[collapsible=icon]:flex-none">
                <Avatar size="lg" className="rounded-lg after:rounded-md border-none shrink-0 group-data-[collapsible=icon]:size-6 group-data-[collapsible=icon]:text-[10px] group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:after:rounded-md ">
                  <AvatarImage src="" alt={user?.name || user?.email} className="rounded-md border-none" />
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
                <span className="truncate text-[13px] font-medium">
                  {user?.name || "Workspace"}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  Free plan
                </span>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer hover:bg-foreground/10!">
              <Link href="/settings">
                <HugeiconsIcon icon={Settings01Icon} size={16} strokeWidth={2} />
                <span>Settings</span>
              </Link>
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

        {/* New Study Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="w-full cursor-pointer h-9 dark:hover:bg-foreground/10 dark:bg-muted animate-in fade-in-0 duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:rounded-md"
              variant="secondary"
              disabled={isCreatingStudy}
            >
              {isCreatingStudy ? (
                <HugeiconsIcon icon={Loading03Icon} size={16} strokeWidth={2} className="animate-spin -ml-4 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:size-4" />
              ) : (
                <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} className="-ml-4 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:size-4" />
              )}
              <span className="group-data-[collapsible=icon]:hidden text-[13px]">New study</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="bottom"
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg"
          >
            <div className="px-2 py-1.5">
              <p className="text-xs text-muted-foreground">Select a product</p>
            </div>
            <DropdownMenuSeparator />
            {products.length === 0 ? (
              <DropdownMenuItem
                onClick={() => setShowCreateProductDialog(true)}
                className="cursor-pointer hover:bg-foreground/10!"
              >
                <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
                <span>Create a product first</span>
              </DropdownMenuItem>
            ) : (
              products.map((product) => (
                <DropdownMenuItem
                  key={product.id}
                  onClick={() => handleCreateStudy(product.id)}
                  className="cursor-pointer hover:bg-foreground/10!"
                >
                  {product.logo_url ? (
                    <Image
                      src={product.logo_url}
                      alt={product.name}
                      width={16}
                      height={16}
                      className="size-4 shrink-0 rounded object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex size-4 shrink-0 items-center justify-center rounded bg-muted/50">
                      <HugeiconsIcon icon={PackageIcon} size={12} strokeWidth={2} />
                    </div>
                  )}
                  <span className="truncate">{product.name}</span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      <SidebarContent ref={navRef}>
        {/* Main Navigation */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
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

        <SidebarSeparator />

        {/* Products Section */}
        <SidebarGroup>
          <SidebarGroupLabel>
            Products
          </SidebarGroupLabel>
          <Tooltip delayDuration={2000}>
            <TooltipTrigger asChild>
              <SidebarGroupAction 
                className="-mt-1.5 cursor-pointer"
                onClick={() => setShowCreateProductDialog(true)}
              >
                <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
                <span className="sr-only">Add Product</span>
              </SidebarGroupAction>
            </TooltipTrigger>
            <TooltipContent side="right">Add Product</TooltipContent>
          </Tooltip>
          <SidebarGroupContent>
            <SidebarMenu>
              {products.length === 0 ? (
                <SidebarMenuItem data-nav-item>
                  <SidebarMenuButton
                    className="cursor-pointer text-muted-foreground"
                    onClick={() => setShowCreateProductDialog(true)}
                  >
                    <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
                    <span>Add product</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : (
                products.map((product) => (
                  <SidebarMenuItem key={product.id} data-nav-item>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(`/products/${product.id}`)}
                      tooltip={product.name}
                      className="cursor-pointer"
                    >
                      <Link href={`/products/${product.id}`}>
                        {product.logo_url ? (
                          <Image
                            src={product.logo_url}
                            alt={product.name}
                            width={16}
                            height={16}
                            className="size-4 shrink-0 rounded object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="flex size-4 shrink-0 items-center justify-center rounded bg-muted/50 text-foreground">
                            <HugeiconsIcon icon={PackageIcon} size={12} strokeWidth={2} />
                          </div>
                        )}
                        <span className="truncate">{product.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Theme Toggle Footer */}
      <div className="mt-auto p-2 border-t-[0.5px] group-data-[collapsible=icon]:hidden">
        <div className="flex items-center justify-between px-2">
          <span className="text-xs text-muted-foreground">Theme</span>
          <ThemeToggle />
        </div>
      </div>

      {/* Create Product Dialog */}
      <CreateProductDialog
        open={showCreateProductDialog}
        onOpenChange={setShowCreateProductDialog}
        onSuccess={fetchProducts}
      />
    </Sidebar>
  );
}
