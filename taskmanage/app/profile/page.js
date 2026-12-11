import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function ProfilePage() {
  const props = await loadDashboardProps();
  return <TaskDashboard key="profile" {...props} initialView="profile" />;
}
