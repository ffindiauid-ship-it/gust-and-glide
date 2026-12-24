import { CheckCircle2, Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'panel';
  nightMode?: boolean;
}

export function PWAInstallButton({
  variant = 'compact',
  nightMode = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleInstallClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isInstallable) {
      setBusy(true);
      try {
        await install();
      } finally {
        setBusy(false);
      }
      return;
    }
    setShowGuide(true);
  };

  if (variant === 'compact') {
    if (isInstalled || !isInstallable) {
      return null;
    }
    return (
      <button
        type="button"
        disabled={busy}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => void handleInstallClick(e)}
        aria-label="Install Gust & Glide app"
        title="Install App"
        className={`inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
          nightMode
            ? 'border-[#9CF2E8]/40 bg-[#1B2B4B]/85 text-[#9CF2E8] hover:bg-[#243963]'
            : 'border-[#2F7A78]/35 bg-[#E6F4F2]/95 text-[#1E5C5A] hover:bg-[#D5ECE9]'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[#2F7A78]/35 bg-[#F0F7F6] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2F7A78] text-white">
            {isInstalled ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <p className="text-xs font-extrabold text-[#183247]">
              {isInstalled ? 'Installed on This Device' : 'Install Gust & Glide App'}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#4A6579]">
              {isInstalled
                ? 'Running in standalone app mode with offline single-player support.'
                : 'Add to your home screen for full-screen launch, offline single-player, and faster loading.'}
            </p>
          </div>
        </div>
      </div>

      {!isInstalled && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {isInstallable ? (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => void handleInstallClick(e)}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#2F7A78] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#246361] disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Opening Prompt…' : 'Install App'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#2F7A78]/35 bg-white px-3.5 text-xs font-extrabold text-[#1E5C5A] hover:bg-[#E6F4F2] cursor-pointer"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>
                {isIOS
                  ? 'How to Install on iPhone / iPad'
                  : isAndroid
                    ? 'How to Install on Android'
                    : 'Install Instructions'}
              </span>
            </button>
          )}
        </div>
      )}

      {showGuide && !isInstalled && (
        <div className="mt-2.5 rounded-lg border border-[#D4E4E2] bg-white p-3 text-[11px] leading-relaxed text-[#183247]">
          <div className="flex items-start justify-between gap-2">
            <p className="font-extrabold">
              {isIOS ? 'iOS Safari' : isAndroid ? 'Android Chrome / Edge' : 'Supported Browser'}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close install instructions"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#4A6579] hover:bg-[#F5EFE2] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {isIOS ? (
            <ol className="mt-1 list-decimal space-y-0.5 pl-4 font-medium text-[#4A6579]">
              <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
              <li>Scroll and tap <strong>Add to Home Screen</strong>.</li>
              <li>Tap <strong>Add</strong> to launch Gust &amp; Glide like an app.</li>
            </ol>
          ) : (
            <ol className="mt-1 list-decimal space-y-0.5 pl-4 font-medium text-[#4A6579]">
              <li>Open the browser menu (<strong>⋮</strong> in the top right).</li>
              <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li>Confirm to add Gust &amp; Glide to your Android launcher.</li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
