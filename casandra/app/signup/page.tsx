import { AuthLayout, AuthCard, SignupForm } from "@/components/auth";

export default function SignupPage() {
  return (
    <AuthLayout>
      <AuthCard>
        <SignupForm />
      </AuthCard>
    </AuthLayout>
  );
}

