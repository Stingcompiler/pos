import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import DiscardPrompt from '../DiscardPrompt';
import useDiscardGuard from '../../hooks/useDiscardGuard';

/**
 * إطار نافذة حوار موحّد: عنوان مربوط بـ aria-labelledby، زر إغلاق بوصف،
 * وإغلاق بزر Escape (إلا أثناء الإرسال حتى لا تضيع نتيجة العملية).
 * closeOnBackdrop: إغلاق بالنقر خارج النافذة، للنماذج القصيرة فقط.
 * إن كُتب شيء في النافذة يسأل قبل تجاهله؛ guard={false} بعد إتمام العمل.
 * light: للمتجر العام.
 */
export default function ModalShell({ title, icon: Icon, onClose, busy = false, maxWidth = 'max-w-lg', closeOnBackdrop = false, guard = true, light = false, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const initialFocusRef = useRef(null);
  const { asking, onEdit, requestClose, keepEditing, onEscape } = useDiscardGuard({ onClose, busy, enabled: guard });
  // يُلتقط أثناء أول تصيير: autoFocus ينقل التركيز قبل أن تعمل التأثيرات.
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    // نقل التركيز إلى النافذة حتى يبدأ مستخدم لوحة المفاتيح منها، وإعادته لمشغّلها عند الإغلاق.
    const dialog = dialogRef.current;
    // حقل بـ autoFocus داخل النافذة أخذ التركيز بالفعل: لا نسحبه منه. يُحفظ لأن
    // StrictMode يعيد تشغيل التأثير بعد أن أعاد التنظيف التركيز إلى المشغّل.
    initialFocusRef.current ??= dialog?.contains(document.activeElement) ? document.activeElement : dialog;
    initialFocusRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
    };
  }, [opener]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || busy) return;
      // نافذة فوق أخرى (إضافة عميل أثناء بيع طلب): Escape للعليا فقط.
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (dialogs[dialogs.length - 1] === dialogRef.current) onEscape();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEscape, busy]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/80 backdrop-blur-sm animate-fade-in"
      // mousedown لا click: تحديد نص ينتهي خارج النافذة لا يغلقها.
      onMouseDown={(event) => {
        if (closeOnBackdrop && !busy && event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onChange={onEdit}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto ${light ? 'scheme-light bg-white text-slate-800 border-gray-200' : 'bg-surface-900 border-white/10'} border rounded-2xl p-6 shadow-xl space-y-4 outline-none`}
      >
        {asking && <DiscardPrompt onKeep={keepEditing} onDiscard={onClose} busy={busy} />}
        <div className={`flex items-center justify-between gap-3 border-b pb-3 ${light ? 'border-gray-200' : 'border-white/5'}`}>
          <h3 id={titleId} className={`text-lg font-bold flex items-center gap-2 ${light ? 'text-dal-dark' : 'text-white'}`}>
            {Icon && <Icon className="w-5 h-5 text-primary-400" aria-hidden="true" />}
            {title}
          </h3>
          <button
            type="button"
            onClick={requestClose}
            disabled={busy}
            aria-label="إغلاق"
            className={`w-11 h-11 -my-2 -me-3 shrink-0 flex items-center justify-center rounded-lg disabled:opacity-40 transition cursor-pointer ${
              light ? 'text-slate-600 hover:bg-gray-100' : 'text-surface-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
