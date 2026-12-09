import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  tone = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D1A]/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_24px_60px_rgba(0,0,0,0.55)] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                tone === 'danger'
                  ? 'bg-[#FF647C]/15 text-[#FF8599] border-[#FF647C]/35'
                  : 'bg-[#477BFF]/15 text-[#7AA3FF] border-[#477BFF]/35'
              }`}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2
              id="confirm-modal-title"
              className="text-lg font-semibold text-[#F5F7FF]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] disabled:opacity-50 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[#A7B1CC] leading-relaxed">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#A7B1CC] bg-[#222D4A] border border-[#303B5C] rounded-xl hover:text-[#F5F7FF] hover:border-[#477BFF]/50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold text-white rounded-xl transition-all disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap ${
              tone === 'danger'
                ? 'bg-[#FF647C] hover:bg-[#E84D67] shadow-[0_6px_18px_rgba(255,100,124,0.28)]'
                : 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 shadow-[0_6px_18px_rgba(71,123,255,0.3)]'
            }`}
          >
            {isBusy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
