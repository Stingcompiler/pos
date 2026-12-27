/** سؤال داخل النافذة قبل إغلاقها على بيانات لم تُحفظ (انظر useDiscardGuard). */
export default function DiscardPrompt({ onKeep, onDiscard, busy = false }) {
  return (
    <div
      role="alertdialog"
      aria-label="بيانات لم تُحفظ"
      className="sticky -top-6 z-20 mb-4 p-3 rounded-xl bg-surface-800 border border-warning-500/40 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm font-semibold text-warning-400">لم تحفظ ما كتبته. هل تتجاهله؟</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDiscard}
          disabled={busy}
          className="h-10 px-3 rounded-xl text-sm text-danger-400 hover:bg-danger-500/10 disabled:opacity-50 transition-colors cursor-pointer"
        >
          تجاهل وإغلاق
        </button>
        <button
          type="button"
          autoFocus
          onClick={onKeep}
          className="h-10 px-4 rounded-xl gradient-primary text-white text-sm font-semibold cursor-pointer"
        >
          متابعة الكتابة
        </button>
      </div>
    </div>
  );
}
