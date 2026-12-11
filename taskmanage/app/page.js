import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

const dashboardViews = new Set([
  "calendar",
  "focus",
  "dueToday",
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "archived",
  "deleted",
]);

export default async function Home({ searchParams }) {
  const props = await loadDashboardProps();
  const params = await searchParams;
  const requestedView = params?.view;
  const initialView = dashboardViews.has(requestedView)
    ? requestedView
    : "dashboard";

  return (
    <TaskDashboard
      key={initialView}
      {...props}
      initialView={initialView}
    />
  );
}
