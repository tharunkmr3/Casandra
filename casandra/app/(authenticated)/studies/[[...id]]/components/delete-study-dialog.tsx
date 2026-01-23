"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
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

interface DeleteStudyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studyName: string;
  isDeleting: boolean;
  onConfirm: () => void;
}

export function DeleteStudyDialog({
  open,
  onOpenChange,
  studyName,
  isDeleting,
  onConfirm,
}: DeleteStudyDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Study</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete &ldquo;{studyName}&rdquo;? This action cannot be undone.
            All responses and data will be permanently lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            disabled={isDeleting}
          >
            {isDeleting ? (
              <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin mr-2" />
            ) : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
