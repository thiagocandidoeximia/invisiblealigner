import Link from "next/link";
import { signOut, auth } from "@/lib/auth";
import { Logo } from "./Logo";

export async function AppHeader() {
  const session = await auth();
  const user = session?.user;
  const isAdmin = user?.role === "admin";

  return (
    <header className="border-b border-white/10 bg-black">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="block">
          <Logo size="sm" />
        </Link>
        <nav className="flex items-center gap-4 text-xs uppercase tracking-wider">
          <Link href="/" className="text-white hover:text-silver">
            Gerar
          </Link>
          <Link href="/historico" className="text-white hover:text-silver">
            Histórico
          </Link>
          {isAdmin && (
            <Link href="/admin" className="text-silver hover:text-white">
              Admin
            </Link>
          )}
          <span className="text-muted-light hidden sm:inline">
            {user?.name}
          </span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button
              type="submit"
              className="text-muted-light hover:text-white text-xs uppercase tracking-wider"
            >
              Sair
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
