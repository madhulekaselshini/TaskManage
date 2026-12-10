import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function Home() {
  const props = await loadDashboardProps();
  return <TaskDashboard {...props} initialView="dashboard" />;
}
