import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function ModalFrame({
  title,
  subtitle,
  rightSlot,
  onClose,
  children,
  maxWidthClass = 'max-w-[560px]',
}: ModalFrameProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="safe-area-pad fixed inset-0 z-40 flex items-center justify-center bg-[#0D1A29]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`flex max-h-[88dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] text-[#183247] shadow-[0_20px_50px_rgba(10,22,36,0.42)]`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DCC9] bg-[#F4EEE1] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold leading-tight text-[#183247] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs font-medium text-[#4A6579] truncate">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {rightSlot}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DDD4C4] bg-white text-[#183247] transition-colors hover:bg-[#EFE7D9] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
