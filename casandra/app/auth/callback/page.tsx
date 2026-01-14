"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, Tick02Icon } from "@hugeicons/core-free-icons";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [isDesktopRedirect, setIsDesktopRedirect] = useState(false);

  useEffect(() => {
    // Check if this is a desktop OAuth callback
    const platform = searchParams.get("platform");
    const isDesktop = platform === "desktop";
    const isDev = window.location.hostname === "localhost";

    // Parse the hash fragment from the URL (implicit OAuth flow)
    const hash = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hash);

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    const expiresAt = hashParams.get("expires_at");
    const errorParam = hashParams.get("error");
    const errorDescription = hashParams.get("error_description");

    if (errorParam) {
      if (isDesktop && !isDev) {
        // Redirect to desktop app with error (production only)
        const errorUrl = `casandra://auth/callback#error=${encodeURIComponent(errorParam)}&error_description=${encodeURIComponent(errorDescription || errorParam)}`;
        window.location.href = errorUrl;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsDesktopRedirect(true);
        return;
      }
      
      setError(errorDescription || errorParam);
      setTimeout(() => {
        router.replace(`/login?error=${encodeURIComponent(errorDescription || errorParam)}`);
      }, 2000);
      return;
    }

    if (accessToken && refreshToken) {
      if (isDesktop) {
        if (isDev) {
          // For desktop dev: Store tokens via backend API so Electron app can retrieve them
          const sessionId = searchParams.get("session_id") || "default";
          fetch(`http://localhost:3001/api/auth/desktop-token`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              access_token: accessToken,
              refresh_token: refreshToken,
              expires_at: expiresAt,
              session_id: sessionId
            })
          }).catch(console.error);
          setIsDesktopRedirect(true);
          return;
        }
        // For desktop production: redirect to custom protocol with tokens
        const callbackUrl = `casandra://auth/callback#access_token=${encodeURIComponent(accessToken)}&refresh_token=${encodeURIComponent(refreshToken)}${expiresAt ? `&expires_at=${encodeURIComponent(expiresAt)}` : ""}`;
        window.location.href = callbackUrl;
        setIsDesktopRedirect(true);
        return;
      }

      // Web flow: Store tokens in localStorage
      localStorage.setItem("access_token", accessToken);
      localStorage.setItem("refresh_token", refreshToken);
      if (expiresAt) {
        localStorage.setItem("expires_at", expiresAt);
      }

      // Use window.location to force a full page load so auth context refreshes
      window.location.href = "/home";
    } else {
      if (isDesktop && !isDev) {
        const errorUrl = `casandra://auth/callback#error=auth_failed&error_description=${encodeURIComponent("No tokens received")}`;
        window.location.href = errorUrl;
        setIsDesktopRedirect(true);
        return;
      }

      setError("Authentication failed - no tokens received");
      setTimeout(() => {
        router.replace("/login?error=Authentication failed");
      }, 2000);
    }
  }, [router, searchParams]);

  if (isDesktopRedirect) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background">
        <div className="flex size-16 items-center justify-center rounded-full bg-green-500/10">
          <HugeiconsIcon
            icon={Tick02Icon}
            className="size-8 text-green-500"
          />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-foreground">Authentication successful!</p>
          <p className="mt-1 text-xs text-muted-foreground">
            You can close this window and return to the app.
          </p>
        </div>
      </div>
    );
  }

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

function AuthCallbackFallback() {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background">
      <HugeiconsIcon
        icon={Loading03Icon}
        className="size-8 animate-spin text-muted-foreground"
      />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<AuthCallbackFallback />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
