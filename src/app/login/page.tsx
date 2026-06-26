import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ changed?: string }>;
}) {
  const session = await auth();
  if (session) redirect("/");
  const { changed } = await searchParams;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="mb-8">
        <Logo size="lg" />
      </div>
      <div className="w-full max-w-sm space-y-4">
        {changed && (
          <p className="rounded-md border border-silver/30 bg-surface-light p-3 text-sm text-silver-light">
            Senha alterada com sucesso. Entre com a nova senha.
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
