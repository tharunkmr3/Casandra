"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Mail02Icon,
  Loading03Icon,
  CheckmarkCircle02Icon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".form-field",
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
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
    setIsLoading(true);

    try {
      await api.forgotPassword(email);
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send reset email"
      );
    } finally {
      setIsLoading(false);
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
            If an account exists for{" "}
            <span className="font-medium text-foreground">{email}</span>, you
            will receive a password reset link.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Didn&apos;t receive the email? Check your spam folder or try again.
        </p>
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            className="cursor-pointer"
            onClick={() => setSuccess(false)}
          >
            Try another email
          </Button>
          <Link href="/login">
            <Button variant="ghost" className="w-full cursor-pointer">
              <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
              Back to login
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="form-field space-y-2 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Reset your password
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your email and we&apos;ll send you a reset link
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="form-field rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive dark:border-destructive/20 dark:bg-destructive/10">
          {error}
        </div>
      )}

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

      {/* Submit button */}
      <div className="form-field">
        <Button
          type="submit"
          size="lg"
          className="h-10 w-full cursor-pointer"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <HugeiconsIcon
                icon={Loading03Icon}
                className="size-4 animate-spin"
              />
              Sending...
            </>
          ) : (
            "Send reset link"
          )}
        </Button>
      </div>

      {/* Back to login */}
      <div className="form-field">
        <Link href="/login">
          <Button
            type="button"
            variant="ghost"
            className="w-full cursor-pointer"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
            Back to login
          </Button>
        </Link>
      </div>
    </form>
  );
}

