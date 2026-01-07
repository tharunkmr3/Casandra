"use client";

import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  PackageIcon,
  Link01Icon,
} from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageCropper } from "@/components/ui/image-cropper";
import { api, type Product } from "@/lib/api";

interface CreateProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  editProduct?: Product | null;
}

export function CreateProductDialog({
  open,
  onOpenChange,
  onSuccess,
  editProduct,
}: CreateProductDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoBlob, setLogoBlob] = useState<Blob | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const isEditing = !!editProduct;

  useEffect(() => {
    if (editProduct) {
      setName(editProduct.name);
      setDescription(editProduct.description || "");
      setUrl(editProduct.url || "");
      setLogoUrl(editProduct.logo_url || "");
    } else {
      setName("");
      setDescription("");
      setUrl("");
      setLogoUrl("");
    }
    setLogoBlob(null);
    setError("");
  }, [editProduct, open]);

  useEffect(() => {
    if (open && formRef.current) {
      gsap.fromTo(
        formRef.current.children,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          stagger: 0.05,
          ease: "power2.out",
        }
      );
    }
  }, [open]);

  const handleLogoChange = (newUrl: string | null, file?: Blob) => {
    setLogoUrl(newUrl || "");
    setLogoBlob(file || null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      let finalLogoUrl = logoUrl;

      // If we have a new logo blob, upload it first
      if (logoBlob) {
        const uploadResponse = await api.uploadProductLogo(
          logoBlob,
          isEditing ? editProduct.id : undefined
        );
        if (uploadResponse.success && uploadResponse.data) {
          finalLogoUrl = uploadResponse.data.url;
        }
      }

      if (isEditing && editProduct) {
        await api.updateProduct(editProduct.id, {
          name,
          description: description || null,
          url: url || null,
          logo_url: finalLogoUrl || null,
        });
      } else {
        await api.createProduct({
          name,
          description: description || undefined,
          url: url || undefined,
          logo_url: finalLogoUrl || undefined,
        });
      }
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
              <HugeiconsIcon
                icon={PackageIcon}
                size={20}
                strokeWidth={2}
                className="text-primary"
              />
            </div>
            <div>
              <DialogTitle>
                {isEditing ? "Edit Product" : "Create Product"}
              </DialogTitle>
              <DialogDescription>
                {isEditing
                  ? "Update your product details"
                  : "Add a new product to manage your studies"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 pt-4">
          {error && (
            <div className="rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">Product Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Amazing Product"
              required
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A brief description of your product..."
              rows={3}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="url" className="flex items-center gap-2">
              <HugeiconsIcon icon={Link01Icon} size={14} strokeWidth={2} />
              Product URL
            </Label>
            <Input
              id="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label>Product Logo</Label>
            <ImageCropper
              value={logoUrl}
              onChange={handleLogoChange}
              aspectRatio={1}
              maxSize={5 * 1024 * 1024}
              placeholder="Upload logo"
              disabled={isLoading}
            />
          </div>

          <DialogFooter className="gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !name} className="cursor-pointer">
              {isLoading && (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  className="size-4 animate-spin"
                />
              )}
              {isEditing ? "Save Changes" : "Create Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
