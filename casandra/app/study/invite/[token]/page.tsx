"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  CheckmarkCircle02Icon,
  Cancel01Icon,
  StudyLampIcon,
  Login01Icon,
  UserAdd01Icon,
  Time01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { AuthLayout, AuthCard } from "@/components/auth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface StudyInvitationData {
  id: string;
  study_id: string;
  email: string;
  status: string;
  study?: {
    id: string;
    name: string;
    goal: string | null;
    reward_type: string | null;
    reward_amount: number | null;
    product?: {
      id: string;
      name: string;
      logo_url: string | null;
    };
  };
}

type PageState =
  | "loading"
  | "valid"
  | "invalid"
  | "redirecting"
  | "ended"
  | "already_completed";

export default function StudyInvitePage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const token = params.token as string;

  const [pageState, setPageState] = useState<PageState>("loading");
  const [invitation, setInvitation] = useState<StudyInvitationData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const cardRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // Validate the study invitation token on mount
  useEffect(() => {
    async function validateToken() {
      if (!token) {
        setPageState("invalid");
        setErrorMessage("No invitation token provided");
        return;
      }

      try {
        const response = await api.validateStudyInvitation(token);
        if (response.success && response.data) {
          setInvitation(response.data);
          setPageState("valid");
        } else {
          // Handle specific error codes
          const errorCode = response.error;
          if (response.data) {
            setInvitation(response.data as StudyInvitationData);
          }

          switch (errorCode) {
            case "STUDY_ENDED":
              setPageState("ended");
              setErrorMessage(response.message || "This study has ended");
              break;
            case "ALREADY_COMPLETED":
              setPageState("already_completed");
              setErrorMessage(response.message || "You have already completed this study");
              break;
            default:
              setPageState("invalid");
              setErrorMessage(response.message || "Invalid invitation");
          }
        }
      } catch {
        setPageState("invalid");
        setErrorMessage("Failed to validate invitation");
      }
    }

    validateToken();
  }, [token]);

  // If user is logged in and invitation is valid, redirect to study
  useEffect(() => {
    if (!authLoading && user && pageState === "valid" && invitation) {
      setPageState("redirecting");
      // Mark as viewed and redirect to my-studies
      api.markStudyViewed(invitation.id).finally(() => {
        router.push(`/my-studies?study=${invitation.study_id}`);
      });
    }
  }, [authLoading, user, pageState, invitation, router]);

  // Animate card on valid state
  useEffect(() => {
    if (pageState === "valid" && cardRef.current && !user) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [pageState, user]);

  // Animate status state
  useEffect(() => {
    const statusStates: PageState[] = ["invalid", "ended", "already_completed"];
    if (statusStates.includes(pageState) && statusRef.current) {
      gsap.fromTo(
        statusRef.current,
        { opacity: 0, scale: 0.95 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [pageState]);

  const studyName = invitation?.study?.name || "the study";

  // Loading state
  if (pageState === "loading" || authLoading) {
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

  // Redirecting state (user is logged in)
  if (pageState === "redirecting") {
    return (
      <AuthLayout>
        <AuthCard>
          <div className="flex flex-col items-center justify-center space-y-4 py-8">
            <HugeiconsIcon
              icon={Loading03Icon}
              className="size-8 animate-spin text-muted-foreground"
            />
            <p className="text-sm text-muted-foreground">Redirecting to study...</p>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // Study ended state
  if (pageState === "ended") {
    return (
      <AuthLayout>
        <AuthCard>
          <div ref={statusRef} className="space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <HugeiconsIcon
                icon={Time01Icon}
                className="size-8 text-muted-foreground"
              />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Study Ended
              </h1>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{studyName}</span> has ended and is no longer accepting participants.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Thank you for your interest. Check out other available studies.
            </p>
            <Button
              className="w-full cursor-pointer"
              onClick={() => router.push(user ? "/my-studies" : "/login")}
            >
              {user ? "Go to My Studies" : "Go to Login"}
            </Button>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // Already completed state
  if (pageState === "already_completed") {
    return (
      <AuthLayout>
        <AuthCard>
          <div ref={statusRef} className="space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                className="size-8 text-green-600 dark:text-green-400"
              />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Already Completed
              </h1>
              <p className="text-sm text-muted-foreground">
                You have already completed <span className="font-medium text-foreground">{studyName}</span>.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Thank you for your participation! Check out other available studies.
            </p>
            <Button
              className="w-full cursor-pointer"
              onClick={() => router.push(user ? "/my-studies" : "/login")}
            >
              {user ? "Go to My Studies" : "Go to Login"}
            </Button>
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
          <div ref={statusRef} className="space-y-6 text-center">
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
              The invitation may have expired or the link may be incorrect.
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

  // Valid invitation - show login/signup options (user not logged in)
  const productName = invitation?.study?.product?.name || "a research team";
  const rewardText = invitation?.study?.reward_type && invitation?.study?.reward_amount
    ? `$${invitation.study.reward_amount} ${invitation.study.reward_type}`
    : null;

  return (
    <AuthLayout>
      <AuthCard>
        <div ref={cardRef} className="space-y-6">
          {/* Header */}
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <HugeiconsIcon
                icon={StudyLampIcon}
                className="size-7 text-primary"
              />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                You&apos;re Invited!
              </h1>
              <p className="text-sm text-muted-foreground">
                {productName} has invited you to participate in
              </p>
              <p className="text-base font-medium text-foreground">
                {studyName}
              </p>
            </div>
          </div>

          {/* Study details */}
          {(invitation?.study?.goal || rewardText) && (
            <div className="rounded-lg border-[0.5px] border-border bg-muted/30 p-4 space-y-2">
              {invitation?.study?.goal && (
                <p className="text-xs text-muted-foreground">
                  {invitation.study.goal}
                </p>
              )}
              {rewardText && (
                <div className="flex items-center gap-2">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    className="size-4 text-green-500"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Earn {rewardText}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Auth options */}
          <div className="space-y-3">
            <p className="text-xs text-center text-muted-foreground">
              Sign in or create an account to participate
            </p>

            <Button
              className="w-full cursor-pointer"
              onClick={() => router.push(`/login?redirect=/study/invite/${token}`)}
            >
              <HugeiconsIcon icon={Login01Icon} className="size-4 mr-2" />
              Sign In
            </Button>

            <Button
              variant="outline"
              className="w-full cursor-pointer"
              onClick={() => router.push(`/signup?redirect=/study/invite/${token}`)}
            >
              <HugeiconsIcon icon={UserAdd01Icon} className="size-4 mr-2" />
              Create Account
            </Button>
          </div>

          {/* Footer */}
          <p className="text-[10px] text-center text-muted-foreground">
            By participating, you agree to share your feedback with the research team.
          </p>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
