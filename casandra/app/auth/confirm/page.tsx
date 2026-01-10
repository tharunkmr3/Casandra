"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email...");

  useEffect(() => {
    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type");

    async function verifyToken() {
      if (!tokenHash || !type) {
        setStatus("error");
        setMessage("Invalid verification link");
        setTimeout(() => router.push("/login"), 2000);
        return;
      }

      // For password reset, redirect to reset password page with the token
      if (type === "recovery") {
        router.push(`/reset-password?token_hash=${tokenHash}&type=${type}`);
        return;
      }

      // For email verification
      if (type === "email" || type === "signup") {
        try {
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
          const response = await fetch(`${apiUrl}/api/auth/verify-otp`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              token: tokenHash,
              type: type,
            }),
          });

          if (response.ok) {
            setStatus("success");
            setMessage("Email verified successfully! Redirecting to login...");
            setTimeout(() => router.push("/login?verified=true"), 1500);
            return;
          }
        } catch (error) {
          console.error("Token verification error:", error);
        }
      }

      setStatus("error");
      setMessage("Verification failed. Please try again.");
      setTimeout(() => router.push("/login"), 2000);
    }

    verifyToken();
  }, [searchParams, router]);

  return (
    <div className="text-center space-y-4">
      {status === "loading" && (
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
      )}
      {status === "success" && (
        <div className="w-12 h-12 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
      {status === "error" && (
        <div className="w-12 h-12 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
      )}
      <p className="text-muted-foreground">{message}</p>
    </div>
  );
}

function LoadingFallback() {
  return (
    <div className="text-center space-y-4">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
      <p className="text-muted-foreground">Loading...</p>
    </div>
  );
}

export default function ConfirmPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Suspense fallback={<LoadingFallback />}>
        <ConfirmContent />
      </Suspense>
    </div>
  );
}
