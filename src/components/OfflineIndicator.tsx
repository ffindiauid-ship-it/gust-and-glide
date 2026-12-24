import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[max(10px,env(safe-area-inset-top))] z-[60] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#FFE484]/50 bg-[#183247]/92 px-3 py-1.5 text-[11px] font-bold text-[#FAF6EE] shadow-lg backdrop-blur-xs"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#FFE484]" aria-hidden="true" />
      <span className="truncate">Offline · Playing from local save</span>
    </div>
  );
}
