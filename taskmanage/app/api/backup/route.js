import { Buffer } from "node:buffer";
import { restoreWorkspace } from "@/lib/backup-restore";
import { withJsonErrorHandling } from "@/lib/api-route";
import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { loadWorkspaceData, serializeWorkspaceData } from "@/lib/workspace-data";

const maximumBackupBytes = 10 * 1024 * 1024;

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to back up your workspace." }, { status: 401 });
  }

  const workspace = await prisma.$transaction(
    (transaction) => loadWorkspaceData(transaction, userId),
    { isolationLevel: "RepeatableRead" },
  );
  if (!workspace.profile) {
    return Response.json({ error: "Workspace profile not found." }, { status: 404 });
  }

  const serialized = serializeWorkspaceData(workspace);
  const { profile, ...data } = serialized;
  const backup = {
    format: "taskmanage-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    profile,
    data,
  };
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="taskmanage-backup-${date}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}

async function readBackup(request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumBackupBytes) {
    return { error: "Backup files must be 10 MB or smaller.", status: 413 };
  }
  if (!request.body) {
    return { error: "Choose a TaskManage backup file.", status: 400 };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    totalBytes += value.byteLength;
    if (totalBytes > maximumBackupBytes) {
      await reader.cancel();
      return { error: "Backup files must be 10 MB or smaller.", status: 413 };
    }
    chunks.push(Buffer.from(value));
  }

  try {
    return { data: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: "The selected backup is not valid JSON.", status: 400 };
    }
    throw error;
  }
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to restore your workspace." }, { status: 401 });
  }

  const body = await readBackup(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: body.status });
  }

  const result = await restoreWorkspace(prisma, userId, body.data);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({
    restored: true,
    policy: "merge",
    counts: result.counts,
    note: "Existing records with matching IDs were kept; backup credentials, notification subscriptions, and Coach consent were not imported.",
  });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
