import { createCsv, createExcelWorkbook, exportDatasets } from "@/lib/data-export";
import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { loadWorkspaceData, serializeWorkspaceData } from "@/lib/workspace-data";

async function handleGET(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to export your workspace." }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  const format = searchParams.get("format");
  const dataset = searchParams.get("dataset");
  if (!["csv", "xlsx"].includes(format)) {
    return Response.json({ error: "Choose CSV or Excel format." }, { status: 400 });
  }
  if (format === "csv" && !Object.hasOwn(exportDatasets, dataset)) {
    return Response.json({ error: "Choose a valid CSV dataset." }, { status: 400 });
  }

  const workspace = await prisma.$transaction(
    (transaction) => loadWorkspaceData(transaction, userId),
    { isolationLevel: "RepeatableRead" },
  );
  if (!workspace.profile) {
    return Response.json({ error: "Workspace profile not found." }, { status: 404 });
  }

  const data = serializeWorkspaceData(workspace);
  const timestamp = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const body = createCsv(dataset, data[dataset]);
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="taskmanage-${dataset}-${timestamp}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const workbook = await createExcelWorkbook(data);
  return new Response(workbook, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="taskmanage-export-${timestamp}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export const GET = withJsonErrorHandling(handleGET);
