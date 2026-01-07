"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Parse the hash fragment from the URL (implicit OAuth flow)
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);

    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const expiresAt = params.get("expires_at");
    const errorParam = params.get("error");
    const errorDescription = params.get("error_description");

    if (errorParam) {
      setError(errorDescription || errorParam);
      setTimeout(() => {
        router.replace(`/login?error=${encodeURIComponent(errorDescription || errorParam)}`);
      }, 2000);
      return;
    }

    if (accessToken && refreshToken) {
      // Store tokens in localStorage
      localStorage.setItem("access_token", accessToken);
      localStorage.setItem("refresh_token", refreshToken);
      if (expiresAt) {
        localStorage.setItem("expires_at", expiresAt);
      }

      // Use window.location to force a full page load so auth context refreshes
      window.location.href = "/home";
    } else {
      setError("Authentication failed - no tokens received");
      setTimeout(() => {
        router.replace("/login?error=Authentication failed");
      }, 2000);
    }
  }, [router]);

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background">
      {error ? (
        <>
          <p className="text-sm text-destructive">{error}</p>
          <p className="text-xs text-muted-foreground">Redirecting to login...</p>
        </>
      ) : (
        <>
          <HugeiconsIcon
            icon={Loading03Icon}
            className="size-8 animate-spin text-muted-foreground"
          />
          <p className="text-sm text-muted-foreground">Completing sign in...</p>
        </>
      )}
    </div>
  );
}
