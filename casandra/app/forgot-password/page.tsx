import { AuthLayout, AuthCard, ForgotPasswordForm } from "@/components/auth";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <AuthCard>
        <ForgotPasswordForm />
      </AuthCard>
    </AuthLayout>
  );
}

