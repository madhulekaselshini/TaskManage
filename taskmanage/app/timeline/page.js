import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function TimelinePage() {
  const props = await loadDashboardProps();
  return <TaskDashboard key="timeline" {...props} initialView="timeline" />;
}
