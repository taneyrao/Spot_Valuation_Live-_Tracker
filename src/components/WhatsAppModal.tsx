import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, MessageSquare, X } from 'lucide-react';
import type { SheetRow } from '../lib/api';
import {
  buildWaMeUrl,
  buildWhatsAppMessage,
  formatWhatsAppPhone,
} from '../lib/actions';

interface WhatsAppModalProps {
  row: SheetRow | null;
  isOffline?: boolean;
  onClose: () => void;
  onMarkSent: (
    rowId: string,
  ) => Promise<{ ok: boolean; waStatus?: string; error?: string }>;
}

export function WhatsAppModal({
  row,
  isOffline = false,
  onClose,
  onMarkSent,
}: WhatsAppModalProps) {
  const [message, setMessage] = useState<string>('');
  const [opened, setOpened] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!row) return;
    setMessage(buildWhatsAppMessage(row));
    setOpened(false);
    setSubmitting(false);
    setError(null);
    setSavedStatus(null);
  }, [row]);

  if (!row) return null;

  const normalizedPhone = formatWhatsAppPhone(row.phone);
  const waUrl = normalizedPhone
    ? buildWaMeUrl(normalizedPhone, message)
    : null;

  const handleConfirmSent = async () => {
    if (isOffline) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await onMarkSent(row.id);
      if (res.ok) {
        setSavedStatus(res.waStatus ?? 'Sent');
      } else {
        setError(res.error ?? 'Failed to update WhatsApp Status.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send WhatsApp message"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#1B365D] px-5 py-3.5 text-white rounded-t-lg">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="truncate text-sm font-semibold">
              WhatsApp · {row.code} ({row.evaluator || 'Evaluator'})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp modal"
            className="flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded text-slate-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <span className="block text-slate-500">Phone</span>
              <span className="font-mono font-medium text-slate-900">
                {normalizedPhone ? `+${normalizedPhone}` : 'Missing / Invalid'}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Current WA Status</span>
              <span className="font-mono text-slate-800">
                {savedStatus ?? (row.waStatus || '—')}
              </span>
            </div>
          </div>

          {!normalizedPhone && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              No valid 10-digit or international phone number is set on this
              row. Update the Phone column first.
            </div>
          )}

          <div>
            <label
              htmlFor="wa-message-preview"
              className="block text-xs font-medium text-slate-700"
            >
              Message
            </label>
            <textarea
              id="wa-message-preview"
              rows={7}
              value={message}
              disabled={isOffline}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
            >
              {error}
            </div>
          )}

          {savedStatus && (
            <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                WhatsApp Status updated to <span className="font-mono">{savedStatus}</span>
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {waUrl && !isOffline ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpened(true)}
                  className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  <span>Open WhatsApp</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="inline-flex min-h-[44px] md:min-h-0 items-center rounded-md bg-slate-200 px-4 py-2 text-xs font-medium text-slate-500">
                  Open WhatsApp
                </span>
              )}

              {opened && !savedStatus && (
                <button
                  type="button"
                  disabled={submitting || isOffline}
                  onClick={() => void handleConfirmSent()}
                  className="inline-flex min-h-[44px] md:min-h-0 items-center rounded-md bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap"
                >
                  {submitting ? 'Saving…' : 'I sent it'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
