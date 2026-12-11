"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchWithRecovery } from "@/lib/client-fetch";

const ranks = [
  { level: 5, title: "Apprentice" }, { level: 10, title: "Achiever" },
  { level: 20, title: "Expert" }, { level: 35, title: "Master" },
  { level: 50, title: "Champion" }, { level: 75, title: "Legend" },
];

export default function ProgressionView() {
  const [progression, setProgression] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetchWithRecovery("/api/progression", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Could not load progression.");
        setProgression(data.progression);
      })
      .catch((cause) => { if (cause.name !== "AbortError") setError(cause.message || "Could not load progression."); });
    return () => controller.abort();
  }, []);

  if (error) return <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 p-6"><p role="alert" className="rounded-xl border border-accent-red/30 bg-card p-5 text-accent-red">{error}</p></main>;
  if (!progression) return <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 p-6"><p role="status" className="rounded-xl border border-subtle bg-card p-5 text-secondary">Loading progression…</p></main>;

  const upcomingRanks = ranks.filter((rank) => rank.level > progression.level).slice(0, 3);
  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-wide text-accent-amber">Your journey</p><h1 className="mt-1 text-3xl font-bold text-primary">Progression roadmap</h1><p className="mt-2 text-secondary">Earn XP, build consistency, and unlock achievement rewards.</p></div>
        <Link href="/profile" className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm font-semibold text-secondary hover:bg-surface">View profile</Link>
      </header>
      <section className="rounded-2xl border border-subtle bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm text-secondary">Current rank</p><h2 className="mt-1 text-2xl font-bold text-primary">{progression.rankTitle} · Level {progression.level}</h2></div>
          <p className="text-lg font-bold text-accent-amber">{progression.totalXp.toLocaleString()} XP</p>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted-surface" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={progression.xpForNextLevel} aria-valuenow={progression.xpIntoLevel}>
          <div className="h-full rounded-full bg-accent-blue transition-[width]" style={{ width: `${Math.min(100, (progression.xpIntoLevel / progression.xpForNextLevel) * 100)}%` }} />
        </div>
        <p className="mt-2 text-sm text-secondary">{progression.xpIntoLevel} / {progression.xpForNextLevel} XP this level · {Math.max(0, progression.nextLevelXp - progression.totalXp)} XP to Level {progression.level + 1}</p>
      </section>
      <section className="mt-5 rounded-2xl border border-subtle bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-primary">Next rank milestones</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {upcomingRanks.length ? upcomingRanks.map((rank) => <article key={rank.level} className="rounded-xl border border-subtle bg-surface p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Level {rank.level}</p><h3 className="mt-1 font-bold text-primary">{rank.title}</h3><p className="mt-2 text-sm text-secondary">{Math.max(0, 100 * (rank.level - 1) * rank.level / 2 - progression.totalXp)} XP remaining</p></article>) : <p className="text-sm text-secondary">You have reached the highest named rank.</p>}
        </div>
      </section>
      <section className="mt-5" aria-labelledby="roadmap-achievements-heading">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><h2 id="roadmap-achievements-heading" className="text-lg font-semibold text-primary">Achievements</h2><p className="mt-1 text-sm text-secondary">Each unlock gives the XP reward shown on its card.</p></div><span className="text-sm text-muted">{progression.achievements.filter((item) => item.unlocked).length} / {progression.achievements.length} unlocked</span></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {progression.achievements.map((achievement) => {
            const percentage = Math.min(100, Math.round((achievement.progress / achievement.target) * 100));
            return <article key={achievement.key} className={`rounded-xl border p-4 ${achievement.unlocked ? "border-accent-amber/40 bg-accent-amber-soft" : "border-subtle bg-card"}`}>
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold text-primary">{achievement.title}</h3><span className="shrink-0 text-xs font-bold text-accent-amber">+{achievement.rewardXp} XP</span></div>
              <p className="mt-1 text-sm text-secondary">{achievement.hint}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-secondary"><span>{achievement.unlocked ? "Unlocked" : "Progress"}</span><span>{achievement.progress} / {achievement.target}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted-surface" role="progressbar" aria-label={`${achievement.title} progress`} aria-valuemin={0} aria-valuemax={achievement.target} aria-valuenow={achievement.progress}><div className="h-full rounded-full bg-accent-green" style={{ width: `${percentage}%` }} /></div>
            </article>;
          })}
        </div>
      </section>
    </main>
  );
}
