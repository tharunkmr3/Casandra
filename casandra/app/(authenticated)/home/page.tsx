"use client";

import { PageHeader, MainPanel } from "@/components/dashboard";
import { CreateProductDialog } from "@/components/products/create-product-dialog";
import { useHomePage } from "./hooks";
import { HomeFilters, NewStudyDropdown, StudiesGrid } from "./components";

export default function HomePage() {
  const {
    products,
    studies,
    isLoading,
    sortBy,
    filterStatus,
    filterProduct,
    searchInput,
    editingStudyId,
    hoveredStudyId,
    isCreatingStudy,
    showCreateProductDialog,
    contentRef,
    setSortBy,
    setFilterStatus,
    setFilterProduct,
    setEditingStudyId,
    setHoveredStudyId,
    setShowCreateProductDialog,
    handleDeleteStudy,
    handleDuplicateStudy,
    handleRenameStudy,
    handleStartRename,
    handleCreateStudy,
    handleSearchChange,
    fetchProducts,
    getProductName,
  } = useHomePage();

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Home">
        <NewStudyDropdown
          products={products}
          isCreatingStudy={isCreatingStudy}
          onCreateStudy={handleCreateStudy}
          onShowCreateProductDialog={() => setShowCreateProductDialog(true)}
        />
      </PageHeader>

      <MainPanel>
        <div ref={contentRef} className="space-y-4">
          {/* Filters and Sort */}
          <HomeFilters
            filterStatus={filterStatus}
            filterProduct={filterProduct}
            sortBy={sortBy}
            searchInput={searchInput}
            products={products}
            onFilterStatusChange={setFilterStatus}
            onFilterProductChange={setFilterProduct}
            onSortByChange={setSortBy}
            onSearchChange={handleSearchChange}
          />

          {/* Studies Grid */}
          <StudiesGrid
            studies={studies}
            isLoading={isLoading}
            editingStudyId={editingStudyId}
            hoveredStudyId={hoveredStudyId}
            filterStatus={filterStatus}
            filterProduct={filterProduct}
            searchInput={searchInput}
            getProductName={getProductName}
            onHover={setHoveredStudyId}
            onRename={handleRenameStudy}
            onStartRename={handleStartRename}
            onDuplicate={handleDuplicateStudy}
            onDelete={handleDeleteStudy}
            onCancelEdit={() => setEditingStudyId(null)}
          />
        </div>
      </MainPanel>

      {/* Create Product Dialog */}
      <CreateProductDialog
        open={showCreateProductDialog}
        onOpenChange={setShowCreateProductDialog}
        onSuccess={fetchProducts}
      />
    </div>
  );
}
