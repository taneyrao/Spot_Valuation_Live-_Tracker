import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  visible: boolean;
}

export function OfflineBanner({ visible }: OfflineBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 print:hidden"
    >
      <div className="mx-auto flex max-w-[1600px] items-center justify-center gap-2 text-center font-medium">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          Offline, showing saved data — editing is disabled until you reconnect.
        </span>
      </div>
    </div>
  );
}
