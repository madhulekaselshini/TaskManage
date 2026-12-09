import { auth } from "@/auth";
import RegisterForm from "@/components/RegisterForm";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function RegisterPage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/");
  }

  return (
    <main id="main-content" className="flex flex-1 items-center justify-center bg-app px-4 py-10">
      <section className="w-full max-w-md rounded-xl border border-subtle bg-card p-6 shadow-sm">
        <p className="text-sm font-medium text-accent-blue">TaskManage</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Create an account</h1>
        <RegisterForm />
        <p className="mt-5 text-sm text-slate-600">
          Already have an account?{" "}
          <Link className="font-semibold text-blue-700 hover:underline" href="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
