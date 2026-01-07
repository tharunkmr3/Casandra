"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Edit02Icon,
  Delete02Icon,
  Add01Icon,
  ChartLineData03Icon,
  UserGroupIcon,
  Clock01Icon,
  CheckmarkCircle02Icon,
  LinkSquare01Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StatsCard } from "@/components/shared";
import {
  ProductRolesSection,
  ProductLocationsSection,
  ProductParticipantsSection,
  EditProductDialog,
} from "@/components/products/product-detail";
import {
  api,
  type Product,
  type Study,
  type ProductRole,
  type ProductLocation,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;

  const [product, setProduct] = useState<Product | null>(null);
  const [studies, setStudies] = useState<Study[]>([]);
  const [roles, setRoles] = useState<ProductRole[]>([]);
  const [locations, setLocations] = useState<ProductLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCreatingStudy, setIsCreatingStudy] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [activeTab, setActiveTab] = useState("studies");

  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  const fetchProduct = useCallback(async () => {
    if (!productId) return;

    setIsLoading(true);
    try {
      const [productRes, studiesRes, rolesRes, locationsRes] = await Promise.all([
        api.getProduct(productId),
        api.getStudies({ product_id: productId, limit: 10 }),
        api.getProductRoles(productId),
        api.getProductLocations(productId),
      ]);

      if (productRes.success && productRes.data) {
        setProduct(productRes.data);
      } else {
        router.push("/home");
      }

      if (studiesRes.success && studiesRes.data) {
        setStudies(studiesRes.data.items);
      }

      if (rolesRes.success && rolesRes.data) {
        setRoles(rolesRes.data);
      }

      if (locationsRes.success && locationsRes.data) {
        setLocations(locationsRes.data);
      }
    } catch {
      router.push("/home");
    } finally {
      setIsLoading(false);
    }
  }, [productId, router]);

  const fetchRoles = useCallback(async () => {
    const res = await api.getProductRoles(productId);
    if (res.success && res.data) {
      setRoles(res.data);
    }
  }, [productId]);

  const fetchLocations = useCallback(async () => {
    const res = await api.getProductLocations(productId);
    if (res.success && res.data) {
      setLocations(res.data);
    }
  }, [productId]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  useEffect(() => {
    if (!isLoading && product && !hasAnimated.current) {
      hasAnimated.current = true;

      if (headerRef.current) {
        gsap.fromTo(
          headerRef.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }
        );
      }

      if (contentRef.current) {
        gsap.fromTo(
          contentRef.current.children,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.1,
            delay: 0.2,
            ease: "power3.out",
          }
        );
      }
    }
  }, [isLoading, product]);

  const handleCreateStudy = async () => {
    if (!product) return;
    
    setIsCreatingStudy(true);
    try {
      const response = await api.createStudy({
        product_id: product.id,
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

  const handleDelete = async () => {
    if (!product) return;

    setIsDeleting(true);
    try {
      const res = await api.deleteProduct(product.id);
      if (res.success) {
        router.push("/home");
      }
    } catch {
      // Error handling
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const statusColors = {
    draft: "bg-slate-100 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300",
    active: "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400",
    paused: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-400",
    completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400",
    archived: "bg-slate-100 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400",
  };


  if (isLoading) {
    return (
      <>
        <PageHeader title="Loading..." />
        <MainPanel>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
            <Skeleton className="h-64" />
          </div>
        </MainPanel>
      </>
    );
  }

  if (!product) {
    return null;
  }

  const activeStudies = studies.filter((s) => s.status === "active").length;
  const totalResponses = studies.reduce((acc, s) => acc + (s.total_responses || 0), 0);

  return (
    <>
      <PageHeader breadcrumbs={[{ label: product.name }]}>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={() => setShowEditDialog(true)}
              >
                <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Edit product</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-8 cursor-pointer text-destructive hover:text-destructive"
                onClick={() => setShowDeleteDialog(true)}
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete product</TooltipContent>
          </Tooltip>
        </div>
      </PageHeader>
      <MainPanel>
        <div className="space-y-6">
          {/* Product Header */}
          <div
            ref={headerRef}
            className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="flex size-16 items-center justify-center rounded-xl border-[0.5px] border-border bg-muted/50">
                {product.logo_url ? (
                  <Image
                    src={product.logo_url}
                    alt={product.name}
                    className="size-12 rounded-lg object-cover"
                    width={48}
                    height={48}
                  />
                ) : (
                  <span className="text-2xl font-semibold text-muted-foreground">
                    {product.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <h2 className="text-xl font-semibold">{product.name}</h2>
                {product.description && (
                  <p className="text-sm text-muted-foreground mt-1 max-w-md">
                    {product.description}
                  </p>
                )}
                {product.url && (
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary hover:underline mt-1"
                  >
                    <HugeiconsIcon icon={LinkSquare01Icon} size={14} strokeWidth={2} />
                    {product.url}
                  </a>
                )}
              </div>
            </div>

            <Button onClick={handleCreateStudy} disabled={isCreatingStudy} className="cursor-pointer">
              {isCreatingStudy ? (
                <HugeiconsIcon icon={Loading03Icon} size={16} strokeWidth={2} className="animate-spin" />
              ) : (
                <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
              )}
              New Study
            </Button>
          </div>

          {/* Stats */}
          <div ref={contentRef} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatsCard
                title="Total Studies"
                value={studies.length}
                icon={ChartLineData03Icon}
                delay={0}
              />
              <StatsCard
                title="Active Studies"
                value={activeStudies}
                icon={CheckmarkCircle02Icon}
                delay={1}
              />
              <StatsCard
                title="Total Responses"
                value={totalResponses}
                icon={UserGroupIcon}
                delay={2}
              />
              <StatsCard
                title="Created"
                value={new Date(product.created_at).toLocaleDateString()}
                icon={Clock01Icon}
                delay={3}
              />
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="studies" className="cursor-pointer">
                  Studies ({studies.length})
                </TabsTrigger>
                <TabsTrigger value="participants" className="cursor-pointer">
                  Participants
                </TabsTrigger>
                <TabsTrigger value="settings" className="cursor-pointer">
                  Roles & Locations
                </TabsTrigger>
              </TabsList>

              <TabsContent value="studies" className="mt-4">
                <Card className="rounded-lg border-[0.5px] gap-0 pb-0">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-base font-semibold">Studies</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {studies.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="flex size-12 items-center justify-center rounded-xl bg-muted/50 mb-3">
                          <HugeiconsIcon
                            icon={ChartLineData03Icon}
                            size={24}
                            strokeWidth={1.5}
                            className="text-muted-foreground"
                          />
                        </div>
                        <p className="text-sm font-medium mb-1">No studies yet</p>
                        <p className="text-xs text-muted-foreground mb-4">
                          Create your first study for this product
                        </p>
                        <Button onClick={handleCreateStudy} disabled={isCreatingStudy} size="sm" className="cursor-pointer">
                          {isCreatingStudy ? (
                            <HugeiconsIcon icon={Loading03Icon} size={14} strokeWidth={2} className="animate-spin" />
                          ) : (
                            <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
                          )}
                          Create Study
                        </Button>
                      </div>
                    ) : (
                      <div>
                        {studies.map((study, index) => (
                          <div key={study.id}>
                            <Link
                              href={`/studies/${study.id}`}
                              className="flex items-center justify-between gap-4 py-4 transition-colors hover:bg-muted/30 -mx-6 px-6 cursor-pointer group"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium">{study.name}</p>
                                {study.goal && (
                                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                    {study.goal}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-left shrink-0 w-[240px]">
                                <div className="flex items-center gap-2 w-[70px]">
                                    <Badge
                                    variant="secondary"
                                    className={cn(
                                        "text-[10px] px-1.5 py-0 capitalize justify-center",
                                        statusColors[study.status]
                                    )}
                                    >
                                    {study.status}
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-3 w-[140px]">
                                  <Progress
                                    value={
                                      study.target_responses
                                        ? (study.total_responses / study.target_responses) * 100
                                        : 0
                                    }
                                    className="h-1 flex-1"
                                  />
                                  <span className="text-xs tabular-nums whitespace-nowrap">
                                    {study.total_responses}/{study.target_responses || 0}
                                  </span>
                                </div>
                                <ChevronRight className="size-4 text-muted-foreground opacity-0 -translate-x-2 transition-all group-hover:opacity-100 group-hover:translate-x-0" />
                              </div>
                            </Link>
                            {index < studies.length - 1 && (
                              <div className="border-b-[0.5px] border-[#e3e3e3] dark:border-[#202020]" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="participants" className="mt-4">
                <Card className="rounded-lg border-[0.5px]">
                  <CardContent className="pt-6">
                    <ProductParticipantsSection
                      productId={productId}
                      roles={roles}
                      locations={locations}
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="settings" className="mt-4 space-y-4">
                <Card className="rounded-lg border-[0.5px]">
                  <CardContent className="pt-6">
                    <ProductRolesSection
                      productId={productId}
                      roles={roles}
                      onRolesChange={fetchRoles}
                    />
                  </CardContent>
                </Card>

                <Card className="rounded-lg border-[0.5px]">
                  <CardContent className="pt-6">
                    <ProductLocationsSection
                      productId={productId}
                      locations={locations}
                      onLocationsChange={fetchLocations}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </MainPanel>

      {/* Edit Product Dialog */}
      <EditProductDialog
        product={product}
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        onSuccess={fetchProduct}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{product.name}&quot;? This action cannot be
              undone. All associated studies and data will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
