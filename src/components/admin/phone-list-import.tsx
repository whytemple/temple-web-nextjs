"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Printer, TriangleAlert } from "lucide-react";
import { parseCsv, toCsv } from "@/lib/csv";
import { saveTextFile } from "@/lib/download";
import { cn } from "@/lib/format";
import {
  checkPhoneList,
  duplicateMessage,
  hasHeaderRow,
  maskCell,
  PHONE_CELL_MESSAGES,
  phoneColumns,
  pickPhoneColumn,
  splitPasted,
  type Cell,
  type PhoneCellReason,
  type PhoneRowResult,
} from "@/lib/phone-list";
import { checkPhoneListAction, importPhoneListAction } from "@/modules/commerce/actions";
import { MAX_CODES_PER_BATCH, type PhoneImportRow } from "@/modules/commerce/types";
import { darkButton, failed, field, lightButton, Note } from "./offer-actions";
import { card } from "./offer-bits";

// "Add students from a list" on an institution offer's page (D107, docs/specs/institution-phone-lists.md). The file is
// read HERE, in the admin's browser: only the numbers found valid (as +91…, each once) are sent, never the file or its
// other columns (names, classes). The server checks every number again and sends back codes by position, never numbers.
// The number → code list is built here from the file and can be downloaded only now: we never store the numbers.

const MAX_FILE_BYTES = 2 * 1024 * 1024;
/** More rows than this is not a class list; refused before checking, so a huge sheet can't freeze the tab. */
const MAX_ROWS = 10_000;
const SHOWN_PROBLEMS = 50;

type Sheet = { name: string; rows: Cell[][] };
type Source = { kind: "file"; fileName: string; sheets: Sheet[] } | { kind: "paste"; sheets: Sheet[] };

/** One row of the chosen column: its number in the sheet (1 = the first row), the raw cell, and the local check. */
type Line = { row: number; raw: Cell; result: PhoneRowResult };
type Analysis = { lines: Line[]; valid: { row: number; e164: string }[] };

function analyse(source: Source, sheetIndex: number, column: number | null): Analysis {
  const rows = source.sheets[sheetIndex]?.rows ?? [];
  if (column == null) return { lines: [], valid: [] };
  const header = source.kind === "file" && hasHeaderRow(rows);
  const data = header ? rows.slice(1) : rows;
  const first = header ? 2 : 1;
  const cells = data.map((row) => row[column] ?? null);
  const lines = checkPhoneList(cells).map((result, i) => ({ row: first + i, raw: cells[i] ?? null, result }));
  const valid = lines.flatMap((l) => (l.result.status === "valid" ? [{ row: l.row, e164: l.result.e164 }] : []));
  return { lines, valid };
}

/** Why a file could not be read, in the admin's words. The library's errors carry a `code`. */
function readError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  if (code === "XLS_FILE_NOT_SUPPORTED") {
    return "This is an old .xls file, or it has a password. Save it as .xlsx or .csv (no password) and try again.";
  }
  if (code === "NO_DATA") return "This file is empty.";
  return "This file can't be read. Save it as .xlsx or .csv (no password) and try again.";
}

const reasonText = (reason: PhoneCellReason) => PHONE_CELL_MESSAGES[reason];
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
/** "98765 43210": Excel keeps it as text (a bare number or a leading + would be changed). */
const national = (e164: string) => `${e164.slice(3, 8)} ${e164.slice(8)}`;

type Problem = { row: number; raw: Cell; kind: "invalid" | "duplicate" | "already"; text: string };
type Done = { batch: number | null; created: { row: number; e164: string; code: string }[]; skipped: number };

export function PhoneListImport({ offerId, codePrefix }: { offerId: string; codePrefix: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [source, setSource] = useState<Source | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [column, setColumn] = useState<number | null>(null);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState<"reading" | "checking" | "creating" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [server, setServer] = useState<PhoneImportRow[] | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const analysis = useMemo(
    () => (source ? analyse(source, sheetIndex, column) : { lines: [], valid: [] }),
    [source, sheetIndex, column],
  );
  const columns = useMemo(
    () => (source ? phoneColumns(source.sheets[sheetIndex]?.rows ?? []) : []),
    [source, sheetIndex],
  );

  function reset() {
    request.current++;
    setSource(null);
    setSheetIndex(0);
    setColumn(null);
    setPaste("");
    setServer(null);
    setDone(null);
    setError(null);
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  /** The dry run for a selection: which numbers are new and which already have a code in this offer. Makes nothing. */
  async function check(next: Analysis) {
    const id = ++request.current;
    setServer(null);
    setError(null);
    if (next.valid.length === 0 || next.valid.length > MAX_CODES_PER_BATCH) return;
    setBusy("checking");
    try {
      const result = await checkPhoneListAction({ offerId, numbers: next.valid.map((v) => v.e164) });
      if (id !== request.current) return;
      if (result.ok) setServer(result.rows);
      else setError(failed(result));
    } catch {
      if (id === request.current) setError("Could not check the list. Try again.");
    } finally {
      if (id === request.current) setBusy(null);
    }
  }

  function choose(next: Source) {
    const rows = next.sheets[0]?.rows ?? [];
    const picked = pickPhoneColumn(rows);
    setSource(next);
    setSheetIndex(0);
    setColumn(picked);
    setDone(null);
    void check(analyse(next, 0, picked));
  }

  async function readFile(file: File) {
    setError(null);
    const name = file.name.toLowerCase();
    const kind = name.endsWith(".xlsx") ? "xlsx" : name.endsWith(".csv") ? "csv" : null;
    if (!kind) return setError("Upload an .xlsx or .csv file.");
    if (file.size === 0) return setError("This file is empty.");
    if (file.size > MAX_FILE_BYTES) {
      return setError("This file is over 2 MB. Keep only the mobile number column, or split the list.");
    }
    setBusy("reading");
    try {
      let sheets: Sheet[];
      if (kind === "csv") {
        sheets = [{ name: file.name, rows: parseCsv(await file.text()) }];
      } else {
        // Loaded on this page only, when an .xlsx is chosen.
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        sheets = (await readXlsxFile(file)).map((s) => ({ name: s.sheet, rows: s.data as Cell[][] }));
      }
      setBusy(null);
      if (sheets.some((s) => s.rows.length > MAX_ROWS)) {
        return setError(
          `This file has more than ${MAX_ROWS.toLocaleString("en-IN")} rows. Split the list into files of up to 2,000 numbers.`,
        );
      }
      if (sheets.every((s) => s.rows.length === 0)) return setError("This file is empty.");
      choose({ kind: "file", fileName: file.name, sheets });
    } catch (err) {
      setBusy(null);
      setError(readError(err));
    }
  }

  function checkPaste() {
    const entries = splitPasted(paste);
    if (entries.length === 0) return setError("Paste at least one mobile number.");
    if (entries.length > MAX_ROWS) return setError("That's too many numbers. Paste up to 2,000 at a time.");
    choose({ kind: "paste", sheets: [{ name: "Pasted", rows: entries.map((e) => [e]) }] });
  }

  async function create() {
    const { valid } = analysis;
    setBusy("creating");
    setError(null);
    try {
      const result = await importPhoneListAction({ offerId, numbers: valid.map((v) => v.e164) });
      if (!result.ok) return setError(failed(result));
      const created = result.rows.flatMap((r) =>
        r.status === "created" && valid[r.index] ? [{ ...valid[r.index]!, code: r.code }] : [],
      );
      setDone({ batch: result.batch, created, skipped: valid.length - created.length });
      router.refresh();
    } catch {
      setError("Could not create the codes. Try again.");
    } finally {
      setBusy(null);
    }
  }

  // ---- The check: totals and problem rows, from the local check plus the server's dry run --------------------------

  const { lines, valid } = analysis;
  const filled = lines.filter((l) => l.result.status !== "empty").length;
  const problems: Problem[] = [];
  for (const l of lines) {
    const { row, raw, result } = l;
    if (result.status === "invalid") problems.push({ row, raw, kind: "invalid", text: reasonText(result.reason) });
    if (result.status === "duplicate") {
      problems.push({ row, raw, kind: "duplicate", text: duplicateMessage(lines[result.of]!.row) });
    }
  }
  let fresh = 0;
  for (const r of server ?? []) {
    const line = valid[r.index];
    if (!line) continue;
    const at = { row: line.row, raw: line.e164 };
    if (r.status === "new") fresh++;
    else if (r.status === "already_in_offer") {
      problems.push({ ...at, kind: "already", text: "Already has a code in this offer." });
    } else if (r.status === "invalid") problems.push({ ...at, kind: "invalid", text: reasonText(r.reason) });
    else if (r.status === "duplicate")
      problems.push({ ...at, kind: "duplicate", text: "Same number as an earlier row." });
  }
  problems.sort((a, b) => a.row - b.row);
  const count = (kind: Problem["kind"]) => problems.filter((p) => p.kind === kind).length;
  const already = count("already");
  const invalid = count("invalid");
  const duplicates = count("duplicate");
  const tooMany = valid.length > MAX_CODES_PER_BATCH;
  const rowWord = source?.kind === "paste" ? "Line" : "Row";

  const totals = [
    plural(filled, "row", "rows"),
    server ? `${fresh.toLocaleString("en-IN")} new` : null,
    already ? `${plural(already, "already has a code", "already have a code")}` : null,
    invalid ? `${invalid.toLocaleString("en-IN")} invalid` : null,
    duplicates ? plural(duplicates, "duplicate", "duplicates") : null,
  ].filter(Boolean);

  function downloadProblems() {
    const csv = toCsv(
      [rowWord, "Value", "Problem"],
      problems.map((p) => [String(p.row), String(p.raw ?? ""), p.text]),
    );
    saveTextFile(`${codePrefix.toLowerCase()}-problem-rows.csv`, csv);
  }

  function downloadCodes() {
    if (!done?.batch) return;
    const csv = toCsv(
      [rowWord, "Mobile", "Code"],
      done.created.map((c) => [String(c.row), national(c.e164), c.code]),
    );
    saveTextFile(`${codePrefix.toLowerCase()}-batch-${done.batch}-numbers.csv`, csv);
  }

  // ---- Screens -------------------------------------------------------------------------------------------------------

  return (
    <section
      aria-labelledby="phone-list"
      data-testid="phone-list"
      className={cn(card, "flex min-w-0 flex-col gap-4 p-5 sm:p-6")}
    >
      <div>
        <h2 id="phone-list" className="text-lg font-bold text-ink">
          Add students from a list
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Each mobile number gets its own code, which works only when the student logs in with that number. The file
          stays on this computer: only the numbers are sent.
        </p>
      </div>

      {done ? (
        <div data-testid="phone-list-done" className="flex flex-col gap-3">
          {done.batch ? (
            <p role="status" className="font-semibold text-ink">
              Batch {done.batch}: {plural(done.created.length, "code", "codes")}, each locked to its number.
              {done.skipped > 0 &&
                ` ${plural(done.skipped, "number already had a code", "numbers already had a code")}.`}
            </p>
          ) : (
            <p role="status" className="font-semibold text-ink">
              No new codes: every number already has a code in this offer.
            </p>
          )}
          {done.batch && (
            <>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={downloadCodes} data-testid="phone-list-download" className={darkButton}>
                  <Download className="size-4" aria-hidden /> Download number and code list
                </button>
                <Link
                  href={`/admin/coupons/offers/${offerId}/slips?batch=${done.batch}`}
                  target="_blank"
                  data-testid="phone-list-slips"
                  className={lightButton}
                >
                  <Printer className="size-4" aria-hidden /> Slips for batch {done.batch}
                </Link>
              </div>
              <p className="flex gap-2 rounded-2xl bg-sun-100 px-4 py-3 text-sm text-sun-700">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  This file has students&apos; numbers. Share it only with the institution. It can be downloaded only
                  now: we don&apos;t keep the numbers, so it can&apos;t be made again later.
                </span>
              </p>
            </>
          )}
          <button type="button" onClick={reset} className={cn(lightButton, "self-start")}>
            Add another list
          </button>
        </div>
      ) : !source ? (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">Upload a file</span>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv"
              data-testid="phone-list-file"
              disabled={busy != null}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void readFile(file);
              }}
              className="block w-full min-w-0 text-sm text-slate-700 file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-brand-700 file:px-5 file:text-sm file:font-semibold file:text-white"
            />
            <span className="text-[13px] text-slate-600">
              .xlsx or .csv, up to 2 MB and 2,000 numbers. For .xls or Google Sheets, save as .xlsx first.
            </span>
          </label>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              checkPaste();
            }}
          >
            <label htmlFor="phone-list-paste" className="text-xs font-bold tracking-wider text-slate-600 uppercase">
              Or paste numbers
            </label>
            <textarea
              id="phone-list-paste"
              data-testid="phone-list-paste"
              rows={3}
              maxLength={60_000}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="One per line, or separated by commas"
              className={cn(field, "py-2.5")}
            />
            <button type="submit" disabled={busy != null || !paste.trim()} className={cn(lightButton, "self-start")}>
              Check these numbers
            </button>
          </form>
          {busy === "reading" && (
            <p role="status" className="text-sm text-slate-600">
              Reading the file…
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold break-all text-ink">
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
            {source.kind === "file" ? source.fileName : "Pasted numbers"}
          </p>
          {source.kind === "file" && source.sheets.length > 1 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">Sheet</span>
              <select
                data-testid="phone-list-sheet"
                value={sheetIndex}
                onChange={(e) => {
                  const index = Number(e.target.value);
                  const picked = pickPhoneColumn(source.sheets[index]?.rows ?? []);
                  setSheetIndex(index);
                  setColumn(picked);
                  void check(analyse(source, index, picked));
                }}
                className={field}
              >
                {source.sheets.map((s, i) => (
                  <option key={i} value={i}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {source.kind === "file" && columns.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">Column with the numbers</span>
              <select
                data-testid="phone-list-column"
                value={column ?? ""}
                onChange={(e) => {
                  const index = e.target.value === "" ? null : Number(e.target.value);
                  setColumn(index);
                  void check(analyse(source, sheetIndex, index));
                }}
                className={field}
              >
                {column == null && <option value="">Choose a column</option>}
                {columns.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.label} · {plural(c.valid, "number", "numbers")} · {c.samples.join(", ")}
                  </option>
                ))}
              </select>
            </label>
          )}

          {valid.length === 0 ? (
            <p role="alert" className="text-sm font-medium text-danger">
              No mobile numbers found{source.kind === "file" ? " in this column. Pick another column." : "."}
            </p>
          ) : tooMany ? (
            <p role="alert" className="text-sm font-medium text-danger">
              This list has {valid.length.toLocaleString("en-IN")} numbers. Split the list into files of up to 2,000
              numbers.
            </p>
          ) : (
            <p data-testid="phone-list-totals" aria-live="polite" className="text-[15px] font-semibold text-ink">
              {totals.join(" · ")}
              {busy === "checking" && <span className="font-normal text-slate-600"> · checking…</span>}
            </p>
          )}

          {problems.length > 0 && (
            <div className="flex flex-col gap-2">
              <ul
                data-testid="phone-list-problems"
                className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200"
              >
                {problems.slice(0, SHOWN_PROBLEMS).map((p, i) => (
                  <li key={`${p.row}-${i}`} className="flex flex-col gap-0.5 px-4 py-2.5 text-sm sm:flex-row sm:gap-3">
                    <span className="shrink-0 font-semibold text-ink">
                      {rowWord} {p.row} · <span className="font-mono">{maskCell(p.raw)}</span>
                    </span>
                    <span className="min-w-0 text-slate-700">{p.text}</span>
                  </li>
                ))}
              </ul>
              {problems.length > SHOWN_PROBLEMS && (
                <p className="text-sm text-slate-600">
                  And {(problems.length - SHOWN_PROBLEMS).toLocaleString("en-IN")} more in the download.
                </p>
              )}
              <button
                type="button"
                onClick={downloadProblems}
                data-testid="phone-list-problems-download"
                className={cn(lightButton, "self-start")}
              >
                <Download className="size-4" aria-hidden /> Download problem rows
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void create()}
              disabled={busy != null || !server || fresh === 0 || tooMany}
              data-testid="phone-list-create"
              className={darkButton}
            >
              {busy === "creating" ? "Creating…" : `Create ${plural(fresh, "code", "codes")}`}
            </button>
            <button type="button" onClick={reset} disabled={busy === "creating"} className={lightButton}>
              Start again
            </button>
          </div>
        </div>
      )}
      <Note text={error} error />
    </section>
  );
}
