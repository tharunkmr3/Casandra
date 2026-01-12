"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoreVerticalIcon,
  Edit02Icon,
  Delete02Icon,
  ChartLineData03Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import type { Product } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  index: number;
}

export function ProductCard({ product, onEdit, onDelete, index }: ProductCardProps) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        y: -4,
        duration: 0.2,
        ease: "power2.out",
      });
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        y: 0,
        duration: 0.2,
        ease: "power2.out",
      });
    }
  };

  const handleCardClick = () => {
    router.push(`/products/${product.id}`);
  };

  return (
    <Card
      ref={cardRef}
      className={cn(
        "relative overflow-hidden rounded-lg border-[0.5px] cursor-pointer transition-all duration-200",
        "hover:border-border/80 hover:shadow-lg"
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
      style={{
        opacity: 0,
        animation: `fadeInUp 0.5s ease-out ${index * 0.05}s forwards`,
      }}
    >
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] to-transparent pointer-events-none" />

      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          {/* Product logo/avatar */}
          <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-muted to-muted/50 border-[0.5px] border-border">
            {product.logo_url ? (
              <img
                src={product.logo_url}
                alt={product.name}
                className="size-8 rounded object-cover"
              />
            ) : (
              <span className="text-lg font-semibold text-muted-foreground">
                {product.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          {/* Product info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate">{product.name}</h3>
                {product.description && (
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                    {product.description}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "size-7 p-0 opacity-0 transition-opacity",
                        isHovered && "opacity-100"
                      )}
                    >
                      <HugeiconsIcon icon={MoreVerticalIcon} size={16} strokeWidth={2} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(product);
                      }}
                      className="cursor-pointer"
                    >
                      <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
                      <span>Edit product</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(product);
                      }}
                      className="cursor-pointer text-destructive focus:text-destructive"
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
                      <span>Delete product</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-4 mt-4">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <HugeiconsIcon icon={ChartLineData03Icon} size={14} strokeWidth={2} />
                    <span className="tabular-nums">{product.total_studies || 0}</span>
                    <span>studies</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{product.active_studies || 0} active studies</p>
                </TooltipContent>
              </Tooltip>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <HugeiconsIcon icon={UserGroupIcon} size={14} strokeWidth={2} />
                <span className="tabular-nums">{product.total_responses || 0}</span>
                <span>responses</span>
              </div>

              {/* View arrow - appears on hover */}
              <div
                className={cn(
                  "ml-auto flex items-center gap-1 text-xs font-medium text-primary transition-all duration-200",
                  isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
                )}
              >
                <span>View</span>
                <ChevronRight className="size-3.5" />
              </div>
            </div>
          </div>
        </div>
      </CardContent>

      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </Card>
  );
}

