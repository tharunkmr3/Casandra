"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  Loading03Icon,
  Location01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api, type ProductLocation } from "@/lib/api";

interface ProductLocationsSectionProps {
  productId: string;
  locations: ProductLocation[];
  onLocationsChange: () => void;
}

export function ProductLocationsSection({
  productId,
  locations,
  onLocationsChange,
}: ProductLocationsSectionProps) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<ProductLocation | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    country: "",
    city: "",
    timezone: "",
  });

  const resetForm = () => {
    setFormData({ name: "", country: "", city: "", timezone: "" });
    setSelectedLocation(null);
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await api.createProductLocation(productId, formData);
      if (res.success) {
        setShowCreateDialog(false);
        resetForm();
        onLocationsChange();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedLocation || !formData.name.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await api.updateProductLocation(productId, selectedLocation.id, formData);
      if (res.success) {
        setShowEditDialog(false);
        resetForm();
        onLocationsChange();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedLocation) return;
    setIsSubmitting(true);
    try {
      const res = await api.deleteProductLocation(productId, selectedLocation.id);
      if (res.success) {
        setShowDeleteDialog(false);
        resetForm();
        onLocationsChange();
      }
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditDialog = (location: ProductLocation) => {
    setSelectedLocation(location);
    setFormData({
      name: location.name,
      country: location.country || "",
      city: location.city || "",
      timezone: location.timezone || "",
    });
    setShowEditDialog(true);
  };

  const openDeleteDialog = (location: ProductLocation) => {
    setSelectedLocation(location);
    setShowDeleteDialog(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Locations</h3>
          <p className="text-xs text-muted-foreground">
            Define locations for participants in this product
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowCreateDialog(true)}
          className="cursor-pointer"
        >
          <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
          Add Location
        </Button>
      </div>

      {locations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center border-[0.5px] border-dashed rounded-lg">
          <p className="text-sm text-muted-foreground mb-2">No locations defined yet</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowCreateDialog(true)}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
            Add First Location
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {locations.map((location) => (
            <div
              key={location.id}
              className="group flex items-center gap-2 rounded-lg border-[0.5px] border-border bg-muted/30 px-3 py-2"
            >
              <HugeiconsIcon
                icon={Location01Icon}
                size={14}
                strokeWidth={2}
                className="text-muted-foreground"
              />
              <div className="flex flex-col">
                <span className="text-sm font-medium">{location.name}</span>
                {(location.city || location.country) && (
                  <span className="text-[10px] text-muted-foreground">
                    {[location.city, location.country].filter(Boolean).join(", ")}
                  </span>
                )}
              </div>
              <div className="hidden items-center gap-1 group-hover:flex">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 cursor-pointer"
                      onClick={() => openEditDialog(location)}
                    >
                      <HugeiconsIcon icon={Edit02Icon} size={12} strokeWidth={2} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Edit location</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 cursor-pointer text-destructive hover:text-destructive"
                      onClick={() => openDeleteDialog(location)}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={12} strokeWidth={2} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Delete location</TooltipContent>
                </Tooltip>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Location</DialogTitle>
            <DialogDescription>
              Create a new location for participants in this product
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="location-name">Name</Label>
              <Input
                id="location-name"
                placeholder="e.g., US West Coast, Europe"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="location-country">Country (optional)</Label>
                <Input
                  id="location-country"
                  placeholder="e.g., United States"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location-city">City (optional)</Label>
                <Input
                  id="location-city"
                  placeholder="e.g., San Francisco"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location-timezone">Timezone (optional)</Label>
              <Input
                id="location-timezone"
                placeholder="e.g., America/Los_Angeles"
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false);
                resetForm();
              }}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isSubmitting || !formData.name.trim()}
              className="cursor-pointer"
            >
              {isSubmitting && (
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
              )}
              Create Location
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Location</DialogTitle>
            <DialogDescription>Update the location details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-location-name">Name</Label>
              <Input
                id="edit-location-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-location-country">Country (optional)</Label>
                <Input
                  id="edit-location-country"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-location-city">City (optional)</Label>
                <Input
                  id="edit-location-city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-location-timezone">Timezone (optional)</Label>
              <Input
                id="edit-location-timezone"
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditDialog(false);
                resetForm();
              }}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleEdit}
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

      {/* Delete Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Location</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{selectedLocation?.name}&quot;? Participants
              with this location will have their location unassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isSubmitting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              {isSubmitting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}



