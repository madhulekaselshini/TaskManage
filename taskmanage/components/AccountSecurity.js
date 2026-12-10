"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

export default function AccountSecurity() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function read(response) {
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error || "The request could not be completed.");
    return data;
  }

  async function changePassword(event) {
    event.preventDefault();
    if (newPassword !== confirmPassword) return setError("New passwords do not match.");
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/user/password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      await read(response);
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setMessage("Password changed successfully.");
    } catch (cause) { setError(cause.message || "Could not change password."); }
    finally { setBusy(false); }
  }

  async function deleteAccount(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/user/account", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      await read(response);
      await signOut({ redirectTo: "/login?accountDeleted=1" });
    } catch (cause) { setError(cause.message || "Could not delete account."); setBusy(false); }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary";
  return (
    <section aria-labelledby="security-heading" className="rounded-xl border border-subtle bg-card p-5 sm:p-6">
      <h2 id="security-heading" className="font-semibold text-primary">Account security</h2>
      <form onSubmit={changePassword} className="mt-4 grid gap-3 sm:grid-cols-2">
        <h3 className="sm:col-span-2 text-sm font-semibold text-secondary">Change password</h3>
        <label className="text-sm text-secondary">Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} /></label>
        <span className="hidden sm:block" />
        <label className="text-sm text-secondary">New password<input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} /></label>
        <label className="text-sm text-secondary">Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} /></label>
        <button disabled={busy} className="w-fit rounded-lg border border-subtle px-4 py-2 text-sm font-semibold text-secondary hover:bg-surface disabled:opacity-60">Update password</button>
      </form>
      <form onSubmit={deleteAccount} className="mt-7 rounded-xl border border-accent-red/30 bg-accent-red-soft p-4">
        <h3 className="font-semibold text-primary">Delete account</h3>
        <p className="mt-1 text-sm text-secondary">This permanently removes your tasks, projects, focus sessions, and profile. Enter your password to confirm.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input required type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} aria-label="Password to confirm account deletion" placeholder="Your password" className="min-w-0 flex-1 rounded-lg border border-subtle bg-card px-3 py-2 text-primary" />
          <button disabled={busy} className="rounded-lg bg-accent-red px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Delete my account</button>
        </div>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-accent-red">{error}</p>}
      {message && <p role="status" className="mt-4 text-sm text-accent-green">{message}</p>}
    </section>
  );
}
