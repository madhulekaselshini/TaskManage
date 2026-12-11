import TaskDashboard from "@/components/TaskDashboard";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function ProjectsPage() {
  const props = await loadDashboardProps();
  return <TaskDashboard key="projects" {...props} initialView="projects" />;
}
