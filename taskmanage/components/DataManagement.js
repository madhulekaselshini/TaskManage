"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchWithRecovery } from "@/lib/client-fetch";

const csvDatasets = [
  ["tasks", "Tasks"],
  ["completionLogs", "Completion logs"],
  ["projects", "Projects"],
  ["goals", "Goals"],
  ["focusSessions", "Focus sessions"],
];

function getFilename(response, fallback) {
  const contentDisposition = response.headers.get("content-disposition");
  const match = contentDisposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

async function downloadFile(url, fallbackName) {
  const response = await fetchWithRecovery(url, { cache: "no-store" });
  if (!response.ok) {
    let data;
    try {
      data = await response.json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    throw new Error(data?.error || "Could not download the export.");
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = getFilename(response, fallbackName);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export default function DataManagement() {
  const router = useRouter();
  const fileInputRef = useRef(null);
  const [dataset, setDataset] = useState("tasks");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreFile, setRestoreFile] = useState(null);
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState("");
  const [restoreError, setRestoreError] = useState("");

  async function exportData(format) {
    setIsExporting(true);
    setExportError("");
    try {
      const params = new URLSearchParams({ format });
      if (format === "csv") {
        params.set("dataset", dataset);
      }
      await downloadFile(
        `/api/export?${params}`,
        `taskmanage-${dataset}.${format}`,
      );
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Could not download the export.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  async function exportBackup() {
    setIsExporting(true);
    setExportError("");
    try {
      await downloadFile("/api/backup", "taskmanage-backup.json");
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Could not download the backup.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  async function selectBackup(event) {
    const file = event.target.files?.[0] ?? null;
    setRestoreFile(null);
    setConfirmMerge(false);
    setRestoreMessage("");
    setRestoreError("");
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setRestoreError("Backup files must be 10 MB or smaller.");
      return;
    }

    try {
      const backup = JSON.parse(await file.text());
      if (
        backup?.format !== "taskmanage-backup" ||
        backup?.version !== 1 ||
        !backup?.data ||
        typeof backup.data !== "object"
      ) {
        throw new Error("Choose a supported TaskManage backup file.");
      }
      setRestoreFile(file);
    } catch (error) {
      setRestoreError(
        error instanceof Error
          ? error.message
          : "The selected backup could not be read.",
      );
    }
  }

  async function restoreBackup() {
    if (!restoreFile || !confirmMerge || isRestoring) return;

    setIsRestoring(true);
    setRestoreError("");
    setRestoreMessage("");
    try {
      const response = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: await restoreFile.text(),
      });
      let data;
      try {
        data = await response.json();
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error("The server returned an invalid restore response.");
        }
        throw error;
      }

      if (!response.ok) {
        throw new Error(data?.error || "Could not restore the backup.");
      }

      const imported = Object.entries(data.counts)
        .map(([name, count]) => `${count} ${name}`)
        .join(", ");
      setRestoreMessage(
        `Restore complete. Imported ${imported || "no new records"}.`,
      );
      router.refresh();
      setRestoreFile(null);
      setConfirmMerge(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      setRestoreError(
        error instanceof Error ? error.message : "Could not restore the backup.",
      );
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <section
      aria-labelledby="data-management-heading"
      className="rounded-2xl border border-subtle bg-card p-5 shadow-sm sm:p-6"
    >
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">
          Your data
        </p>
        <h2
          id="data-management-heading"
          className="mt-1 text-xl font-semibold text-primary"
        >
          Export, backup & restore
        </h2>
        <p className="mt-1 text-sm text-secondary">
          Download your task and productivity data, or validate and merge a
          previous TaskManage backup.
        </p>
      </header>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-subtle bg-surface p-4">
          <h3 className="font-semibold text-primary">Export data</h3>
          <label
            htmlFor="export-dataset"
            className="mt-3 block text-sm font-medium text-secondary"
          >
            CSV dataset
          </label>
          <select
            id="export-dataset"
            value={dataset}
            onChange={(event) => setDataset(event.target.value)}
            className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            {csvDatasets.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportData("csv")}
              disabled={isExporting}
              className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm font-semibold text-secondary hover:bg-muted-surface disabled:opacity-60"
            >
              Export selected CSV
            </button>
            <button
              type="button"
              onClick={() => exportData("xlsx")}
              disabled={isExporting}
              className="rounded-lg bg-accent-blue px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              Export all as Excel
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            Excel includes separate sheets for tasks, completion logs,
            projects, goals, and focus sessions.
          </p>
          <button
            type="button"
            onClick={exportBackup}
            disabled={isExporting}
            className="mt-4 rounded-lg border border-accent-blue/30 bg-accent-blue-soft px-3 py-2 text-sm font-semibold text-accent-blue hover:opacity-90 disabled:opacity-60"
          >
            Download full JSON backup
          </button>
          {exportError && (
            <p role="alert" className="mt-3 text-sm text-accent-red">
              {exportError}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-4">
          <h3 className="font-semibold text-primary">Restore a backup</h3>
          <p className="mt-1 text-sm text-secondary">
            Records are merged. Existing records with matching IDs are kept;
            account credentials, push subscriptions, and Coach consent are
            never imported. Profile preferences in the backup are restored.
          </p>
          <label
            htmlFor="backup-file"
            className="mt-3 block text-sm font-medium text-secondary"
          >
            TaskManage backup file
          </label>
          <input
            ref={fileInputRef}
            id="backup-file"
            type="file"
            accept=".json,application/json"
            onChange={selectBackup}
            className="mt-1 block w-full text-sm text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-card file:px-3 file:py-2 file:font-semibold file:text-primary"
          />
          {restoreFile && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm font-medium text-amber-900">
                Ready to merge {restoreFile.name}
              </p>
              <label className="mt-2 flex items-start gap-2 text-sm text-amber-900">
                <input
                  type="checkbox"
                  checked={confirmMerge}
                  onChange={(event) => setConfirmMerge(event.target.checked)}
                  className="mt-1 accent-amber-700"
                />
                <span>
                  I understand that profile preferences will be restored and
                  matching record IDs will be skipped.
                </span>
              </label>
              <button
                type="button"
                onClick={restoreBackup}
                disabled={!confirmMerge || isRestoring}
                className="mt-3 rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRestoring ? "Validating and restoring…" : "Confirm merge restore"}
              </button>
            </div>
          )}
          {restoreError && (
            <p role="alert" className="mt-3 text-sm text-accent-red">
              {restoreError}
            </p>
          )}
          {restoreMessage && (
            <p role="status" className="mt-3 text-sm font-medium text-accent-green">
              {restoreMessage}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
