"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

// Type for Electron API exposed via preload
interface ElectronAPI {
  openExternal: (url: string) => Promise<void>;
  onAuthCallback: (callback: (tokenData: AuthCallbackData) => void) => () => void;
  platform: string;
}

interface AuthCallbackData {
  access_token?: string | null;
  refresh_token?: string | null;
  expires_at?: string | null;
  error?: string | null;
  error_description?: string | null;
}

// Check if running in Electron
const isElectron = typeof window !== "undefined" && !!(window as Window & { electronAPI?: ElectronAPI }).electronAPI;

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="currentColor"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="currentColor"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="currentColor"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="currentColor"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/home";
  const { signUp, refreshUser } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  // Handle auth callback from Electron
  const handleAuthCallback = useCallback(async (tokenData: AuthCallbackData) => {
    if (tokenData.error) {
      setError(tokenData.error_description || tokenData.error);
      setIsGoogleLoading(false);
      return;
    }

    if (tokenData.access_token && tokenData.refresh_token) {
      // Store tokens in localStorage
      localStorage.setItem("access_token", tokenData.access_token);
      localStorage.setItem("refresh_token", tokenData.refresh_token);
      if (tokenData.expires_at) {
        localStorage.setItem("expires_at", tokenData.expires_at);
      }

      // Refresh user context and navigate
      await refreshUser();
      router.push(redirectUrl);
    } else {
      setError("Authentication failed - no tokens received");
      setIsGoogleLoading(false);
    }
  }, [refreshUser, router]);

  // Listen for auth callback from Electron
  useEffect(() => {
    if (!isElectron) return;

    const electronAPI = (window as unknown as { electronAPI: ElectronAPI }).electronAPI;
    const cleanup = electronAPI.onAuthCallback(handleAuthCallback);

    return cleanup;
  }, [handleAuthCallback]);

  useEffect(() => {
    const ctx = gsap.context(() => {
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
    }, formRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (success && successRef.current) {
      gsap.fromTo(
        successRef.current,
        { opacity: 0, scale: 0.95 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [success]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    setIsLoading(true);

    try {
      await signUp(email, password, name);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError("");
    setIsGoogleLoading(true);

    try {
      // For Electron, request OAuth URL with desktop redirect
      const response = await api.getGoogleOAuthUrl(isElectron ? "desktop" : undefined);
      if (response.success && response.data?.url) {
        if (isElectron) {
          // Open in external browser for Electron
          const electronAPI = (window as unknown as { electronAPI: ElectronAPI }).electronAPI;
          await electronAPI.openExternal(response.data.url);
          
          // Poll for tokens from backend (for dev mode)
          const isDev = window.location.hostname === "localhost";
          if (isDev) {
            let attempts = 0;
            const maxAttempts = 120; // 2 minutes with 1 second interval
            const pollInterval = setInterval(async () => {
              attempts++;
              try {
                const tokenResponse = await fetch("http://localhost:3001/api/auth/desktop-token/default");
                if (tokenResponse.ok) {
                  const data = await tokenResponse.json();
                  if (data.success && data.data) {
                    clearInterval(pollInterval);
                    // Store tokens and refresh
                    localStorage.setItem("access_token", data.data.access_token);
                    localStorage.setItem("refresh_token", data.data.refresh_token);
                    if (data.data.expires_at) {
                      localStorage.setItem("expires_at", data.data.expires_at);
                    }
                    await refreshUser();
                    router.push(redirectUrl);
                    return;
                  }
                }
              } catch {
                // Ignore poll errors
              }
              
              if (attempts >= maxAttempts) {
                clearInterval(pollInterval);
                setIsGoogleLoading(false);
              }
            }, 1000);
            
            // Also stop polling when window regains focus after timeout
            const handleFocus = () => {
              setTimeout(() => {
                if (attempts >= 5) {
                  setTimeout(() => {
                    clearInterval(pollInterval);
                    setIsGoogleLoading(false);
                  }, 3000);
                }
              }, 1000);
              window.removeEventListener("focus", handleFocus);
            };
            window.addEventListener("focus", handleFocus);
          } else {
            // Production: rely on protocol handler
            const timeoutId = setTimeout(() => {
              setIsGoogleLoading(false);
            }, 120000);
            
            const handleFocus = () => {
              setTimeout(() => {
                clearTimeout(timeoutId);
                setIsGoogleLoading(false);
              }, 2000);
              window.removeEventListener("focus", handleFocus);
            };
            window.addEventListener("focus", handleFocus);
          }
        } else {
          // Web: redirect in current window
          window.location.href = response.data.url;
        }
      } else {
        throw new Error(response.message || "Failed to initiate Google sign up");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign up failed");
      setIsGoogleLoading(false);
    }
  };

  if (success) {
    return (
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
          Click the link in the email to verify your account and complete
          registration.
        </p>
        <Button
          variant="outline"
          className="cursor-pointer"
          onClick={() => router.push(redirectUrl !== "/home" ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : "/login")}
        >
          Back to login
        </Button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      {/* Header */}
      <div className="form-field space-y-2 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Create an account
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your details to get started
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="form-field rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive dark:border-destructive/20 dark:bg-destructive/10">
          {error}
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
            placeholder="John Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 pl-10"
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Email field */}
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
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 pl-10"
            required
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Password field */}
      <div className="form-field space-y-2">
        <Label htmlFor="password">Password</Label>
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
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-10 pl-10 pr-10"
            required
            disabled={isLoading}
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
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="h-10 pl-10 pr-10"
            required
            disabled={isLoading}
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
          disabled={isLoading || isGoogleLoading}
        >
          {isLoading ? (
            <>
              <HugeiconsIcon
                icon={Loading03Icon}
                className="size-4 animate-spin"
              />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </div>

      {/* Divider */}
      <div className="form-field relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">or</span>
        </div>
      </div>

      {/* Google sign up */}
      <div className="form-field">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-10 w-full cursor-pointer"
          onClick={handleGoogleSignUp}
          disabled={isLoading || isGoogleLoading}
        >
          {isGoogleLoading ? (
            <>
              <HugeiconsIcon
                icon={Loading03Icon}
                className="size-4 animate-spin"
              />
              Connecting...
            </>
          ) : (
            <>
              <GoogleIcon className="size-4" />
              Continue with Google
            </>
          )}
        </Button>
      </div>

      {/* Login link */}
      <div className="form-field text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={redirectUrl !== "/home" ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : "/login"}
          className="font-medium text-foreground underline-offset-4 transition-colors hover:underline"
        >
          Sign in
        </Link>
      </div>
    </form>
  );
}

