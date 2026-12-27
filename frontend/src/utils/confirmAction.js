let ask = null;

/** تسجّله ConfirmHost عند ظهورها، ويعيد دالة إلغاء التسجيل. */
export function registerConfirmHost(handler) {
  ask = handler;
  return () => {
    if (ask === handler) ask = null;
  };
}

/**
 * سؤال قبل إجراء لا يُتراجع عنه: `if (!(await confirmAction({...}))) return;`
 * بديل window.confirm الذي تظهر أزراره بلغة المتصفح. يعود إليه فقط إن لم تكن
 * نافذة التطبيق حاضرة، فلا يُنفَّذ إجراء بلا سؤال.
 */
export default function confirmAction({ title, message = '', confirmLabel, danger = true }) {
  if (ask) return ask({ title, message, confirmLabel, danger });
  return Promise.resolve(window.confirm([title, message].filter(Boolean).join('\n')));
}
