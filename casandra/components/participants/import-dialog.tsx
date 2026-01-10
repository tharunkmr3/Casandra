"use client";

import { useState, useRef, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Upload01Icon,
  Download01Icon,
  File01Icon,
  Cancel01Icon,
  Tick01Icon,
  Alert02Icon,
} from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type ImportState = "idle" | "selected" | "uploading" | "success" | "error";

interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

export function ImportDialog({ isOpen, onClose, onSuccess }: ImportDialogProps) {
  const [state, setState] = useState<ImportState>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = useCallback(() => {
    setState("idle");
    setFile(null);
    setProgress(0);
    setResult(null);
  }, []);

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelect = (selectedFile: File | null) => {
    if (!selectedFile) return;

    // Validate file type
    const allowedTypes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
    ];
    
    const isValid =
      allowedTypes.includes(selectedFile.type) ||
      selectedFile.name.endsWith(".xlsx") ||
      selectedFile.name.endsWith(".xls") ||
      selectedFile.name.endsWith(".csv");

    if (!isValid) {
      toast.error("Please select an Excel (.xlsx, .xls) or CSV file");
      return;
    }

    // Validate file size (10MB max)
    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    setFile(selectedFile);
    setState("selected");
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    handleFileSelect(droppedFile);
  };

  const handleImport = async () => {
    if (!file) return;

    setState("uploading");
    setProgress(20);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const response = await api.importParticipants(file);
      
      clearInterval(progressInterval);
      setProgress(100);

      if (response.success && response.data) {
        setResult(response.data);
        setState("success");
        onSuccess();
      } else {
        setState("error");
        setResult({
          imported: 0,
          skipped: 0,
          errors: [response.message || "Import failed"],
        });
      }
    } catch (error) {
      setState("error");
      setResult({
        imported: 0,
        skipped: 0,
        errors: [error instanceof Error ? error.message : "Import failed"],
      });
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await api.downloadParticipantTemplate();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "participants_template.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Template downloaded");
    } catch (error) {
      console.error("Failed to download template:", error);
      toast.error("Failed to download template");
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Upload Participants</DialogTitle>
          <DialogDescription>
            Bulk import participants from a spreadsheet file.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {/* Idle / File Selection State */}
          {(state === "idle" || state === "selected") && (
            <div className="space-y-4">
              {/* Supported formats */}
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Supported formats:</span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium">.xlsx</span>
                  <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium">.xls</span>
                  <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium">.csv</span>
                </div>
              </div>

              {/* Drop zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "relative flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed transition-colors cursor-pointer",
                  isDragging
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                    : "border-border hover:border-muted-foreground/50 hover:bg-muted/30"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                  className="hidden"
                />

                {file ? (
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-muted">
                      <HugeiconsIcon icon={File01Icon} size={24} className="text-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                        setState("idle");
                      }}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={14} />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="p-3 rounded-full bg-muted mb-3">
                      <HugeiconsIcon
                        icon={Upload01Icon}
                        size={24}
                        className="text-muted-foreground"
                      />
                    </div>
                    <p className="text-sm font-medium mb-1">
                      Drop your file here or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Max file size: 10MB
                    </p>
                  </>
                )}
              </div>

              {/* Download template */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                <div className="flex items-center gap-2 text-sm">
                  <HugeiconsIcon icon={Download01Icon} size={16} className="text-muted-foreground" />
                  <span className="text-muted-foreground">Need a template?</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs cursor-pointer"
                  onClick={handleDownloadTemplate}
                >
                  Download Template
                </Button>
              </div>

              {/* Format info */}
              <div className="text-xs text-muted-foreground space-y-1 p-3 rounded-lg bg-muted/30">
                <p className="font-medium text-foreground mb-2">File requirements:</p>
                <p>• First row must contain column headers</p>
                <p>• Required column: <span className="font-medium text-foreground">Email</span></p>
                <p>• Optional columns: First Name, Last Name, Phone, Status, Group, and any custom columns</p>
              </div>
            </div>
          )}

          {/* Uploading State */}
          {state === "uploading" && (
            <div className="py-8 space-y-4">
              <div className="flex flex-col items-center">
                <div className="animate-spin mb-4">
                  <HugeiconsIcon icon={Upload01Icon} size={32} className="text-blue-500" />
                </div>
                <p className="text-sm font-medium">Importing participants...</p>
                <p className="text-xs text-muted-foreground">
                  This may take a moment for large files
                </p>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          {/* Success State */}
          {state === "success" && result && (
            <div className="py-8 space-y-4">
              <div className="flex flex-col items-center">
                <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
                  <HugeiconsIcon
                    icon={Tick01Icon}
                    size={32}
                    className="text-green-600 dark:text-green-400"
                  />
                </div>
                <p className="text-sm font-medium text-green-600 dark:text-green-400">
                  Import Completed
                </p>
              </div>

              <div className="flex justify-center gap-8 text-center">
                <div>
                  <p className="text-2xl font-semibold">{result.imported}</p>
                  <p className="text-xs text-muted-foreground">Imported</p>
                </div>
                {result.skipped > 0 && (
                  <div>
                    <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400">
                      {result.skipped}
                    </p>
                    <p className="text-xs text-muted-foreground">Skipped</p>
                  </div>
                )}
              </div>

              {result.errors.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-2">
                    Some rows had issues:
                  </p>
                  <ul className="text-xs text-amber-600 dark:text-amber-400 space-y-1 max-h-24 overflow-y-auto">
                    {result.errors.map((error, i) => (
                      <li key={i}>• {error}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Error State */}
          {state === "error" && result && (
            <div className="py-8 space-y-4">
              <div className="flex flex-col items-center">
                <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
                  <HugeiconsIcon
                    icon={Alert02Icon}
                    size={32}
                    className="text-red-600 dark:text-red-400"
                  />
                </div>
                <p className="text-sm font-medium text-red-600 dark:text-red-400">
                  Import Failed
                </p>
              </div>

              {result.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900">
                  <ul className="text-xs text-red-600 dark:text-red-400 space-y-1">
                    {result.errors.map((error, i) => (
                      <li key={i}>• {error}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          {(state === "idle" || state === "selected") && (
            <>
              <Button variant="outline" onClick={handleClose} className="cursor-pointer">
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={!file}
                className="cursor-pointer"
              >
                <HugeiconsIcon icon={Upload01Icon} size={16} className="mr-2" />
                Import
              </Button>
            </>
          )}

          {(state === "success" || state === "error") && (
            <>
              <Button
                variant="outline"
                onClick={resetState}
                className="cursor-pointer"
              >
                Import Another
              </Button>
              <Button onClick={handleClose} className="cursor-pointer">
                Done
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
