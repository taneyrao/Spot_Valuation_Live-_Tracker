import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import type { SheetRow } from '../lib/api';
import {
  buildTrackerMatrix,
  columnIndexToLetter,
  createTrackerSpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  listDriveSpreadsheets,
  readSheetValues,
  updateSheetCell,
  WorkspaceAuthError,
  writeSheetRows,
  type DriveSpreadsheetFile,
  type SpreadsheetMetadata,
} from '../lib/googleSheets';

interface GoogleSheetsPageProps {
  workspaceToken: string | null;
  trackerRows: SheetRow[];
  isOffline?: boolean;
  onConnectGoogle: () => Promise<string>;
  onTokenExpired: () => void;
}

type PendingMutation =
  | {
      kind: 'cell';
      rowIndex1Based: number;
      colIndex0Based: number;
      cellRef: string;
      oldValue: string;
      newValue: string;
    }
  | {
      kind: 'export_tab';
      mode: 'overwrite' | 'append';
      rowCount: number;
    }
  | {
      kind: 'create_sheet';
      title: string;
      rowCount: number;
    };

export function GoogleSheetsPage({
  workspaceToken,
  trackerRows,
  isOffline = false,
  onConnectGoogle,
  onTokenExpired,
}: GoogleSheetsPageProps) {
  const [connecting, setConnecting] = useState<boolean>(false);
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [manualUrlOrId, setManualUrlOrId] = useState<string>('');

  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [metadata, setMetadata] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [values, setValues] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState<boolean>(false);

  const [newSheetTitle, setNewSheetTitle] = useState<string>(() => {
    const today = new Date().toISOString().slice(0, 10);
    return `Spot Valuation Tracker (${today})`;
  });

  const [editingCell, setEditingCell] = useState<{
    rowIndex1Based: number;
    colIndex0Based: number;
    cellRef: string;
    oldValue: string;
    draft: string;
  } | null>(null);

  const [pendingMutation, setPendingMutation] =
    useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof WorkspaceAuthError) {
        onTokenExpired();
        setError(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : fallback);
    },
    [onTokenExpired],
  );

  const loadFiles = useCallback(
    async (queryOverride?: string) => {
      if (!workspaceToken) return;
      setLoadingFiles(true);
      setError(null);
      try {
        const list = await listDriveSpreadsheets(
          workspaceToken,
          queryOverride ?? searchQuery,
        );
        setFiles(list);
      } catch (err) {
        handleApiError(err, 'Failed to list spreadsheets from Google Drive.');
      } finally {
        setLoadingFiles(false);
      }
    },
    [workspaceToken, searchQuery, handleApiError],
  );

  const loadTabData = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      if (!workspaceToken || !spreadsheetId || !tabTitle) return;
      setLoadingSheet(true);
      setError(null);
      try {
        const grid = await readSheetValues(
          workspaceToken,
          spreadsheetId,
          tabTitle,
        );
        setValues(grid);
      } catch (err) {
        handleApiError(err, `Failed to read tab "${tabTitle}".`);
      } finally {
        setLoadingSheet(false);
      }
    },
    [workspaceToken, handleApiError],
  );

  const openSpreadsheet = useCallback(
    async (spreadsheetId: string, preferredTab?: string) => {
      if (!workspaceToken || !spreadsheetId) return;
      setLoadingSheet(true);
      setError(null);
      setStatusMessage(null);
      setEditingCell(null);
      try {
        const meta = await getSpreadsheetMetadata(workspaceToken, spreadsheetId);
        setSelectedFileId(meta.spreadsheetId);
        setMetadata(meta);
        const firstTab =
          (preferredTab &&
            meta.sheets.find((s) => s.title === preferredTab)?.title) ||
          meta.sheets[0]?.title ||
          '';
        setSelectedTab(firstTab);
        if (firstTab) {
          const grid = await readSheetValues(
            workspaceToken,
            meta.spreadsheetId,
            firstTab,
          );
          setValues(grid);
        } else {
          setValues([]);
        }
      } catch (err) {
        handleApiError(err, 'Failed to open Google Spreadsheet.');
      } finally {
        setLoadingSheet(false);
      }
    },
    [workspaceToken, handleApiError],
  );

  useEffect(() => {
    if (workspaceToken) {
      void loadFiles('');
    }
  }, [workspaceToken, loadFiles]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      await onConnectGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user') {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect Google Sheets.',
        );
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleOpenManual = (e: FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(manualUrlOrId);
    if (!id) {
      setError(
        'Enter a valid Google Sheets URL or Spreadsheet ID.',
      );
      return;
    }
    void openSpreadsheet(id);
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutation || !workspaceToken) return;
    setMutating(true);
    setError(null);
    setStatusMessage(null);
    try {
      if (pendingMutation.kind === 'cell') {
        if (!metadata || !selectedTab) return;
        await updateSheetCell(
          workspaceToken,
          metadata.spreadsheetId,
          selectedTab,
          pendingMutation.rowIndex1Based,
          pendingMutation.colIndex0Based,
          pendingMutation.newValue,
        );
        setEditingCell(null);
        setStatusMessage(
          `Updated ${pendingMutation.cellRef} in "${selectedTab}".`,
        );
        await loadTabData(metadata.spreadsheetId, selectedTab);
      } else if (pendingMutation.kind === 'export_tab') {
        if (!metadata || !selectedTab) return;
        const matrix = buildTrackerMatrix(trackerRows, {
          includeHeader: pendingMutation.mode === 'overwrite',
        });
        await writeSheetRows(
          workspaceToken,
          metadata.spreadsheetId,
          selectedTab,
          matrix,
          pendingMutation.mode,
        );
        setStatusMessage(
          pendingMutation.mode === 'overwrite'
            ? `Replaced "${selectedTab}" with ${trackerRows.length} tracker rows.`
            : `Appended ${trackerRows.length} tracker rows to "${selectedTab}".`,
        );
        await loadTabData(metadata.spreadsheetId, selectedTab);
      } else if (pendingMutation.kind === 'create_sheet') {
        const matrix = buildTrackerMatrix(trackerRows, { includeHeader: true });
        const created = await createTrackerSpreadsheet(
          workspaceToken,
          pendingMutation.title,
          matrix,
        );
        setStatusMessage(
          `Created spreadsheet "${pendingMutation.title}" with ${trackerRows.length} rows.`,
        );
        await loadFiles('');
        await openSpreadsheet(created.spreadsheetId, created.firstSheetTitle);
      }
    } catch (err) {
      handleApiError(err, 'Failed to update Google Sheet.');
    } finally {
      setMutating(false);
      setPendingMutation(null);
    }
  };

  if (!workspaceToken) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="bg-[#1B365D] px-6 py-5 text-white">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Google Drive &amp; Google Sheets</span>
            </div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-white">
              Connect Google Sheets
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              Browse your Google Drive spreadsheets, read live tabs, edit cells,
              and export Spot Valuation Tracker rows with your permission.
            </p>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-sm leading-relaxed text-slate-700">
              Your Google access token is kept only in memory for this active
              session and is cleared automatically when you sign out or reload.
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="max-w-xs">
              <GoogleSignInButton
                label={connecting ? 'Connecting…' : 'Sign in with Google'}
                disabled={connecting || isOffline}
                onClick={() => void handleConnect()}
                variant="white"
              />
            </div>
          </div>
        </section>
      </main>
    );
  }

  const maxCols = Math.max(
    1,
    values.reduce((max, row) => Math.max(max, row.length), 0),
  );

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Google Sheets Workspace
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Browse spreadsheets in your Google Drive, inspect tabs, edit cells,
            or export Spot Valuation Tracker data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingFiles || isOffline}
            onClick={() => void loadFiles()}
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Drive List</span>
          </button>

          <button
            type="button"
            disabled={isOffline || trackerRows.length === 0}
            onClick={() =>
              setPendingMutation({
                kind: 'create_sheet',
                title:
                  newSheetTitle.trim() ||
                  `Spot Valuation Tracker (${new Date().toISOString().slice(0, 10)})`,
                rowCount: trackerRows.length,
              })
            }
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Sheet from Tracker ({trackerRows.length})</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Drive Spreadsheet Picker */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FolderOpen className="h-4 w-4 text-[#1B365D]" aria-hidden="true" />
              <span>Your Google Spreadsheets</span>
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadFiles(searchQuery);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Drive spreadsheets…"
                  className="min-h-[44px] md:min-h-0 w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingFiles}
                className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                Search
              </button>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-md border border-slate-200">
              {loadingFiles && files.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">
                  Loading spreadsheets from Google Drive…
                </p>
              ) : files.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">
                  No matching Google Spreadsheets found.
                </p>
              ) : (
                files.map((file) => {
                  const isSelected = file.id === selectedFileId;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => void openSpreadsheet(file.id)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-[#1B365D]/10 text-[#1B365D] font-semibold'
                          : 'bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{file.name}</span>
                      {file.modifiedTime && (
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          {new Date(file.modifiedTime).toLocaleDateString()}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleOpenManual}
              className="border-t border-slate-100 pt-3 space-y-2"
            >
              <label
                htmlFor="manual-sheet-id"
                className="block text-xs font-medium text-slate-700"
              >
                Or open by Google Sheet URL / ID
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="manual-sheet-id"
                  type="text"
                  value={manualUrlOrId}
                  onChange={(e) => setManualUrlOrId(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="min-h-[44px] md:min-h-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] md:min-h-0 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Open
                </button>
              </div>
            </form>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <label
                htmlFor="new-sheet-title"
                className="block text-xs font-medium text-slate-700"
              >
                New export spreadsheet title
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                className="min-h-[44px] md:min-h-0 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
              />
            </div>
          </div>
        </aside>

        {/* Spreadsheet Tabs + Grid */}
        <section className="lg:col-span-8">
          {!metadata ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <FileSpreadsheet
                className="mx-auto h-9 w-9 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Select a spreadsheet
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose a Google Spreadsheet on the left, paste a Sheet URL, or
                create a new sheet from your current Tracker rows.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-slate-900">
                    {metadata.title}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                    ID: {metadata.spreadsheetId}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {metadata.spreadsheetUrl && (
                    <a
                      href={metadata.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in Google Sheets</span>
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={loadingSheet || !selectedTab}
                    onClick={() =>
                      void loadTabData(metadata.spreadsheetId, selectedTab)
                    }
                    className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingSheet ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Reload Tab</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Sheet Tabs (never hardcoded Sheet1) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {metadata.sheets.map((tab) => (
                    <button
                      key={tab.sheetId}
                      type="button"
                      onClick={() => {
                        setSelectedTab(tab.title);
                        setEditingCell(null);
                        void loadTabData(metadata.spreadsheetId, tab.title);
                      }}
                      className={`min-h-[44px] md:min-h-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedTab === tab.title
                          ? 'bg-[#1B365D] text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {tab.title}
                    </button>
                  ))}
                </div>

                {selectedTab && trackerRows.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isOffline}
                      onClick={() =>
                        setPendingMutation({
                          kind: 'export_tab',
                          mode: 'append',
                          rowCount: trackerRows.length,
                        })
                      }
                      className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Append Tracker ({trackerRows.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={isOffline}
                      onClick={() =>
                        setPendingMutation({
                          kind: 'export_tab',
                          mode: 'overwrite',
                          rowCount: trackerRows.length,
                        })
                      }
                      className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replace Tab with Tracker</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Inline Cell Editor Bar */}
              {editingCell && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPendingMutation({
                      kind: 'cell',
                      rowIndex1Based: editingCell.rowIndex1Based,
                      colIndex0Based: editingCell.colIndex0Based,
                      cellRef: editingCell.cellRef,
                      oldValue: editingCell.oldValue,
                      newValue: editingCell.draft,
                    });
                  }}
                  className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5"
                >
                  <span className="font-mono text-xs font-semibold text-[#1B365D]">
                    {selectedTab}!{editingCell.cellRef}
                  </span>
                  <input
                    type="text"
                    value={editingCell.draft}
                    onChange={(e) =>
                      setEditingCell((prev) =>
                        prev ? { ...prev, draft: e.target.value } : null,
                      )
                    }
                    className="min-h-[44px] md:min-h-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isOffline}
                    className="min-h-[44px] md:min-h-0 rounded-md bg-[#1B365D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#152a4a] disabled:opacity-50"
                  >
                    Review &amp; Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {/* Values Table */}
              <div className="overflow-auto max-h-[540px]">
                {loadingSheet ? (
                  <p className="px-4 py-10 text-center text-sm text-slate-500">
                    Loading sheet rows…
                  </p>
                ) : values.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-slate-500">
                    This tab is empty. Click a cell or use Replace Tab with
                    Tracker above to populate it.
                  </p>
                ) : (
                  <table className="w-max min-w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600">
                        <th className="border-b border-r border-slate-200 px-2.5 py-1.5 text-center font-mono text-[11px]">
                          #
                        </th>
                        {Array.from({ length: maxCols }).map((_, cIdx) => (
                          <th
                            key={cIdx}
                            className="border-b border-r border-slate-200 px-3 py-1.5 text-left font-mono text-[11px]"
                          >
                            {columnIndexToLetter(cIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {values.map((row, rIdx) => {
                        const rowNumber = rIdx + 1;
                        return (
                          <tr
                            key={rowNumber}
                            className={
                              rIdx === 0
                                ? 'bg-slate-50 font-semibold text-slate-900'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="border-r border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center font-mono text-[11px] text-slate-500">
                              {rowNumber}
                            </td>
                            {Array.from({ length: maxCols }).map((_, cIdx) => {
                              const cellVal = row[cIdx] ?? '';
                              const cellRef = `${columnIndexToLetter(cIdx)}${rowNumber}`;
                              const isSelectedCell =
                                editingCell?.rowIndex1Based === rowNumber &&
                                editingCell?.colIndex0Based === cIdx;
                              return (
                                <td
                                  key={cIdx}
                                  className={`max-w-[240px] border-r border-slate-200 px-2.5 py-1.5 ${
                                    isSelectedCell ? 'bg-[#1B365D]/10' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingCell({
                                        rowIndex1Based: rowNumber,
                                        colIndex0Based: cIdx,
                                        cellRef,
                                        oldValue: cellVal,
                                        draft: cellVal,
                                      })
                                    }
                                    title={`Click to edit ${cellRef}`}
                                    className="w-full truncate text-left text-xs text-slate-800 hover:text-[#1B365D]"
                                  >
                                    {cellVal || (
                                      <span className="text-slate-300">—</span>
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Mandatory Confirmation Dialog for Mutating Google Sheets / Drive Operations */}
      {pendingMutation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheets-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
        >
          <div className="w-full max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2 text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3
                  id="sheets-confirm-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  {pendingMutation.kind === 'cell'
                    ? 'Confirm Google Sheet Cell Update'
                    : pendingMutation.kind === 'export_tab'
                      ? pendingMutation.mode === 'overwrite'
                        ? 'Confirm Overwrite Google Sheet Tab'
                        : 'Confirm Append to Google Sheet'
                      : 'Confirm Create New Google Spreadsheet'}
                </h3>
              </div>
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingMutation(null)}
                aria-label="Close confirmation"
                className="flex h-9 w-9 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 text-sm leading-relaxed text-slate-700 space-y-3">
              {pendingMutation.kind === 'cell' && metadata && (
                <>
                  <p>
                    Update cell{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedTab}!{pendingMutation.cellRef}
                    </span>{' '}
                    in{' '}
                    <span className="font-semibold text-slate-900">
                      {metadata.title}
                    </span>
                    ?
                  </p>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs space-y-1">
                    <p className="text-slate-500">
                      Previous: {pendingMutation.oldValue || '(empty)'}
                    </p>
                    <p className="font-semibold text-slate-900">
                      New: {pendingMutation.newValue || '(empty)'}
                    </p>
                  </div>
                </>
              )}

              {pendingMutation.kind === 'export_tab' && metadata && (
                <p>
                  {pendingMutation.mode === 'overwrite' ? (
                    <>
                      This will{' '}
                      <span className="font-semibold text-red-700">
                        clear and replace all existing contents
                      </span>{' '}
                      of tab{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedTab}
                      </span>{' '}
                      in{' '}
                      <span className="font-semibold text-slate-900">
                        {metadata.title}
                      </span>{' '}
                      with{' '}
                      <span className="font-mono font-semibold">
                        {pendingMutation.rowCount}
                      </span>{' '}
                      tracker rows (plus header).
                    </>
                  ) : (
                    <>
                      Append{' '}
                      <span className="font-mono font-semibold">
                        {pendingMutation.rowCount}
                      </span>{' '}
                      tracker rows to tab{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedTab}
                      </span>{' '}
                      in{' '}
                      <span className="font-semibold text-slate-900">
                        {metadata.title}
                      </span>
                      ?
                    </>
                  )}
                </p>
              )}

              {pendingMutation.kind === 'create_sheet' && (
                <p>
                  Create a new Google Spreadsheet named{' '}
                  <span className="font-semibold text-slate-900">
                    {pendingMutation.title}
                  </span>{' '}
                  in your Google Drive containing{' '}
                  <span className="font-mono font-semibold">
                    {pendingMutation.rowCount}
                  </span>{' '}
                  tracker rows (plus header)?
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingMutation(null)}
                className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void handleConfirmMutation()}
                className="min-h-[44px] md:min-h-0 rounded-md bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#152a4a] disabled:opacity-50"
              >
                {mutating ? 'Updating…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
