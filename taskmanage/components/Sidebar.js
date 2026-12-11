"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const coreItems = [
  { id: "dashboard", label: "Home", icon: "home" },
  { id: "all", label: "Tasks", icon: "tasks" },
  { id: "projects", label: "Projects", icon: "projects", countKey: "projects" },
  { id: "goals", label: "Goals", icon: "goals", countKey: "goals" },
  { id: "focus", label: "Focus", icon: "focus" },
  { id: "timeline", label: "Timeline", icon: "calendar" },
];

const secondaryItems = [
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "dueToday", label: "Due Today", icon: "calendar", countKey: "dueToday" },
  { id: "PENDING", label: "Pending", icon: "pending", countKey: "pending" },
  {
    id: "IN_PROGRESS",
    label: "In Progress",
    icon: "progress",
    countKey: "inProgress",
  },
  { id: "COMPLETED", label: "Completed", icon: "completed" },
  { id: "archived", label: "Archived", icon: "archived", countKey: "archived" },
  { id: "deleted", label: "Deleted", icon: "deleted", countKey: "deleted" },
];

const mobileBarItems = [
  { id: "dashboard", label: "Home", icon: "home" },
  { id: "all", label: "Tasks", icon: "tasks" },
  { id: "projects", label: "Projects", icon: "projects" },
  { id: "focus", label: "Focus", icon: "focus" },
  { id: "timeline", label: "Timeline", icon: "calendar" },
];

function NavIcon({ name }) {
  const shared = {
    "aria-hidden": true,
    className: "size-5 shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
  };

  const paths = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></>,
    tasks: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
    projects: <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
    goals: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    focus: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2M18.5 5.5 20 4" /></>,
    pending: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    progress: <><path d="M4 18a8 8 0 1 1 16 0" /><path d="m12 14 4-4M6 18h12" /></>,
    completed: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    archived: <><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" /></>,
    deleted: <><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  };

  return <svg {...shared}>{paths[name]}</svg>;
}

function ProfileLink({ onClick, active = false }) {
  return (
    <Link
      href="/profile"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
        active
          ? "bg-accent-blue-soft font-semibold text-accent-blue"
          : "text-secondary hover:bg-surface hover:text-primary"
      }`}
    >
      <NavIcon name="profile" />
      <span>Profile</span>
    </Link>
  );
}

function CountBadge({ count }) {
  if (count === undefined) return null;
  return (
    <span className="ml-auto min-w-6 rounded-full bg-muted-surface px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-secondary">
      {count}
    </span>
  );
}

function NavigationButton({ item, activeView, onNavigate, count, mobile = false }) {
  const isActive = activeView === item.id;
  return (
    <button
      type="button"
      onClick={() => onNavigate(item.id)}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-center ${mobile ? "flex-col justify-center gap-1 px-2 py-2 text-[11px]" : "w-full gap-3 rounded-xl px-3 py-2.5 text-left text-sm"} ${
        isActive
          ? "bg-accent-blue-soft font-semibold text-accent-blue"
          : "text-secondary hover:bg-surface hover:text-primary"
      }`}
    >
      <NavIcon name={item.icon} />
      <span className={mobile ? "leading-none" : ""}>{item.label}</span>
      {!mobile && <CountBadge count={count} />}
    </button>
  );
}

export default function Sidebar({
  activeView,
  onNavigate,
  counts = {},
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") setIsDrawerOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen]);

  function navigate(view) {
    onNavigate(view);
    setIsDrawerOpen(false);
  }

  const drawerItems = [
    { id: "goals", label: "Goals", icon: "goals", countKey: "goals" },
    ...secondaryItems,
  ];

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-subtle bg-surface md:block">
        <nav aria-label="Main navigation" className="sticky top-16 p-4">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Workspace
          </p>
          <ul className="space-y-1">
            {[...coreItems, ...secondaryItems].map((item) => (
              <li key={item.id}>
                <NavigationButton
                  item={item}
                  activeView={activeView}
                  onNavigate={navigate}
                  count={item.countKey ? counts[item.countKey] : undefined}
                />
              </li>
            ))}
            <li>
              <ProfileLink active={activeView === "profile"} />
            </li>
          </ul>
        </nav>
      </aside>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-subtle bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] md:hidden"
      >
        <ul className="grid grid-cols-6">
          {mobileBarItems.map((item) => (
            <li key={item.id}>
              <NavigationButton
                item={item}
                activeView={activeView}
                onNavigate={navigate}
                mobile
              />
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-expanded={isDrawerOpen}
              aria-controls="mobile-secondary-navigation"
              onClick={() => setIsDrawerOpen((open) => !open)}
              className={`flex w-full flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] ${isDrawerOpen || drawerItems.some((item) => item.id === activeView) ? "font-semibold text-accent-blue" : "text-secondary"}`}
            >
              <NavIcon name="more" />
              <span className="leading-none">More</span>
            </button>
          </li>
        </ul>
      </nav>

      {isDrawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setIsDrawerOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <section
            id="mobile-secondary-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="More destinations"
            className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl border border-subtle bg-card p-5 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] shadow-xl"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-surface" />
            <h2 className="mb-3 text-sm font-semibold text-primary">More</h2>
            <ul className="space-y-1">
              {drawerItems.map((item) => (
                <li key={item.id}>
                  <NavigationButton
                    item={item}
                    activeView={activeView}
                    onNavigate={navigate}
                    count={item.countKey ? counts[item.countKey] : undefined}
                  />
                </li>
              ))}
              <li>
                <ProfileLink
                  active={activeView === "profile"}
                  onClick={() => setIsDrawerOpen(false)}
                />
              </li>
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
