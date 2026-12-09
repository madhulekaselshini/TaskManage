"use client";

import { useActionState, useState } from "react";
import { registerUser } from "../lib/auth-actions.js";
import PasswordInput from "./PasswordInput";

const initialState = { error: "" };

export default function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerUser, initialState);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="register-name" className="mb-1 block text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="register-name"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={100}
          className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-primary outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>
      <div>
        <label htmlFor="register-email" className="mb-1 block text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          maxLength={254}
          className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-primary outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>
      <div>
        <label htmlFor="register-password" className="mb-1 block text-sm font-medium text-slate-700">
          Password
        </label>
        <PasswordInput
          id="register-password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          maxUtf8Bytes={72}
          required
        />
        <p className="mt-1 text-xs text-slate-500">
          Use at least 8 characters and no more than 72 UTF-8 bytes.
        </p>
      </div>
      <div>
        <label htmlFor="register-confirm-password" className="mb-1 block text-sm font-medium text-slate-700">
          Confirm password
        </label>
        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={8}
          maxUtf8Bytes={72}
          required
        />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
