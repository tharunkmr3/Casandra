"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthLayout, AuthCard, ResetPasswordForm } from "@/components/auth";
import { api } from "@/lib/api";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isVerifying, setIsVerifying] = useState(true);
  const [isValid, setIsValid] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const verifyToken = async () => {
      const tokenHash = searchParams.get("token_hash");
      const type = searchParams.get("type");

      if (!tokenHash || type !== "recovery") {
        setError("Invalid or missing reset link");
        setIsVerifying(false);
        return;
      }

      try {
        // Store the access token from the URL for password reset
        const accessToken = searchParams.get("access_token");
        if (accessToken) {
          localStorage.setItem("access_token", accessToken);
          setIsValid(true);
        } else {
          // Verify the token hash with the backend
          const email = searchParams.get("email");
          if (email) {
            const response = await api.verifyOtp(email, tokenHash, "recovery");
            if (response.success) {
              setIsValid(true);
            } else {
              setError("Reset link has expired or is invalid");
            }
          } else {
            setError("Invalid reset link");
          }
        }
      } catch {
        setError("Failed to verify reset link");
      } finally {
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [searchParams]);

  if (isVerifying) {
    return (
      <div className="flex flex-col items-center justify-center space-y-4 py-8">
        <HugeiconsIcon
          icon={Loading03Icon}
          className="size-8 animate-spin text-muted-foreground"
        />
        <p className="text-sm text-muted-foreground">Verifying reset link...</p>
      </div>
    );
  }

  if (!isValid) {
    return (
      <div className="flex flex-col items-center justify-center space-y-4 py-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <HugeiconsIcon
            icon={Cancel01Icon}
            className="size-8 text-destructive"
          />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Invalid reset link
          </h1>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
        <Button
          className="cursor-pointer"
          onClick={() => router.push("/forgot-password")}
        >
          Request new link
        </Button>
      </div>
    );
  }

  return <ResetPasswordForm />;
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center space-y-4 py-8">
      <HugeiconsIcon
        icon={Loading03Icon}
        className="size-8 animate-spin text-muted-foreground"
      />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <AuthCard>
        <Suspense fallback={<LoadingState />}>
          <ResetPasswordContent />
        </Suspense>
      </AuthCard>
    </AuthLayout>
  );
}

