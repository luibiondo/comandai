import type { Metadata } from "next";
import { AuthCard } from "@/features/session/auth-card";
import { LoginForm } from "@/features/session/login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <AuthCard title="Entrar no portal">
      <LoginForm />
    </AuthCard>
  );
}
