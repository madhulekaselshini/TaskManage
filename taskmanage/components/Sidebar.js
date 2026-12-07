const navigationItems = [
  { id: "dashboard", label: "Dashboard" },
  { id: "calendar", label: "Calendar" },
  { id: "focus", label: "Focus Tracker" },
  { id: "all", label: "My Tasks" },
  { id: "PENDING", label: "Pending" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "COMPLETED", label: "Completed" },
  { id: "deleted", label: "Deleted History" },
];

export default function Sidebar({ activeView, onNavigate }) {
  return (
    <aside className="bg-slate-900 text-white md:min-h-screen md:w-64 md:shrink-0">
      <div className="px-5 py-5 md:sticky md:top-0">
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          className="text-2xl font-bold tracking-tight"
        >
          TaskManage
        </button>
        <nav aria-label="Main navigation" className="mt-5 md:mt-10">
          <ul className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
            {navigationItems.map((item) => {
              const isActive = activeView === item.id;

              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
