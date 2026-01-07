"use client";

import { useState, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImageCropper } from "@/components/ui/image-cropper";
import { api, type Product } from "@/lib/api";

interface EditProductDialogProps {
  product: Product;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditProductDialog({
  product,
  open,
  onOpenChange,
  onSuccess,
}: EditProductDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoBlob, setLogoBlob] = useState<Blob | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    url: "",
    logo_url: "",
  });

  useEffect(() => {
    if (open && product) {
      setFormData({
        name: product.name,
        description: product.description || "",
        url: product.url || "",
        logo_url: product.logo_url || "",
      });
      setLogoBlob(null);
    }
  }, [open, product]);

  const handleLogoChange = (newUrl: string | null, file?: Blob) => {
    setFormData({ ...formData, logo_url: newUrl || "" });
    setLogoBlob(file || null);
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) return;
    setIsSubmitting(true);
    try {
      let finalLogoUrl = formData.logo_url;

      // If we have a new logo blob, upload it first
      if (logoBlob) {
        const uploadResponse = await api.uploadProductLogo(logoBlob, product.id);
        if (uploadResponse.success && uploadResponse.data) {
          finalLogoUrl = uploadResponse.data.url;
        } else {
          console.error("Logo upload failed:", uploadResponse);
          return;
        }
      }

      // Don't send blob URLs to the backend - only send actual uploaded URLs or null
      const logoToSave = finalLogoUrl?.startsWith("blob:") ? null : finalLogoUrl;

      const res = await api.updateProduct(product.id, {
        name: formData.name,
        description: formData.description || null,
        url: formData.url || null,
        logo_url: logoToSave || null,
      });
      if (res.success) {
        onOpenChange(false);
        onSuccess();
      } else {
        console.error("Product update failed:", res);
      }
    } catch (error) {
      console.error("Submit error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Product</DialogTitle>
          <DialogDescription>
            Update the product details below
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Name</Label>
            <Input
              id="product-name"
              placeholder="Product name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              placeholder="Brief description of your product"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-url">Website URL</Label>
            <Input
              id="product-url"
              type="url"
              placeholder="https://example.com"
              value={formData.url}
              onChange={(e) => setFormData({ ...formData, url: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Product Logo</Label>
            <ImageCropper
              value={formData.logo_url}
              onChange={handleLogoChange}
              aspectRatio={1}
              maxSize={5 * 1024 * 1024}
              placeholder="Upload logo"
              disabled={isSubmitting}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !formData.name.trim()}
            className="cursor-pointer"
          >
            {isSubmitting && (
              <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
            )}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
