"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Mail02Icon,
  LockPasswordIcon,
  UserIcon,
  ViewIcon,
  ViewOffSlashIcon,
  Loading03Icon,
  CheckmarkCircle02Icon,
  Cancel01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout, AuthCard } from "@/components/auth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface InvitationData {
  id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  invite_sent_at: string | null;
  status: string;
}

type PageState = "loading" | "valid" | "invalid" | "success";

export default function InviteAcceptPage() {
  const params = useParams();
  const router = useRouter();
  const { refreshUser } = useAuth();
  const token = params.token as string;

  const [pageState, setPageState] = useState<PageState>("loading");
  const [, setInvitation] = useState<InvitationData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const invalidRef = useRef<HTMLDivElement>(null);

  // Validate the invitation token on mount
  useEffect(() => {
    async function validateToken() {
      if (!token) {
        setPageState("invalid");
        setErrorMessage("No invitation token provided");
        return;
      }

      try {
        const response = await api.validateInvitation(token);
        if (response.success && response.data) {
          setInvitation(response.data);
          setEmail(response.data.email);
          setName(
            response.data.full_name ||
              `${response.data.first_name || ""} ${response.data.last_name || ""}`.trim() ||
              ""
          );
          setPageState("valid");
        } else {
          setPageState("invalid");
          setErrorMessage(response.message || "Invalid invitation");
        }
      } catch {
        setPageState("invalid");
        setErrorMessage("Failed to validate invitation");
      }
    }

    validateToken();
  }, [token]);

  // Animate form on valid state
  useEffect(() => {
    if (pageState === "valid" && formRef.current) {
      gsap.fromTo(
        ".form-field",
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: "power2.out",
          delay: 0.2,
        }
      );
    }
  }, [pageState]);

  // Animate success state
  useEffect(() => {
    if (pageState === "success" && successRef.current) {
      gsap.fromTo(
        successRef.current,
        { opacity: 0, scale: 0.95 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [pageState]);

  // Animate invalid state
  useEffect(() => {
    if (pageState === "invalid" && invalidRef.current) {
      gsap.fromTo(
        invalidRef.current,
        { opacity: 0, scale: 0.95 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [pageState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (password !== confirmPassword) {
      setFormError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setFormError("Password must be at least 8 characters long");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api.signUpWithInvite({
        email,
        password,
        name,
        invite_token: token,
      });

      if (response.success) {
        // If session is returned, log the user in
        if (response.data?.session) {
          localStorage.setItem("access_token", response.data.session.access_token);
          localStorage.setItem("refresh_token", response.data.session.refresh_token);
          localStorage.setItem("expires_at", String(response.data.session.expires_at));
          await refreshUser();
          router.push("/my-studies");
        } else {
          // Email verification required
          setPageState("success");
        }
      } else {
        setFormError(response.message || "Failed to create account");
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Loading state
  if (pageState === "loading") {
    return (
      <AuthLayout>
        <AuthCard>
          <div className="flex flex-col items-center justify-center space-y-4 py-8">
            <HugeiconsIcon
              icon={Loading03Icon}
              className="size-8 animate-spin text-muted-foreground"
            />
            <p className="text-sm text-muted-foreground">Validating invitation...</p>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // Invalid invitation state
  if (pageState === "invalid") {
    return (
      <AuthLayout>
        <AuthCard>
          <div ref={invalidRef} className="space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <HugeiconsIcon
                icon={Cancel01Icon}
                className="size-8 text-destructive"
              />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Invalid Invitation
              </h1>
              <p className="text-sm text-muted-foreground">
                {errorMessage}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              The invitation may have expired, already been accepted, or the link may be incorrect.
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="cursor-pointer"
                onClick={() => router.push("/login")}
              >
                Go to Login
              </Button>
              <Link
                href="/signup"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Create a new account
              </Link>
            </div>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // Success state
  if (pageState === "success") {
    return (
      <AuthLayout>
        <AuthCard>
          <div ref={successRef} className="space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                className="size-8 text-green-600 dark:text-green-400"
              />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Check your email
              </h1>
              <p className="text-sm text-muted-foreground">
                We&apos;ve sent a verification link to{" "}
                <span className="font-medium text-foreground">{email}</span>
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Click the link in the email to verify your account and start participating in studies.
            </p>
            <Button
              variant="outline"
              className="cursor-pointer"
              onClick={() => router.push("/login")}
            >
              Go to Login
            </Button>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // Valid invitation - show signup form
  return (
    <AuthLayout>
      <AuthCard>
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
          {/* Header */}
          <div className="form-field space-y-2 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <HugeiconsIcon
                icon={UserMultiple02Icon}
                className="size-6 text-primary"
              />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Accept Invitation
            </h1>
            <p className="text-sm text-muted-foreground">
              You&apos;ve been invited to participate in user research studies
            </p>
          </div>

          {/* Error message */}
          {formError && (
            <div className="form-field rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive dark:border-destructive/20 dark:bg-destructive/10">
              {formError}
            </div>
          )}

          {/* Name field */}
          <div className="form-field space-y-2">
            <Label htmlFor="name">Full name</Label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <HugeiconsIcon
                  icon={UserIcon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <Input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 pl-10"
                disabled={isSubmitting}
              />
            </div>
          </div>

          {/* Email field (read-only from invitation) */}
          <div className="form-field space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <HugeiconsIcon
                  icon={Mail02Icon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <Input
                id="email"
                type="email"
                value={email}
                className="h-10 pl-10 bg-muted/50"
                disabled
                readOnly
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              This email was specified in your invitation
            </p>
          </div>

          {/* Password field */}
          <div className="form-field space-y-2">
            <Label htmlFor="password">Create password</Label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <HugeiconsIcon
                  icon={LockPasswordIcon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 pl-10 pr-10"
                required
                disabled={isSubmitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-muted-foreground transition-colors hover:text-foreground"
              >
                <HugeiconsIcon
                  icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                  className="size-4"
                />
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Must be at least 8 characters
            </p>
          </div>

          {/* Confirm Password field */}
          <div className="form-field space-y-2">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <HugeiconsIcon
                  icon={LockPasswordIcon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-10 pl-10 pr-10"
                required
                disabled={isSubmitting}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-muted-foreground transition-colors hover:text-foreground"
              >
                <HugeiconsIcon
                  icon={showConfirmPassword ? ViewOffSlashIcon : ViewIcon}
                  className="size-4"
                />
              </button>
            </div>
          </div>

          {/* Submit button */}
          <div className="form-field">
            <Button
              type="submit"
              size="lg"
              className="h-10 w-full cursor-pointer"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    className="size-4 animate-spin"
                  />
                  Creating account...
                </>
              ) : (
                "Accept & Create Account"
              )}
            </Button>
          </div>

          {/* Login link */}
          <div className="form-field text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline-offset-4 transition-colors hover:underline"
            >
              Sign in
            </Link>
          </div>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}
