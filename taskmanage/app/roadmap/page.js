import ProgressionView from "@/components/ProgressionView";
import { loadDashboardProps } from "@/lib/dashboard-page";

export default async function RoadmapPage() {
  await loadDashboardProps();
  return <ProgressionView />;
}
