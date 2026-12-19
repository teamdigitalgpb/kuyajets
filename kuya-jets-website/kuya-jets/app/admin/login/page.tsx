import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/server/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/admin");
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-asphalt px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3 text-white">
          <Image src="/logo.png" alt="" width={48} height={48} className="rounded-[3px]" priority />
          <p className="font-display text-3xl font-black uppercase leading-none">Kuya <span className="text-jet">Jet&rsquo;s</span><span className="block font-sans text-sm font-medium normal-case text-white/70">Store management</span></p>
        </div>
        <div className="rounded-[4px] border-2 border-ink bg-board p-6">
          <h1 className="text-4xl">Sign in</h1>
          <LoginForm />
        </div>
        <p className="mt-4 text-sm text-white/60">Accounts are created by the store owner. Forgot your password? Ask the owner to reset it.</p>
      </div>
    </main>
  );
}
