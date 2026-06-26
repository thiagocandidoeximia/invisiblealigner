import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { ChangePasswordForm } from "./change-form";

export default async function ChangePasswordPage() {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="mb-8">
        <Logo size="md" />
      </div>
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold">Defina uma nova senha</h1>
          <p className="text-sm text-muted-light">
            No primeiro acesso, é obrigatório trocar a senha fornecida pelo
            administrador.
          </p>
        </div>
        <ChangePasswordForm />
      </div>
    </main>
  );
}
