"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { api, type User } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

interface GeneralTabProps {
  user: User | null;
  refreshUser: () => Promise<void>;
}

const inputClassName = "h-9 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";
const labelClassName = "text-xs text-muted-foreground mb-1.5 block";

export function GeneralTab({ user, refreshUser }: GeneralTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const profileAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  const [name, setName] = useState(user?.name || "");
  const [firstName, setFirstName] = useState(user?.first_name || "");
  const [lastName, setLastName] = useState(user?.last_name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [location, setLocation] = useState(user?.location || "");
  const [company, setCompany] = useState(user?.company || "");
  const [jobTitle, setJobTitle] = useState(user?.job_title || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url || null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Image cropping state
  const [showCropDialog, setShowCropDialog] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>();
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const cropImageRef = useRef<HTMLImageElement | null>(null);

  // Load user data
  useEffect(() => {
    if (user?.name !== undefined) setName(user.name || "");
    if (user?.first_name !== undefined) setFirstName(user.first_name || "");
    if (user?.last_name !== undefined) setLastName(user.last_name || "");
    if (user?.phone !== undefined) setPhone(user.phone || "");
    if (user?.location !== undefined) setLocation(user.location || "");
    if (user?.company !== undefined) setCompany(user.company || "");
    if (user?.job_title !== undefined) setJobTitle(user.job_title || "");
    if (user?.bio !== undefined) setBio(user.bio || "");
    if (user?.avatar_url !== undefined) setAvatarUrl(user.avatar_url || null);
  }, [user]);

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
    }
    if (email) return email[0].toUpperCase();
    return "U";
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isHeic = file.name.toLowerCase().endsWith(".heic") ||
                   file.name.toLowerCase().endsWith(".heif") ||
                   file.type === "image/heic" ||
                   file.type === "image/heif";

    if (!file.type.startsWith("image/") && !isHeic) {
      setProfileError("Please select an image file");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setProfileError("Image must be less than 10MB");
      return;
    }

    setProfileError(null);
    setIsUploadingAvatar(true);

    try {
      let processedFile = file;

      if (isHeic) {
        let isCancelled = false;
        const toastId = toast.loading("Converting HEIC image...", {
          action: {
            label: "Cancel",
            onClick: () => {
              isCancelled = true;
              toast.dismiss(toastId);
              setIsUploadingAvatar(false);
            },
          },
          duration: Infinity,
        });

        try {
          const heic2any = (await import("heic2any")).default;
          if (isCancelled) return;

          const conversionPromise = heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
          const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error("HEIC conversion timed out")), 30000);
          });

          const convertedBlob = await Promise.race([conversionPromise, timeoutPromise]) as Blob | Blob[];
          if (isCancelled) return;

          const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
          processedFile = new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
          toast.dismiss(toastId);
        } catch (heicError) {
          if (isCancelled) return;
          toast.dismiss(toastId);
          const errorMsg = `Failed to convert HEIC: ${(heicError as Error)?.message || "Unknown error"}`;
          setProfileError(errorMsg);
          toast.error(errorMsg);
          setIsUploadingAvatar(false);
          return;
        }
      }

      setOriginalFile(processedFile);

      const reader = new FileReader();
      reader.onload = () => {
        setImageToCrop(reader.result as string);
        setShowCropDialog(true);
        setIsUploadingAvatar(false);
      };
      reader.onerror = () => {
        setProfileError("Failed to read image file");
        setIsUploadingAvatar(false);
      };
      reader.readAsDataURL(processedFile);
    } catch {
      setProfileError("Failed to process image. Please try a different format.");
      setIsUploadingAvatar(false);
    }

    e.target.value = "";
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    cropImageRef.current = e.currentTarget;

    const newCrop = centerCrop(
      makeAspectCrop({ unit: "%", width: 90 }, 1, width, height),
      width,
      height
    );
    setCrop(newCrop);
  };

  const getCroppedImage = useCallback(async (): Promise<Blob | null> => {
    if (!cropImageRef.current || !crop) return null;

    const image = cropImageRef.current;
    const canvas = document.createElement("canvas");
    const outputSize = 256;
    canvas.width = outputSize;
    canvas.height = outputSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const cropX = (crop.x / 100) * image.naturalWidth;
    const cropY = (crop.y / 100) * image.naturalHeight;
    const cropWidth = (crop.width / 100) * image.naturalWidth;
    const cropHeight = (crop.height / 100) * image.naturalHeight;

    ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, outputSize, outputSize);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
    });
  }, [crop]);

  const handleCropConfirm = async () => {
    if (!originalFile) return;

    try {
      const croppedBlob = await getCroppedImage();
      if (!croppedBlob) {
        setProfileError("Failed to crop image");
        return;
      }

      setShowCropDialog(false);
      setIsUploadingAvatar(true);

      const croppedFile = new File([croppedBlob], originalFile.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });

      const response = await api.uploadAvatar(croppedFile);
      if (response.success && response.data?.url) {
        setAvatarUrl(response.data.url);
        await api.updateProfile({ avatar_url: response.data.url });
        await refreshUser();
      } else {
        setProfileError(response.message || "Failed to upload avatar");
      }
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to upload avatar");
    } finally {
      setIsUploadingAvatar(false);
      setImageToCrop(null);
      setOriginalFile(null);
    }
  };

  const handleCropCancel = () => {
    setShowCropDialog(false);
    setImageToCrop(null);
    setOriginalFile(null);
  };

  const autoSaveProfile = useCallback(async () => {
    try {
      setProfileError(null);
      await api.updateProfile({
        name,
        first_name: firstName,
        last_name: lastName,
        phone,
        location,
        company,
        job_title: jobTitle,
        bio,
        avatar_url: avatarUrl || undefined,
      });
      await refreshUser();
    } catch {
      // Silent fail for auto-save
    }
  }, [name, firstName, lastName, phone, location, company, jobTitle, bio, avatarUrl, refreshUser]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (profileAutoSaveTimeoutRef.current) {
      clearTimeout(profileAutoSaveTimeoutRef.current);
    }

    profileAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveProfile();
    }, 1000);

    return () => {
      if (profileAutoSaveTimeoutRef.current) {
        clearTimeout(profileAutoSaveTimeoutRef.current);
      }
    };
  }, [name, firstName, lastName, phone, location, company, jobTitle, bio, autoSaveProfile]);

  const handleRemoveAvatar = () => {
    setAvatarUrl(null);
    api.updateProfile({ avatar_url: "" }).then(() => refreshUser());
  };

  return (
    <>
      <div className="space-y-5">
        {/* Avatar */}
        <div>
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Avatar className="size-16">
                <AvatarImage src={avatarUrl || ""} alt={user?.name || user?.email} />
                <AvatarFallback className="text-sm bg-muted text-foreground/70">
                  {getInitials(user?.name, user?.email)}
                </AvatarFallback>
              </Avatar>
              <button
                onClick={handleAvatarClick}
                disabled={isUploadingAvatar}
                className={cn(
                  "absolute inset-0 flex items-center justify-center rounded-full",
                  "bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity",
                  "cursor-pointer disabled:cursor-not-allowed"
                )}
              >
                {isUploadingAvatar ? (
                  <HugeiconsIcon icon={Loading03Icon} size={16} className="text-white animate-spin" />
                ) : (
                  <HugeiconsIcon icon={Camera01Icon} size={16} className="text-white" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {avatarUrl && (
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleRemoveAvatar}>
                Remove image
              </Button>
            )}
          </div>
        </div>

        <div>
          <label className={labelClassName}>Display name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter display name" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>First name</label>
          <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Enter first name" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>Last name</label>
          <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Enter last name" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>Email</label>
          <Input value={user?.email || ""} disabled className={cn(inputClassName, "bg-muted/60 text-foreground/70 opacity-100 disabled:opacity-100")} />
        </div>

        <div>
          <label className={labelClassName}>What do you do?</label>
          <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Designer, Engineer, etc" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>Location</label>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Where you're based" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>Phone</label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter phone number" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>Company</label>
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Enter company name" className={inputClassName} />
        </div>

        <div>
          <label className={labelClassName}>About</label>
          <Input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A short bio" className={inputClassName} />
        </div>

        {profileError && <p className="text-xs text-destructive">{profileError}</p>}
      </div>

      {/* Image Crop Dialog */}
      <Dialog open={showCropDialog} onOpenChange={setShowCropDialog}>
        <DialogContent className="sm:max-w-[500px] p-0 gap-0 overflow-hidden">
          <VisuallyHidden>
            <DialogTitle>Crop Profile Image</DialogTitle>
          </VisuallyHidden>
          <div className="p-6">
            <h2 className="text-base font-semibold mb-4">Crop your image</h2>
            <div className="flex justify-center bg-muted/30 rounded-lg p-4 mb-4">
              {imageToCrop && (
                <ReactCrop
                  crop={crop}
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  aspect={1}
                  circularCrop
                  className="max-h-[300px]"
                >
                  <img src={imageToCrop} alt="Crop preview" onLoad={onImageLoad} style={{ maxHeight: "300px", maxWidth: "100%" }} />
                </ReactCrop>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleCropCancel} className="h-8">Cancel</Button>
              <Button size="sm" onClick={handleCropConfirm} className="h-8">Apply</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
