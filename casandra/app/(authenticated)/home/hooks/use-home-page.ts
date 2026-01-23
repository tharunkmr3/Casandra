"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { api, type Product, type Study } from "@/lib/api";

export function useHomePage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [studies, setStudies] = useState<Study[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<string>("recent");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterProduct, setFilterProduct] = useState<string>("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingStudyId, setEditingStudyId] = useState<string | null>(null);
  const [hoveredStudyId, setHoveredStudyId] = useState<string | null>(null);
  const [isCreatingStudy, setIsCreatingStudy] = useState(false);
  const [showCreateProductDialog, setShowCreateProductDialog] = useState(false);

  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const initialLoadDone = useRef(false);

  const fetchStudies = useCallback(
    async (search?: string, status?: string, productId?: string) => {
      if (!initialLoadDone.current) {
        setIsLoading(true);
      }

      try {
        const studiesRes = await api.getStudies({
          limit: 100,
          search: search || undefined,
          status: status !== "all" ? status : undefined,
          product_id: productId !== "all" ? productId : undefined,
        });

        if (studiesRes.success && studiesRes.data) {
          setStudies(studiesRes.data.items);
        }

        initialLoadDone.current = true;
      } catch {
        // Handle error
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const fetchProducts = useCallback(async () => {
    try {
      const productsRes = await api.getProducts({ limit: 100 });
      if (productsRes.success && productsRes.data) {
        setProducts(productsRes.data.items);
      }
    } catch {
      // Handle error
    }
  }, []);

  // Initial load - fetch products once
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Fetch studies when search, status, or product filter changes
  useEffect(() => {
    fetchStudies(searchQuery, filterStatus, filterProduct);
  }, [searchQuery, filterStatus, filterProduct, fetchStudies]);

  // Animation effect
  useEffect(() => {
    if (!isLoading && !hasAnimated.current) {
      hasAnimated.current = true;

      if (contentRef.current) {
        gsap.fromTo(
          contentRef.current.children,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.05,
            ease: "power3.out",
          }
        );
      }
    }
  }, [isLoading]);

  // Get product name by ID
  const getProductName = useCallback(
    (productId: string) => {
      const product = products.find((p) => p.id === productId);
      return product?.name || "";
    },
    [products]
  );

  // Sort studies (filtering is done via API)
  const filteredStudies = useMemo(() => {
    const sorted = [...studies];

    if (sortBy === "recent") {
      sorted.sort(
        (a, b) =>
          new Date(b.updated_at || b.created_at).getTime() -
          new Date(a.updated_at || a.created_at).getTime()
      );
    } else if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "progress") {
      sorted.sort((a, b) => (b.completion_rate || 0) - (a.completion_rate || 0));
    }

    return sorted;
  }, [studies, sortBy]);

  const handleDeleteStudy = useCallback(
    async (studyId: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      await api.deleteStudy(studyId);
      fetchStudies(searchQuery, filterStatus);
    },
    [searchQuery, filterStatus, fetchStudies]
  );

  const handleDuplicateStudy = useCallback(
    async (study: Study, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const response = await api.createStudy({
        product_id: study.product_id,
        name: `${study.name} (Copy)`,
        goal: study.goal || undefined,
        instructions: study.instructions || undefined,
        study_type: study.study_type,
      });
      if (response.success) {
        fetchStudies(searchQuery, filterStatus);
      }
    },
    [searchQuery, filterStatus, fetchStudies]
  );

  const handleRenameStudy = useCallback(
    async (studyId: string, newName: string) => {
      try {
        await api.updateStudy(studyId, { name: newName });
        setStudies((prev) =>
          prev.map((s) => (s.id === studyId ? { ...s, name: newName } : s))
        );
      } catch {
        // Handle error
      } finally {
        setEditingStudyId(null);
      }
    },
    []
  );

  const handleStartRename = useCallback((studyId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingStudyId(studyId);
  }, []);

  const handleCreateStudy = useCallback(
    async (productId: string) => {
      setIsCreatingStudy(true);
      try {
        const response = await api.createStudy({
          product_id: productId,
          name: "Untitled",
          study_type: "combined",
        });
        if (response.success && response.data) {
          router.push(`/studies/${response.data.id}?new=true`);
        }
      } catch {
        // Handle error
      } finally {
        setIsCreatingStudy(false);
      }
    },
    [router]
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      setSearchQuery(value);
    }, 300);
  }, []);

  return {
    // Data
    products,
    studies: filteredStudies,
    isLoading,
    sortBy,
    filterStatus,
    filterProduct,
    searchInput,
    editingStudyId,
    hoveredStudyId,
    isCreatingStudy,
    showCreateProductDialog,

    // Refs
    contentRef,

    // Setters
    setSortBy,
    setFilterStatus,
    setFilterProduct,
    setEditingStudyId,
    setHoveredStudyId,
    setShowCreateProductDialog,

    // Handlers
    handleDeleteStudy,
    handleDuplicateStudy,
    handleRenameStudy,
    handleStartRename,
    handleCreateStudy,
    handleSearchChange,
    fetchProducts,
    getProductName,
  };
}
