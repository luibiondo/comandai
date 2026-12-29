import type { Metadata } from "next";
import { AuthCard } from "@/features/session/auth-card";
import { SignupForm } from "@/features/session/signup-form";

export const metadata: Metadata = { title: "Cadastro" };

export default function Page() {
  return (
    <AuthCard title="Cadastrar restaurante">
      <SignupForm />
    </AuthCard>
  );
}
