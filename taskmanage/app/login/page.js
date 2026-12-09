import { auth } from "@/auth";
import LoginForm from "@/components/LoginForm";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function LoginPage({ searchParams }) {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/");
  }

  const params = await searchParams;

  return (
    <main id="main-content" className="flex flex-1 items-center justify-center bg-app px-4 py-10">
      <section className="w-full max-w-md rounded-xl border border-subtle bg-card p-6 shadow-sm">
        <p className="text-sm font-medium text-accent-blue">TaskManage</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Sign in</h1>
        {params?.registered === "1" && (
          <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            Account created. Sign in with your email and password.
          </p>
        )}
        <LoginForm />
        <p className="mt-5 text-sm text-slate-600">
          New to TaskManage?{" "}
          <Link className="font-semibold text-blue-700 hover:underline" href="/register">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
