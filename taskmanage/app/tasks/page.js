import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function TasksPage() {
  const props = await loadDashboardProps();
  return <TaskDashboard key="all" {...props} initialView="all" />;
}
