"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  MoreHorizontalIcon,
  Edit02Icon,
  Link01Icon,
  Copy01Icon,
  ArrowTurnBackwardIcon,
  Settings03Icon,
  PlayIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { Study, Product } from "@/lib/api";

interface StudyHeaderActionsProps {
  study: Study;
  products: Product[];
  activeTab: string;
  isMoving: boolean;
  productSearch: string;
  onTabChange: (tab: string) => void;
  onProductSearchChange: (value: string) => void;
  onPreview: () => void;
  onCopyLink: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onMoveStudy: (productId: string) => void;
  onDelete: () => void;
  onOpenConfig: () => void;
}

export function StudyHeaderActions({
  study,
  products,
  activeTab,
  isMoving,
  productSearch,
  onTabChange,
  onProductSearchChange,
  onPreview,
  onCopyLink,
  onRename,
  onDuplicate,
  onMoveStudy,
  onDelete,
  onOpenConfig,
}: StudyHeaderActionsProps) {
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <div className="flex items-center gap-3">
      {/* Toggle group tabs in header */}
      <div className="flex items-center bg-muted/50 dark:bg-muted/30 rounded-md p-0.5 border-[0.5px] border-neutral-700 gap-px">
        {[
          { value: "task-flow", label: "Task Flow" },
          { value: "responses", label: "Responses" },
          { value: "insights", label: "Insights" },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => onTabChange(tab.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-all cursor-pointer hover:bg-neutral-700/50 ${
              activeTab === tab.value
                ? "bg-background dark:bg-neutral-700 text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* More dropdown */}
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-7.5 cursor-pointer rounded-sm data-[state=open]:bg-foreground/10"
              >
                <HugeiconsIcon icon={MoreHorizontalIcon} size={18} strokeWidth={2} />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">More options</TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          align="end"
          className="min-w-44 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg"
        >
          <DropdownMenuItem
            onSelect={() => {
              // Delay rename to ensure dropdown is fully closed and focus is restored
              setTimeout(onRename, 150);
            }}
            className="cursor-pointer hover:bg-foreground/10!"
          >
            <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
            <span>Rename</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onCopyLink} className="cursor-pointer hover:bg-foreground/10!">
            <HugeiconsIcon icon={Link01Icon} size={16} strokeWidth={2} />
            <span>Copy link</span>
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="cursor-pointer hover:bg-foreground/10!">
              <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={16} strokeWidth={2} />
              <span>Move study</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-56 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg p-1">
              <div className="px-2 py-1.5">
                <Input
                  placeholder="Search products..."
                  value={productSearch}
                  onChange={(e) => onProductSearchChange(e.target.value)}
                  className="h-8 text-xs"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <DropdownMenuSeparator />
              <div className="max-h-[200px] overflow-y-auto">
                {filteredProducts.map((product) => (
                  <DropdownMenuItem
                    key={product.id}
                    onClick={() => onMoveStudy(product.id)}
                    disabled={isMoving || product.id === study.product_id}
                    className="cursor-pointer hover:bg-foreground/10!"
                  >
                    <span className={product.id === study.product_id ? "text-muted-foreground" : ""}>
                      {product.name}
                      {product.id === study.product_id && " (current)"}
                    </span>
                  </DropdownMenuItem>
                ))}
                {filteredProducts.length === 0 && (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">No products found</div>
                )}
              </div>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem onClick={onDuplicate} className="cursor-pointer hover:bg-foreground/10!">
            <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={2} />
            <span>Duplicate</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDelete} className="cursor-pointer hover:bg-foreground/10!">
            <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
            <span>Delete</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="size-7.5 cursor-pointer rounded-sm"
            onClick={onPreview}
          >
            <HugeiconsIcon icon={PlayIcon} size={18} strokeWidth={2} />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Preview study</TooltipContent>
      </Tooltip>

      {/* Launch button - opens config panel */}
      <Button
        size="lg"
        className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
        onClick={onOpenConfig}
      >
        <HugeiconsIcon icon={Settings03Icon} size={14} strokeWidth={2} />
        Launch
      </Button>
    </div>
  );
}
