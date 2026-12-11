"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchWithRecovery } from "@/lib/client-fetch";

const avatarColors = {
  blue: "#2563eb", green: "#059669", violet: "#7c3aed",
  amber: "#d97706", rose: "#e11d48", slate: "#475569",
};

function niceName(key) {
  return key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatFocus(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export default function ProfileView() {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [avatarColor, setAvatarColor] = useState("blue");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRecovery("/api/user/profile", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Could not load your profile.");
        setProfile(data.profile);
        setName(data.profile.name || "");
        setAvatarColor(data.profile.avatarColor || "blue");
      })
      .catch((cause) => { if (cause.name !== "AbortError") setError(cause.message || "Could not load your profile."); });
    return () => controller.abort();
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, avatarColor }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Could not save your profile.");
      setProfile((current) => ({ ...current, ...data.profile }));
      setMessage("Profile updated.");
    } catch (cause) { setError(cause.message || "Could not save your profile."); }
    finally { setSaving(false); }
  }

  const initials = (name || profile?.email || "TM").split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  if (!profile && !error) return <div className="mx-auto w-full max-w-5xl flex-1 p-6"><p role="status" className="rounded-xl border border-subtle bg-card p-5 text-secondary">Loading profile…</p></div>;

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">Your account</p><h1 className="mt-1 text-3xl font-bold text-primary">Profile</h1></div>
        <Link href="/settings" className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm font-semibold text-secondary hover:bg-surface">Settings</Link>
      </header>
      {profile && <>
        <section className="flex flex-col gap-5 rounded-2xl border border-subtle bg-card p-5 sm:flex-row sm:items-center sm:p-6">
          <svg aria-label={`${name || "User"} avatar`} role="img" viewBox="0 0 80 80" className="size-20 shrink-0 rounded-full">
            <circle cx="40" cy="40" r="40" fill={avatarColors[profile.avatarColor] || avatarColors.blue} />
            <text x="40" y="51" textAnchor="middle" fill="white" fontSize="27" fontWeight="700" fontFamily="sans-serif">{initials}</text>
          </svg>
          <form onSubmit={saveProfile} className="grid flex-1 gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-secondary">Display name<input maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary" /></label>
            <label className="text-sm font-medium text-secondary">Avatar color<select value={avatarColor} onChange={(event) => setAvatarColor(event.target.value)} className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary">{Object.keys(avatarColors).map((color) => <option key={color} value={color}>{niceName(color)}</option>)}</select></label>
            <div className="sm:col-span-2"><button disabled={saving} className="rounded-lg bg-accent-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving…" : "Save profile"}</button></div>
          </form>
        </section>
        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-xl border border-subtle bg-card p-4"><p className="text-sm text-secondary">Rank · Level</p><p className="mt-1 text-xl font-bold text-primary">{profile.rankTitle} · {profile.level}</p></article>
          <article className="rounded-xl border border-subtle bg-card p-4"><p className="text-sm text-secondary">Total XP</p><p className="mt-1 text-xl font-bold text-primary">{profile.totalXp.toLocaleString()} XP</p></article>
          <article className="rounded-xl border border-subtle bg-card p-4"><p className="text-sm text-secondary">Current streak</p><p className="mt-1 text-xl font-bold text-primary">{profile.currentStreak} days</p></article>
          <article className="rounded-xl border border-subtle bg-card p-4"><p className="text-sm text-secondary">Longest streak · Focus logged</p><p className="mt-1 text-xl font-bold text-primary">{profile.longestStreak} days · {formatFocus(profile.focusSeconds)}</p></article>
        </section>
        <section className="mt-5 rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-primary">Unlocked achievements</h2>
          {profile.achievements.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{profile.achievements.map((achievement) => <article key={achievement.id} className="rounded-xl border border-subtle bg-surface p-4"><p className="font-semibold text-primary">{niceName(achievement.achievementKey)}</p><p className="mt-1 text-sm text-secondary">Unlocked {new Intl.DateTimeFormat(undefined, { timeZone: profile.timeZone, dateStyle: "medium" }).format(new Date(achievement.unlockedAt))}</p><p className="mt-2 text-xs font-semibold text-accent-amber">+{achievement.rewardXp} XP</p></article>)}</div> : <p className="mt-3 text-sm text-secondary">Achievements will appear here when you unlock them.</p>}
        </section>
        <section className="mt-5 rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-primary">XP history</h2>
          {profile.xpHistory.length ? <ol className="mt-4 divide-y divide-subtle">{profile.xpHistory.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium text-primary">{item.title}</p><p className="mt-1 text-xs text-muted">{niceName(item.type)} · {new Intl.DateTimeFormat(undefined, { timeZone: profile.timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(item.occurredAt))}</p></div><span className={`shrink-0 font-semibold ${item.xp < 0 ? "text-accent-red" : "text-accent-amber"}`}>{item.xp > 0 ? "+" : ""}{item.xp} XP</span></li>)}</ol> : <p className="mt-3 text-sm text-secondary">XP events will appear here as they are recorded.</p>}
        </section>
      </>}
      {error && <p role="alert" className="mt-4 text-sm text-accent-red">{error}</p>}
      {message && <p role="status" className="mt-4 text-sm text-accent-green">{message}</p>}
    </div>
  );
}
