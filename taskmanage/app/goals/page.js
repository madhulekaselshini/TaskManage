import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function GoalsPage() {
  const props = await loadDashboardProps();
  return <TaskDashboard key="goals" {...props} initialView="goals" />;
}
