import { Suspense } from "react";
import { AuthLayout, AuthCard, SignupForm } from "@/components/auth";
import { Skeleton } from "@/components/ui/skeleton";

function SignupFormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <Skeleton className="h-6 w-36 mx-auto" />
        <Skeleton className="h-4 w-52 mx-auto" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <AuthLayout>
      <AuthCard>
        <Suspense fallback={<SignupFormSkeleton />}>
          <SignupForm />
        </Suspense>
      </AuthCard>
    </AuthLayout>
  );
}

