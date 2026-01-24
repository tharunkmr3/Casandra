"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api, type Study, type Product } from "@/lib/api";
import { toast } from "sonner";

export function useStudyDetail() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slugArray = params.id as string[] | undefined;
  const studyId = slugArray?.[0] || "";
  const isNewStudy = searchParams.get("new") === "true";

  const [study, setStudy] = useState<Study | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(`study-tab-${studyId}`) || "task-flow";
    }
    return "task-flow";
  });
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [autoStartStudy, setAutoStartStudy] = useState(false);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitle, setEditingTitle] = useState("");

  // Move study state
  const [products, setProducts] = useState<Product[]>([]);
  const [isMoving, setIsMoving] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  // Save selected tab to localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(`study-tab-${studyId}`, activeTab);
    }
  }, [activeTab, studyId]);

  const fetchStudy = useCallback(async () => {
    try {
      const response = await api.getStudy(studyId);
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [studyId]);

  useEffect(() => {
    fetchStudy();
  }, [fetchStudy]);

  // Fetch products for move study feature
  const fetchProducts = useCallback(async () => {
    try {
      const response = await api.getProducts({ limit: 100 });
      if (response.success && response.data) {
        setProducts(response.data.items);
      }
    } catch {
      // Handle error
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Auto-trigger rename mode for newly created studies
  useEffect(() => {
    if (isNewStudy && study && !isLoading) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
      router.replace(`/studies/${studyId}`, { scroll: false });
    }
  }, [isNewStudy, study, isLoading, studyId, router]);

  const handleEndStudy = useCallback(async () => {
    if (!study || study.status !== "active") return;
    setIsUpdating(true);
    try {
      const response = await api.updateStudy(study.id, { status: "ended" });
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsUpdating(false);
    }
  }, [study]);

  const handleUnpublish = useCallback(async () => {
    if (!study || study.status !== "active") return;
    setIsUpdating(true);
    try {
      const response = await api.updateStudy(study.id, { status: "draft" });
      if (response.success && response.data) {
        setStudy(response.data);
        toast.success("Study unpublished");
      }
    } catch {
      toast.error("Failed to unpublish study");
    } finally {
      setIsUpdating(false);
    }
  }, [study]);

  const handleDelete = useCallback(async () => {
    if (!study) return;
    setIsDeleting(true);
    try {
      const response = await api.deleteStudy(study.id);
      if (response.success) {
        router.push("/home");
      }
    } catch {
      // Handle error
    } finally {
      setIsDeleting(false);
    }
  }, [study, router]);

  const handlePreview = useCallback(() => {
    const previewUrl = `${window.location.origin}/preview/study/${studyId}`;

    if (
      typeof window !== "undefined" &&
      (window as unknown as { electronAPI?: { openExternal: (url: string) => void } }).electronAPI
        ?.openExternal
    ) {
      (
        window as unknown as { electronAPI: { openExternal: (url: string) => void } }
      ).electronAPI.openExternal(previewUrl);
    } else {
      window.open(previewUrl, "_blank");
    }
  }, [studyId]);

  const handleRename = useCallback(() => {
    if (study) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
    }
  }, [study]);

  const handleDuplicate = useCallback(async () => {
    if (!study) return;
    try {
      const response = await api.createStudy({
        product_id: study.product_id,
        name: `${study.name} (Copy)`,
        study_type: study.study_type,
        goal: study.goal || undefined,
        instructions: study.instructions || undefined,
      });
      if (response.success && response.data) {
        router.push(`/studies/${response.data.id}`);
      }
    } catch {
      // Handle error
    }
  }, [study, router]);

  const handleMoveStudy = useCallback(
    async (productId: string) => {
      if (!study || productId === study.product_id) return;
      setIsMoving(true);
      try {
        const response = await api.updateStudy(study.id, { product_id: productId });
        if (response.success && response.data) {
          setStudy(response.data);
          const product = products.find((p) => p.id === productId);
          toast.success(`Study moved to ${product?.name || "new product"}`);
        }
      } catch {
        toast.error("Failed to move study");
      } finally {
        setIsMoving(false);
      }
    },
    [study, products]
  );

  const handleStartStudyClick = useCallback(() => {
    setShowConfigPanel(true);
    setAutoStartStudy(true);
  }, []);

  const handleStartComplete = useCallback(
    (success: boolean) => {
      setAutoStartStudy(false);
      if (success) {
        fetchStudy();
      }
    },
    [fetchStudy]
  );

  // Title editing handlers
  const handleTitleDoubleClick = useCallback(() => {
    if (study) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
    }
  }, [study]);

  const handleTitleEditComplete = useCallback(async () => {
    if (!study || !editingTitle.trim()) {
      setIsEditingTitle(false);
      return;
    }

    if (editingTitle.trim() === study.name) {
      setIsEditingTitle(false);
      return;
    }

    try {
      const response = await api.updateStudy(study.id, { name: editingTitle.trim() });
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsEditingTitle(false);
    }
  }, [study, editingTitle]);

  const handleTitleEditCancel = useCallback(() => {
    setIsEditingTitle(false);
    setEditingTitle("");
  }, []);

  return {
    // Data
    study,
    studyId,
    products,
    isLoading,
    isDeleting,
    isUpdating,
    isMoving,
    activeTab,
    autoStartStudy,
    showDeleteDialog,
    showConfigPanel,
    isEditingTitle,
    editingTitle,
    productSearch,

    // Setters
    setActiveTab,
    setShowDeleteDialog,
    setShowConfigPanel,
    setEditingTitle,
    setProductSearch,

    // Handlers
    fetchStudy,
    handleEndStudy,
    handleUnpublish,
    handleDelete,
    handlePreview,
    handleRename,
    handleDuplicate,
    handleMoveStudy,
    handleStartStudyClick,
    handleStartComplete,
    handleTitleDoubleClick,
    handleTitleEditComplete,
    handleTitleEditCancel,
  };
}
