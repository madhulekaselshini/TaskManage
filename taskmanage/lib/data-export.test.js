import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { createCsv, createExcelWorkbook } from "./data-export.js";

test("CSV output includes dataset headers and escapes formula-like values", () => {
  const csv = createCsv("tasks", [
    { id: "task-1", title: "=HYPERLINK(\"https://example.test\")" },
  ]);

  assert.ok(csv.startsWith("\uFEFF\"ID\",\"Title\""));
  assert.ok(csv.includes(`"'=HYPERLINK(""https://example.test"")"`));
  assert.ok(csv.endsWith("\r\n"));
});

test("Excel export contains separate sheets and stores formula-like text safely", async () => {
  const buffer = await createExcelWorkbook({
    tasks: [{ id: "task-1", title: "=1+1" }],
    completionLogs: [],
    projects: [],
    goals: [],
    focusSessions: [],
  });
  const files = unzipSync(buffer);
  const workbookXml = strFromU8(files["xl/workbook.xml"]);
  const tasksXml = strFromU8(files["xl/worksheets/sheet1.xml"]);

  assert.match(workbookXml, /name="Tasks"/);
  assert.match(workbookXml, /name="Completion Logs"/);
  assert.match(workbookXml, /name="Projects"/);
  assert.match(workbookXml, /name="Goals"/);
  assert.match(workbookXml, /name="Focus Sessions"/);
  assert.match(tasksXml, /<t xml:space="preserve">ID<\/t>/);
  assert.match(tasksXml, /&apos;=1\+1/);
  assert.match(tasksXml, /<autoFilter ref="A1:V2"\/>/);
});
