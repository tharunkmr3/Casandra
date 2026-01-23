"use client";

import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon, PackageIcon } from "@hugeicons/core-free-icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Product } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "ended", label: "Ended" },
  { value: "completed", label: "Completed" },
];

interface HomeFiltersProps {
  filterStatus: string;
  filterProduct: string;
  sortBy: string;
  searchInput: string;
  products: Product[];
  onFilterStatusChange: (status: string) => void;
  onFilterProductChange: (productId: string) => void;
  onSortByChange: (sortBy: string) => void;
  onSearchChange: (value: string) => void;
}

export function HomeFilters({
  filterStatus,
  filterProduct,
  sortBy,
  searchInput,
  products,
  onFilterStatusChange,
  onFilterProductChange,
  onSortByChange,
  onSearchChange,
}: HomeFiltersProps) {
  return (
    <div className="flex items-center justify-between">
      {/* Tab-style status filter */}
      <div className="flex items-center gap-3">
        <div className="flex items-center">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => onFilterStatusChange(tab.value)}
              className={cn(
                "px-3 py-1 text-xs rounded-sm transition-colors cursor-pointer animate-in fade-in-0 zoom-in-95",
                filterStatus === tab.value
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Search */}
        <div className="relative flex items-center bg-foreground/10 rounded-sm px-2 py-1 min-w-[180px]">
          <HugeiconsIcon
            icon={Search01Icon}
            size={14}
            className="text-muted-foreground shrink-0"
          />
          <input
            type="text"
            placeholder="Search studies..."
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground ml-1.5 w-full"
          />
        </div>

        {/* Product filter */}
        <Select value={filterProduct} onValueChange={onFilterProductChange}>
          <SelectTrigger className="h-7 w-[160px] rounded-sm text-xs border-[0.5px]">
            <SelectValue placeholder="All products" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All products</SelectItem>
            {products.map((product) => (
              <SelectItem key={product.id} value={product.id}>
                <div className="flex items-center gap-2">
                  {product.logo_url ? (
                    <Image
                      src={product.logo_url}
                      alt={product.name}
                      width={14}
                      height={14}
                      className="size-3.5 shrink-0 rounded object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex size-3.5 shrink-0 items-center justify-center rounded bg-muted/50">
                      <HugeiconsIcon icon={PackageIcon} size={10} strokeWidth={2} />
                    </div>
                  )}
                  <span className="truncate">{product.name}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sort */}
        <Select value={sortBy} onValueChange={onSortByChange}>
          <SelectTrigger className="h-8 w-[140px] rounded-sm text-xs">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Last modified</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="progress">Progress</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
