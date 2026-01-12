"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import ReactCrop, {
  type Crop,
  centerCrop,
  makeAspectCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Upload02Icon,
  Cancel01Icon,
  Tick01Icon,
  Image01Icon,
  RotateClockwiseIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface ImageCropperProps {
  value?: string;
  onChange: (url: string | null, file?: Blob) => void;
  onUpload?: (file: Blob) => Promise<string>;
  aspectRatio?: number;
  maxSize?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

function centerAspectCrop(
  mediaWidth: number,
  mediaHeight: number,
  aspect: number
) {
  return centerCrop(
    makeAspectCrop(
      {
        unit: "%",
        width: 90,
      },
      aspect,
      mediaWidth,
      mediaHeight
    ),
    mediaWidth,
    mediaHeight
  );
}

export function ImageCropper({
  value,
  onChange,
  onUpload,
  aspectRatio = 1,
  maxSize = 5 * 1024 * 1024,
  placeholder = "Upload image",
  disabled = false,
  className,
}: ImageCropperProps) {
  const [imgSrc, setImgSrc] = useState<string>("");
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<Crop>();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [scale, setScale] = useState(1);
  const [rotate, setRotate] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > maxSize) {
      alert(`File size must be less than ${Math.round(maxSize / 1024 / 1024)}MB`);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setImgSrc(reader.result?.toString() || "");
      setIsDialogOpen(true);
      setScale(1);
      setRotate(0);
    });
    reader.readAsDataURL(file);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { width, height } = e.currentTarget;
      setCrop(centerAspectCrop(width, height, aspectRatio));
    },
    [aspectRatio]
  );

  const getCroppedImg = useCallback(async (): Promise<Blob | null> => {
    const image = imgRef.current;
    if (!image || !completedCrop) return null;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    const pixelRatio = window.devicePixelRatio || 1;

    canvas.width = Math.floor(completedCrop.width * scaleX * pixelRatio);
    canvas.height = Math.floor(completedCrop.height * scaleY * pixelRatio);

    ctx.scale(pixelRatio, pixelRatio);
    ctx.imageSmoothingQuality = "high";

    const cropX = completedCrop.x * scaleX;
    const cropY = completedCrop.y * scaleY;

    const rotateRads = (rotate * Math.PI) / 180;
    const centerX = image.naturalWidth / 2;
    const centerY = image.naturalHeight / 2;

    ctx.save();

    ctx.translate(-cropX, -cropY);
    ctx.translate(centerX, centerY);
    ctx.rotate(rotateRads);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
    ctx.drawImage(image, 0, 0);

    ctx.restore();

    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => {
          resolve(blob);
        },
        "image/png",
        1
      );
    });
  }, [completedCrop, rotate, scale]);

  const handleCropComplete = async () => {
    const croppedBlob = await getCroppedImg();
    if (!croppedBlob) return;

    setIsUploading(true);
    try {
      if (onUpload) {
        const url = await onUpload(croppedBlob);
        onChange(url);
      } else {
        const url = URL.createObjectURL(croppedBlob);
        onChange(url, croppedBlob);
      }
      setIsDialogOpen(false);
      setImgSrc("");
    } catch (error) {
      console.error("Upload failed:", error);
      alert("Failed to upload image. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = () => {
    onChange(null);
  };

  const handleDialogClose = () => {
    setIsDialogOpen(false);
    setImgSrc("");
    setCrop(undefined);
    setCompletedCrop(undefined);
    setScale(1);
    setRotate(0);
  };

  useEffect(() => {
    return () => {
      if (value && value.startsWith("blob:")) {
        URL.revokeObjectURL(value);
      }
    };
  }, [value]);

  return (
    <>
      <div className={cn("space-y-2", className)}>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled}
        />

        {value ? (
          <div className="relative group">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border-[0.5px] border-border">
              <div className="relative size-14 rounded-lg overflow-hidden border-[0.5px] border-border bg-background shrink-0">
                <img
                  src={value}
                  alt="Uploaded logo"
                  className="size-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">Logo uploaded</p>
                <p className="text-xs text-muted-foreground">
                  Click to change or remove
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-8 p-0 cursor-pointer"
                      onClick={() => inputRef.current?.click()}
                      disabled={disabled}
                    >
                      <HugeiconsIcon icon={Upload02Icon} size={16} strokeWidth={2} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Change logo</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-8 p-0 text-destructive hover:text-destructive cursor-pointer"
                      onClick={handleRemove}
                      disabled={disabled}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Remove logo</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
            className={cn(
              "w-full flex flex-col items-center justify-center gap-2 p-6 rounded-lg border-[0.5px] border-dashed border-border",
              "bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer",
              "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
              <HugeiconsIcon
                icon={Image01Icon}
                size={20}
                strokeWidth={2}
                className="text-muted-foreground"
              />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium">{placeholder}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                PNG, JPG, or WebP (max {Math.round(maxSize / 1024 / 1024)}MB)
              </p>
            </div>
          </button>
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop Image</DialogTitle>
            <DialogDescription>
              Adjust the crop area to select the portion of the image you want to use
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {imgSrc && (
              <div className="relative bg-muted/50 rounded-lg overflow-hidden flex items-center justify-center min-h-[300px]">
                <ReactCrop
                  crop={crop}
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  onComplete={(c) => setCompletedCrop(c)}
                  aspect={aspectRatio}
                  circularCrop={false}
                  className="max-h-[400px]"
                >
                  <img
                    ref={imgRef}
                    src={imgSrc}
                    alt="Crop preview"
                    onLoad={onImageLoad}
                    style={{
                      transform: `scale(${scale}) rotate(${rotate}deg)`,
                      maxHeight: "400px",
                      objectFit: "contain",
                    }}
                  />
                </ReactCrop>
              </div>
            )}

            <div className="flex items-center justify-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-9 p-0 cursor-pointer"
                    onClick={() => setScale((s) => Math.max(0.5, s - 0.1))}
                  >
                    <HugeiconsIcon icon={ZoomOutAreaIcon} size={16} strokeWidth={2} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Zoom out</TooltipContent>
              </Tooltip>
              <span className="text-xs text-muted-foreground w-12 text-center">
                {Math.round(scale * 100)}%
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-9 p-0 cursor-pointer"
                    onClick={() => setScale((s) => Math.min(2, s + 0.1))}
                  >
                    <HugeiconsIcon icon={ZoomInAreaIcon} size={16} strokeWidth={2} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Zoom in</TooltipContent>
              </Tooltip>
              <div className="w-px h-6 bg-border mx-2" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-9 p-0 cursor-pointer"
                    onClick={() => setRotate((r) => (r + 90) % 360)}
                  >
                    <HugeiconsIcon icon={RotateClockwiseIcon} size={16} strokeWidth={2} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Rotate 90°</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDialogClose}
              disabled={isUploading}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleCropComplete}
              disabled={isUploading || !completedCrop}
              className="cursor-pointer"
            >
              {isUploading ? (
                <>
                  <span className="size-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <HugeiconsIcon icon={Tick01Icon} size={16} strokeWidth={2} />
                  Apply
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

