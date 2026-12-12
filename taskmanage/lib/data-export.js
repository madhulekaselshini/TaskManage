import { strToU8, zipSync } from "fflate";

export const exportDatasets = {
  tasks: {
    label: "Tasks",
    columns: [
      ["id", "ID"],
      ["title", "Title"],
      ["description", "Description"],
      ["status", "Status"],
      ["priority", "Priority"],
      ["frequency", "Frequency"],
      ["recurrenceWeekdays", "Recurrence weekdays"],
      ["recurrenceParentId", "Recurrence parent ID"],
      ["dueDate", "Due date"],
      ["reminderSentFor", "Reminder sent for"],
      ["emailReminderSentFor", "Email reminder sent for"],
      ["completedAt", "Completed at"],
      ["difficulty", "Difficulty"],
      ["targetValue", "Target value"],
      ["unit", "Unit"],
      ["note", "Completion note"],
      ["mood", "Mood"],
      ["projectId", "Project ID"],
      ["goalId", "Goal ID"],
      ["archived", "Archived"],
      ["deletedAt", "Deleted at"],
      ["createdAt", "Created at"],
      ["updatedAt", "Updated at"],
    ],
  },
  completionLogs: {
    label: "Completion Logs",
    columns: [
      ["id", "ID"],
      ["taskId", "Task ID"],
      ["taskTitle", "Task title"],
      ["completedAt", "Completed at"],
      ["completionDate", "Completion date"],
      ["baseXp", "Base XP"],
      ["streakMultiplier", "Streak multiplier"],
      ["xpAwarded", "XP awarded"],
      ["reversedAt", "Reversed at"],
    ],
  },
  projects: {
    label: "Projects",
    columns: [
      ["id", "ID"],
      ["title", "Title"],
      ["description", "Description"],
      ["kind", "Kind"],
      ["startDate", "Start date"],
      ["endDate", "End date"],
      ["targetCompletionPct", "Target completion (%)"],
      ["color", "Color"],
      ["icon", "Icon"],
      ["archived", "Archived"],
      ["completionXpAwarded", "Completion XP awarded"],
      ["completionXp", "Completion XP"],
      ["goalId", "Goal ID"],
      ["createdAt", "Created at"],
      ["updatedAt", "Updated at"],
    ],
  },
  goals: {
    label: "Goals",
    columns: [
      ["id", "ID"],
      ["title", "Title"],
      ["outcomeDescription", "Outcome description"],
      ["targetDate", "Target date"],
      ["status", "Status"],
      ["color", "Color"],
      ["createdAt", "Created at"],
      ["updatedAt", "Updated at"],
    ],
  },
  focusSessions: {
    label: "Focus Sessions",
    columns: [
      ["id", "ID"],
      ["startedAt", "Started at"],
      ["endedAt", "Ended at"],
      ["plannedDurationMinutes", "Planned duration (minutes)"],
      ["elapsedSeconds", "Elapsed seconds"],
      ["status", "Status"],
      ["source", "Source"],
      ["manualDate", "Manual date"],
      ["isCompleted", "Completed"],
      ["xpAwarded", "XP awarded"],
      ["taskId", "Task ID"],
      ["projectId", "Project ID"],
    ],
  },
};

function exportValue(value) {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return value;
}

function preventFormulaInjection(value) {
  if (
    typeof value === "string" &&
    /^[\t\r ]*[=+\-@]/.test(value)
  ) {
    return `'${value}`;
  }
  return value;
}

function csvCell(value) {
  const text = String(preventFormulaInjection(exportValue(value)));
  return `"${text.replaceAll('"', '""')}"`;
}

export function createCsv(dataset, rows) {
  const definition = exportDatasets[dataset];
  if (!definition || !Array.isArray(rows)) {
    throw new Error("Choose a valid export dataset.");
  }

  const header = definition.columns.map(([, label]) => csvCell(label));
  const values = rows.map((row) =>
    definition.columns.map(([key]) => csvCell(row[key])).join(","),
  );
  return `\uFEFF${[header.join(","), ...values].join("\r\n")}\r\n`;
}

function escapeXml(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnName(index) {
  let name = "";
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function worksheetXml(definition, rows) {
  const allRows = [
    definition.columns.map(([, header]) => header),
    ...rows.map((row) =>
      definition.columns.map(([key]) =>
        preventFormulaInjection(exportValue(row[key])),
      ),
    ),
  ];
  const rowXml = allRows
    .map(
      (cells, rowIndex) =>
        `<row r="${rowIndex + 1}">${cells
          .map(
            (value, columnIndex) =>
              `<c r="${columnName(columnIndex + 1)}${rowIndex + 1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`,
          )
          .join("")}</row>`,
    )
    .join("");
  const columns = definition.columns
    .map(([, header], index) => {
      const width = Math.min(42, Math.max(header.length + 2, 16));
      return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
    })
    .join("");
  const autoFilter =
    rows.length > 0
      ? `<autoFilter ref="A1:${columnName(definition.columns.length)}${allRows.length}"/>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>
  <cols>${columns}</cols>
  <sheetData>${rowXml}</sheetData>
  ${autoFilter}
</worksheet>`;
}

export async function createExcelWorkbook(datasets) {
  const definitions = Object.entries(exportDatasets);
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${definitions.map(([,], index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${definitions.map(([, definition], index) => `<sheet name="${escapeXml(definition.label)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets>
</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${definitions.map(([,], index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}
</Relationships>`,
  };

  definitions.forEach(([key, definition], index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = worksheetXml(
      definition,
      datasets[key] ?? [],
    );
  });

  return Buffer.from(
    zipSync(
      Object.fromEntries(
        Object.entries(files).map(([path, content]) => [path, strToU8(content)]),
      ),
    ),
  );
}
