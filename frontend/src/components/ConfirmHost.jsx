import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ModalShell from './sales/ModalShell';
import { registerConfirmHost } from '../utils/confirmAction';

const BUTTON = 'h-10 px-5 rounded-xl text-sm font-semibold transition-colors cursor-pointer';

/** نافذة التأكيد الواحدة للوحة كلها؛ تُفتح بـ confirmAction. */
export default function ConfirmHost() {
  const [request, setRequest] = useState(null);
  const { pathname } = useLocation();

  const answer = (value) => {
    request.resolve(value);
    setRequest(null);
  };

  useEffect(() => registerConfirmHost((options) => new Promise((resolve) => {
    setRequest((prev) => {
      prev?.resolve(false);
      return { ...options, resolve };
    });
  })), []);

  // زر الرجوع والسؤال مفتوح = تراجع: لا يبقى سؤال عن صفحة غادرها المستخدم.
  useEffect(() => () => {
    setRequest((prev) => {
      prev?.resolve(false);
      return null;
    });
  }, [pathname]);

  if (!request) return null;
  const { title, message, confirmLabel, danger } = request;
  return (
    <ModalShell title={title} onClose={() => answer(false)} maxWidth="max-w-md" closeOnBackdrop>
      {message && <p className="text-sm text-surface-300 leading-relaxed whitespace-pre-line">{message}</p>}
      <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
        {/* التركيز على التراجع: Enter عارض أو قارئ باركود لا يحذف شيئاً. */}
        <button type="button" autoFocus onClick={() => answer(false)}
          className={`${BUTTON} bg-surface-800 hover:bg-surface-700 text-surface-200`}>
          تراجع
        </button>
        <button type="button" onClick={() => answer(true)}
          className={`${BUTTON} text-white ${danger ? 'bg-danger-600 hover:opacity-90' : 'gradient-primary'}`}>
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}
