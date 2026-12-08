import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import type { SheetRow } from '../lib/api';
import {
  buildPendingReportCsv,
  formatCellText,
  getRowStatus,
  ROW_STATUS_META,
  SHEET_COLUMNS,
  type SheetColumnDef,
} from '../lib/sheet';

interface PendingReportPageProps {
  rows: SheetRow[];
}

function ReportTable({
  title,
  subtitle,
  rows,
  columns,
}: {
  title: string;
  subtitle: string;
  rows: SheetRow[];
  columns: SheetColumnDef[];
}) {
  return (
    <section className="rounded-lg border border-slate-300 bg-white overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-slate-700">
          {rows.length} {rows.length === 1 ? 'course' : 'courses'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-max min-w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[#1B365D] text-white">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  style={{ minWidth: col.widthPx }}
                  className={`border-b border-r border-[#2b4a78] px-2.5 py-2 font-semibold ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No courses in this section.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const meta = ROW_STATUS_META[getRowStatus(row)];
                return (
                  <tr key={row.id} className={meta.rowBg}>
                    {columns.map((col) => {
                      const val = formatCellText(col, col.getValue(row));
                      return (
                        <td
                          key={`${row.id}-${col.key}`}
                          className={`border-b border-r border-slate-200 px-2.5 py-1.5 ${
                            col.isFormula ? 'bg-slate-200/45 text-slate-600' : 'text-slate-900'
                          } ${
                            col.align === 'right'
                              ? 'text-right font-mono tabular-nums'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          {val || '—'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PendingReportPage({ rows }: PendingReportPageProps) {
  const reportColumns = useMemo(
    () => SHEET_COLUMNS.filter((col) => !col.hideInPendingReport),
    [],
  );

  const notReportedRows = useMemo(
    () => rows.filter((row) => row.reported === false),
    [rows],
  );

  const notStartedOrInProgressRows = useMemo(
    () =>
      rows.filter((row) => {
        if (row.reported === false) return false;
        const status = getRowStatus(row);
        return status === 'not_started' || status === 'in_progress';
      }),
    [rows],
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const csv = buildPendingReportCsv(
      notReportedRows,
      notStartedOrInProgressRows,
      reportColumns,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `valuation-pending-report-${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Valuation Pending Report
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Courses awaiting evaluator reporting or valuation completion.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#152a4a] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-8">
        <ReportTable
          title="1. Not Reported"
          subtitle="Courses where Reported for valuation is FALSE"
          rows={notReportedRows}
          columns={reportColumns}
        />

        <ReportTable
          title="2. Not Started / In Progress"
          subtitle="Pending valuation allotments excluding Section 1"
          rows={notStartedOrInProgressRows}
          columns={reportColumns}
        />
      </div>
    </main>
  );
}
