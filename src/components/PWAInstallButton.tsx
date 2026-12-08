import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {
    isStandalone,
    canInstallNatively,
    canShowIOSInstructions,
    promptInstall,
  } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  if (isStandalone || (!canInstallNatively && !canShowIOSInstructions)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (canInstallNatively) {
            void promptInstall();
          } else if (canShowIOSInstructions) {
            setShowIOSGuide(true);
          }
        }}
        className="inline-flex min-h-[44px] md:min-h-[32px] items-center gap-1.5 rounded-md border border-white/30 bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/25 whitespace-nowrap shrink-0"
        aria-label="Install Spot Valuation app"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install Spot Valuation on iOS"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
        >
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 text-slate-900 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Install Spot Valuation
              </h2>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="flex h-11 w-11 -mr-2 -mt-2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              To install Spot Valuation on your home screen:
            </p>
            <ol className="mt-3 space-y-2 text-xs text-slate-800">
              <li className="flex items-center gap-2">
                <span className="font-mono font-semibold text-[#1B365D]">1.</span>
                <span>
                  Tap the{' '}
                  <Share
                    className="inline h-3.5 w-3.5 text-[#1B365D]"
                    aria-hidden="true"
                  />{' '}
                  <strong>Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="font-mono font-semibold text-[#1B365D]">2.</span>
                <span>
                  Select <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 min-h-[44px] w-full rounded-md bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#152a4a]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
