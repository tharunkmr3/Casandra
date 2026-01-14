"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Camera01Icon,
  CheckmarkCircle02Icon,
  Loading03Icon,
  UserIcon,
  LockPasswordIcon,
  BankIcon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogContent,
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
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SettingsTab = "general" | "participation" | "password" | "bank";

interface SidebarItem {
  id: SettingsTab;
  label: string;
  icon: typeof UserIcon;
  section: "profile" | "account";
}

const sidebarItems: SidebarItem[] = [
  { id: "general", label: "General", icon: UserIcon, section: "profile" },
  { id: "participation", label: "Participation", icon: UserMultipleIcon, section: "profile" },
  { id: "password", label: "Password", icon: LockPasswordIcon, section: "account" },
  { id: "bank", label: "Bank Account", icon: BankIcon, section: "account" },
];

export function SettingsModal({ open, onOpenChange }: SettingsModalProps) {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const profileAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const bankAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);
  const isInitialBankMount = useRef(true);

  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  // Profile state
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

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Bank account state
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [bankError, setBankError] = useState<string | null>(null);
  const [isLoadingBank, setIsLoadingBank] = useState(true);

  // Participation settings state
  const [participationEnabled, setParticipationEnabled] = useState(true);
  const [autoShareInfo, setAutoShareInfo] = useState(false);
  const participationAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialParticipationMount = useRef(true);
  const [showOptOutConfirm, setShowOptOutConfirm] = useState(false);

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
    // Participation settings default to true if not set
    if (user?.participation_enabled !== undefined) setParticipationEnabled(user.participation_enabled ?? true);
    if (user?.auto_share_info !== undefined) setAutoShareInfo(user.auto_share_info ?? false);
  }, [user?.name, user?.first_name, user?.last_name, user?.phone, user?.location, user?.company, user?.job_title, user?.bio, user?.avatar_url, user?.participation_enabled, user?.auto_share_info]);

  // Load existing bank details
  useEffect(() => {
    async function loadBankDetails() {
      try {
        const response = await api.getBankDetails();
        if (response.success && response.data) {
          setAccountHolderName(response.data.account_holder_name || "");
          setBankName(response.data.bank_name || "");
        }
      } catch {
        // Silently fail - just show empty form
      } finally {
        setIsLoadingBank(false);
      }
    }
    if (open) {
      loadBankDetails();
    }
  }, [open]);

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (email) {
      return email[0].toUpperCase();
    }
    return "U";
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check if file is an image (including HEIC)
    const isHeic = file.name.toLowerCase().endsWith(".heic") ||
                   file.name.toLowerCase().endsWith(".heif") ||
                   file.type === "image/heic" ||
                   file.type === "image/heif";

    if (!file.type.startsWith("image/") && !isHeic) {
      setProfileError("Please select an image file");
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // Allow larger for HEIC since they'll be converted
      setProfileError("Image must be less than 10MB");
      return;
    }

    setProfileError(null);
    setIsUploadingAvatar(true); // Show loading while converting

    try {
      let processedFile = file;

      // Convert HEIC to JPEG if needed
      if (isHeic) {
        let isCancelled = false;
        const toastId = toast.loading("Converting HEIC image...", {
          action: {
            label: "Cancel",
            onClick: () => {
              isCancelled = true;
              toast.dismiss(toastId);
              setIsUploadingAvatar(false);
              console.log("[HEIC] Conversion cancelled by user");
            },
          },
          duration: Infinity,
        });

        try {
          console.log("[HEIC] Starting conversion for file:", file.name, "size:", file.size, "type:", file.type);

          // Dynamically import heic2any to avoid SSR issues
          console.log("[HEIC] Importing heic2any library...");
          const heic2any = (await import("heic2any")).default;
          console.log("[HEIC] heic2any imported successfully");

          if (isCancelled) return;

          // Add timeout to prevent infinite hanging
          const conversionPromise = heic2any({
            blob: file,
            toType: "image/jpeg",
            quality: 0.9,
          });

          const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error("HEIC conversion timed out after 30 seconds")), 30000);
          });

          console.log("[HEIC] Starting conversion...");
          const convertedBlob = await Promise.race([conversionPromise, timeoutPromise]) as Blob | Blob[];

          if (isCancelled) return;

          console.log("[HEIC] Conversion completed, result:", convertedBlob);

          // heic2any can return an array of blobs for multi-image HEIC files
          const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
          console.log("[HEIC] Final blob size:", blob.size, "type:", blob.type);

          processedFile = new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), {
            type: "image/jpeg",
          });
          console.log("[HEIC] Created new File:", processedFile.name, processedFile.size);
          toast.dismiss(toastId);
        } catch (heicError) {
          if (isCancelled) return;
          console.error("[HEIC] Conversion error:", heicError);
          console.error("[HEIC] Error name:", (heicError as Error)?.name);
          console.error("[HEIC] Error message:", (heicError as Error)?.message);
          console.error("[HEIC] Error stack:", (heicError as Error)?.stack);
          toast.dismiss(toastId);
          const errorMsg = `Failed to convert HEIC: ${(heicError as Error)?.message || "Unknown error"}`;
          setProfileError(errorMsg);
          toast.error(errorMsg);
          setIsUploadingAvatar(false);
          return;
        }
      }

      setOriginalFile(processedFile);

      // Read the file and show crop dialog
      const reader = new FileReader();
      reader.onload = () => {
        setImageToCrop(reader.result as string);
        setShowCropDialog(true);
        setIsUploadingAvatar(false);
      };
      reader.onerror = (error) => {
        console.error("FileReader error:", error);
        setProfileError("Failed to read image file");
        setIsUploadingAvatar(false);
      };
      reader.readAsDataURL(processedFile);
    } catch (err) {
      console.error("Image processing error:", err);
      setProfileError("Failed to process image. Please try a different format.");
      setIsUploadingAvatar(false);
    }

    // Reset the input so the same file can be selected again
    e.target.value = "";
  };

  // Initialize crop when image loads
  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    cropImageRef.current = e.currentTarget;

    // Create a centered square crop
    const cropSize = Math.min(width, height);
    const newCrop = centerCrop(
      makeAspectCrop(
        {
          unit: "%",
          width: 90,
        },
        1, // 1:1 aspect ratio for profile pictures
        width,
        height
      ),
      width,
      height
    );
    setCrop(newCrop);
  };

  // Generate cropped image blob
  const getCroppedImage = useCallback(async (): Promise<Blob | null> => {
    if (!cropImageRef.current || !crop) return null;

    const image = cropImageRef.current;
    const canvas = document.createElement("canvas");
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    // Set canvas size to desired output size (e.g., 256x256 for avatars)
    const outputSize = 256;
    canvas.width = outputSize;
    canvas.height = outputSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Calculate crop dimensions in natural image coordinates
    const cropX = (crop.x / 100) * image.naturalWidth;
    const cropY = (crop.y / 100) * image.naturalHeight;
    const cropWidth = (crop.width / 100) * image.naturalWidth;
    const cropHeight = (crop.height / 100) * image.naturalHeight;

    ctx.drawImage(
      image,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      0,
      0,
      outputSize,
      outputSize
    );

    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => resolve(blob),
        "image/jpeg",
        0.9
      );
    });
  }, [crop]);

  // Handle crop confirm
  const handleCropConfirm = async () => {
    if (!originalFile) return;

    try {
      // Get cropped image BEFORE closing the dialog (while image ref is still valid)
      const croppedBlob = await getCroppedImage();
      if (!croppedBlob) {
        setProfileError("Failed to crop image");
        return;
      }

      // Now close the dialog and show loading
      setShowCropDialog(false);
      setIsUploadingAvatar(true);

      // Create a new File from the cropped blob
      const croppedFile = new File([croppedBlob], originalFile.name.replace(/\.[^.]+$/, ".jpg"), {
        type: "image/jpeg",
      });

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

  // Handle crop cancel
  const handleCropCancel = () => {
    setShowCropDialog(false);
    setImageToCrop(null);
    setOriginalFile(null);
  };

  // Auto-save profile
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

  // Debounced auto-save for profile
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

  // Auto-save bank details
  const autoSaveBankDetails = useCallback(async () => {
    if (!accountHolderName || !bankName || !accountNumber || !routingNumber) {
      return;
    }

    try {
      setBankError(null);
      await api.saveBankDetails({
        account_holder_name: accountHolderName,
        bank_name: bankName,
        account_number: accountNumber,
        routing_number: routingNumber,
      });
    } catch {
      // Silent fail for auto-save
    }
  }, [accountHolderName, bankName, accountNumber, routingNumber]);

  // Debounced auto-save for bank details
  useEffect(() => {
    if (isLoadingBank) return;

    if (isInitialBankMount.current) {
      isInitialBankMount.current = false;
      return;
    }

    if (bankAutoSaveTimeoutRef.current) {
      clearTimeout(bankAutoSaveTimeoutRef.current);
    }

    bankAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveBankDetails();
    }, 1000);

    return () => {
      if (bankAutoSaveTimeoutRef.current) {
        clearTimeout(bankAutoSaveTimeoutRef.current);
      }
    };
  }, [accountHolderName, bankName, accountNumber, routingNumber, isLoadingBank, autoSaveBankDetails]);

  // Auto-save participation settings
  const autoSaveParticipationSettings = useCallback(async () => {
    try {
      await api.updateProfile({
        participation_enabled: participationEnabled,
        auto_share_info: autoShareInfo,
      });
      await refreshUser();
    } catch {
      // Silent fail for auto-save
    }
  }, [participationEnabled, autoShareInfo, refreshUser]);

  // Debounced auto-save for participation settings
  useEffect(() => {
    if (isInitialParticipationMount.current) {
      isInitialParticipationMount.current = false;
      return;
    }

    if (participationAutoSaveTimeoutRef.current) {
      clearTimeout(participationAutoSaveTimeoutRef.current);
    }

    participationAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveParticipationSettings();
    }, 500); // Faster save for toggles

    return () => {
      if (participationAutoSaveTimeoutRef.current) {
        clearTimeout(participationAutoSaveTimeoutRef.current);
      }
    };
  }, [participationEnabled, autoShareInfo, autoSaveParticipationSettings]);

  // Handle participation toggle - show confirmation when disabling
  const handleParticipationToggle = (enabled: boolean) => {
    if (!enabled) {
      // Show confirmation dialog before disabling
      setShowOptOutConfirm(true);
    } else {
      // Enable directly
      setParticipationEnabled(true);
    }
  };

  // Confirm opt-out
  const handleConfirmOptOut = () => {
    setParticipationEnabled(false);
    setShowOptOutConfirm(false);
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }

    setIsChangingPassword(true);
    setPasswordError(null);
    setPasswordChanged(false);

    try {
      const response = await api.changePassword(currentPassword, newPassword);
      if (response.success) {
        setPasswordChanged(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordChanged(false), 3000);
      } else {
        setPasswordError(response.message || "Failed to change password");
      }
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const inputClassName = "h-9 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";
  const labelClassName = "text-xs text-muted-foreground mb-1.5 block";

  const renderGeneralTab = () => (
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
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setAvatarUrl(null);
                api.updateProfile({ avatar_url: "" }).then(() => refreshUser());
              }}
            >
              Remove image
            </Button>
          )}
        </div>
      </div>

      {/* Display Name */}
      <div>
        <label className={labelClassName}>Display name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter display name"
          className={inputClassName}
        />
      </div>

      {/* First Name */}
      <div>
        <label className={labelClassName}>First name</label>
        <Input
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          placeholder="Enter first name"
          className={inputClassName}
        />
      </div>

      {/* Last Name */}
      <div>
        <label className={labelClassName}>Last name</label>
        <Input
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          placeholder="Enter last name"
          className={inputClassName}
        />
      </div>

      {/* Email (read-only) */}
      <div>
        <label className={labelClassName}>Email</label>
        <Input
          value={user?.email || ""}
          disabled
          className={cn(inputClassName, "bg-muted/60 text-foreground/70 opacity-100 disabled:opacity-100")}
        />
      </div>

      {/* Job Title */}
      <div>
        <label className={labelClassName}>What do you do?</label>
        <Input
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          placeholder="Designer, Engineer, etc"
          className={inputClassName}
        />
      </div>

      {/* Location */}
      <div>
        <label className={labelClassName}>Location</label>
        <Input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Where you're based"
          className={inputClassName}
        />
      </div>

      {/* Phone */}
      <div>
        <label className={labelClassName}>Phone</label>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Enter phone number"
          className={inputClassName}
        />
      </div>

      {/* Company */}
      <div>
        <label className={labelClassName}>Company</label>
        <Input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Enter company name"
          className={inputClassName}
        />
      </div>

      {/* Bio */}
      <div>
        <label className={labelClassName}>About</label>
        <Input
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="A short bio"
          className={inputClassName}
        />
      </div>

      {profileError && (
        <p className="text-xs text-destructive">{profileError}</p>
      )}
    </div>
  );

  const renderPasswordTab = () => (
    <div className="space-y-5">
      <div>
        <label className={labelClassName}>Current password</label>
        <Input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Enter current password"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>New password</label>
        <Input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Enter new password"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Confirm new password</label>
        <Input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          className={inputClassName}
        />
      </div>

      {passwordError && (
        <p className="text-xs text-destructive">{passwordError}</p>
      )}

      <Button
        onClick={handleChangePassword}
        disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}
        size="sm"
        className="h-8"
      >
        {isChangingPassword ? (
          <>
            <HugeiconsIcon icon={Loading03Icon} size={14} className="mr-1.5 animate-spin" />
            Changing...
          </>
        ) : passwordChanged ? (
          <>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="mr-1.5" />
            Changed
          </>
        ) : (
          "Change Password"
        )}
      </Button>
    </div>
  );

  const renderBankTab = () => (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Add your bank details to receive reward payments
      </p>

      <div>
        <label className={labelClassName}>Account holder name</label>
        <Input
          value={accountHolderName}
          onChange={(e) => setAccountHolderName(e.target.value)}
          placeholder="Enter account holder name"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Bank name</label>
        <Input
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          placeholder="Enter bank name"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Account number</label>
        <Input
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          placeholder="Enter account number"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Routing number</label>
        <Input
          value={routingNumber}
          onChange={(e) => setRoutingNumber(e.target.value)}
          placeholder="Enter routing number"
          className={inputClassName}
        />
      </div>

      {bankError && (
        <p className="text-xs text-destructive">{bankError}</p>
      )}
    </div>
  );

  const renderParticipationTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-medium mb-1">Participation Settings</h3>
        <p className="text-xs text-muted-foreground">
          Control how you participate in research studies on Casandra.
        </p>
      </div>

      <div className="divide-y divide-border">
        {/* Be a participant toggle */}
        <div className="flex items-start justify-between gap-4 py-4 first:pt-0">
          <div className="flex-1">
            <span className="text-sm font-medium">Be a Participant</span>
            <p className="text-xs text-muted-foreground leading-relaxed mt-1">
              Receive invitations to participate in relevant tests and earn gift cards and cash rewards.
              If disabled, you won&apos;t see the My Studies and Rewards sections, and researchers won&apos;t be able to invite you.
            </p>
          </div>
          <Switch
            checked={participationEnabled}
            onCheckedChange={handleParticipationToggle}
            className="shrink-0 mt-0.5"
          />
        </div>

        {/* Auto share info toggle - only visible when participation is enabled */}
        {participationEnabled && (
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="flex-1">
              <span className="text-sm font-medium">Automatically Share Personal Info</span>
              <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                Automatically share your personal information (name, email, location) with researchers after you complete their tests.
                If disabled, you&apos;ll be prompted to enter this data when a researcher requires it.
              </p>
            </div>
            <Switch
              checked={autoShareInfo}
              onCheckedChange={setAutoShareInfo}
              className="shrink-0 mt-0.5"
            />
          </div>
        )}
      </div>

      {!participationEnabled && (
        <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <p className="text-xs text-amber-600 dark:text-amber-400">
            With participation disabled, you can still create and manage your own studies as a researcher,
            but you won&apos;t be able to participate in others&apos; studies or receive rewards.
          </p>
        </div>
      )}
    </div>
  );

  const profileItems = sidebarItems.filter(item => item.section === "profile");
  const accountItems = sidebarItems.filter(item => item.section === "account");

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[700px] p-0 gap-0 overflow-hidden"
        showCloseButton={false}
      >
        <VisuallyHidden>
          <DialogTitle>Settings</DialogTitle>
        </VisuallyHidden>
        <div className="flex h-[600px]">
          {/* Sidebar */}
          <div className="w-[200px] border-r border-border bg-muted/30 dark:bg-muted/10 p-4 flex flex-col">
            {/* Profile Section */}
            <div className="mb-4">
              <span className="text-xs text-muted-foreground px-2 mb-2 block">Profile</span>
              <div className="space-y-0.5">
                {profileItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer",
                      activeTab === item.id
                        ? "bg-foreground/10 text-foreground font-medium"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={item.icon} size={14} strokeWidth={2} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Account Section */}
            <div>
              <span className="text-xs text-muted-foreground px-2 mb-2 block">Account</span>
              <div className="space-y-0.5">
                {accountItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer",
                      activeTab === item.id
                        ? "bg-foreground/10 text-foreground font-medium"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={item.icon} size={14} strokeWidth={2} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === "general" && renderGeneralTab()}
              {activeTab === "participation" && renderParticipationTab()}
              {activeTab === "password" && renderPasswordTab()}
              {activeTab === "bank" && renderBankTab()}
            </div>

            {/* Footer */}
            <div className="border-t border-border p-4 flex justify-end">
              <Button
                onClick={() => onOpenChange(false)}
                size="sm"
                className="h-8"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>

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
                  <img
                    src={imageToCrop}
                    alt="Crop preview"
                    onLoad={onImageLoad}
                    style={{ maxHeight: "300px", maxWidth: "100%" }}
                  />
                </ReactCrop>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCropCancel}
                className="h-8"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleCropConfirm}
                className="h-8"
              >
                Apply
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Opt-Out Confirmation Dialog */}
      <AlertDialog open={showOptOutConfirm} onOpenChange={setShowOptOutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable Participation?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                This will opt you out of all researcher invitations. Your participation status with all researchers will be marked as &quot;opted out&quot;.
              </span>
              <span className="block font-medium text-foreground/80">
                Researchers will no longer be able to send you study invitations or access your participation data.
              </span>
              <span className="block">
                You can re-enable participation at any time, but researchers will need to send you new invitations.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmOptOut}
              className="cursor-pointer bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disable Participation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
