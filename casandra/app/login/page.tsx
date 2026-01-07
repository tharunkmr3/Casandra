import { AuthLayout, AuthCard, LoginForm } from "@/components/auth";

export default function LoginPage() {
  return (
    <AuthLayout>
      <AuthCard>
        <LoginForm />
      </AuthCard>
    </AuthLayout>
  );
}

