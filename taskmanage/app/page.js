import { auth } from "@/auth";
import { redirect } from "next/navigation";
import TaskDashboard from "@/components/TaskDashboard";

export default async function Home() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return <TaskDashboard />;
}
