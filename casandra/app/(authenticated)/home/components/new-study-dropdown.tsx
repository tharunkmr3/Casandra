"use client";

import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Loading03Icon, PackageIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product } from "@/lib/api";

interface NewStudyDropdownProps {
  products: Product[];
  isCreatingStudy: boolean;
  onCreateStudy: (productId: string) => void;
  onShowCreateProductDialog: () => void;
}

export function NewStudyDropdown({
  products,
  isCreatingStudy,
  onCreateStudy,
  onShowCreateProductDialog,
}: NewStudyDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="lg"
          className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
          disabled={isCreatingStudy}
        >
          {isCreatingStudy ? (
            <HugeiconsIcon
              icon={Loading03Icon}
              size={16}
              strokeWidth={2}
              className="animate-spin"
            />
          ) : (
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
          )}
          New study
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-56 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg"
      >
        <div className="px-2 py-1.5">
          <p className="text-xs text-muted-foreground">Select a product</p>
        </div>
        <DropdownMenuSeparator />
        {products.length === 0 ? (
          <DropdownMenuItem
            onClick={onShowCreateProductDialog}
            className="cursor-pointer hover:bg-foreground/10!"
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
            <span>Create a product first</span>
          </DropdownMenuItem>
        ) : (
          <>
            {products.map((product) => (
              <DropdownMenuItem
                key={product.id}
                onClick={() => onCreateStudy(product.id)}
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
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onShowCreateProductDialog}
              className="cursor-pointer hover:bg-foreground/10!"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
              <span>Add product</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
