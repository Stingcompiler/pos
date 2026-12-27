import { useCallback, useRef, useState } from 'react';

/**
 * حماية ما كُتب في نافذة من الإغلاق العارض (Escape، زر ×، النقر خارجها).
 *
 * يكفي ربط `onEdit` بـ onChange على إطار النافذة: أي تغيير في حقل داخلها يصعد
 * إليه، فلا تحتاج كل صفحة أن تتابع حقولها. زر «إلغاء» داخل النموذج يستدعي
 * onClose مباشرة لأنه تجاهل صريح.
 */
export default function useDiscardGuard({ onClose, busy = false, enabled = true }) {
  const lastEditedRef = useRef(null);
  const [asking, setAsking] = useState(false);

  const onEdit = useCallback((event) => {
    // أحداث React تصعد عبر portal: كتابة في نافذة فوق هذه ليست تعديلاً عليها.
    if (event.currentTarget.contains(event.target)) lastEditedRef.current = event.target;
  }, []);

  const requestClose = useCallback(() => {
    if (busy) return;
    if (enabled && lastEditedRef.current) setAsking(true);
    else onClose();
  }, [busy, enabled, onClose]);

  const keepEditing = useCallback(() => {
    setAsking(false);
    lastEditedRef.current?.focus();
  }, []);

  // Escape والسؤال ظاهر = متابعة الكتابة، فلا تُمسح البيانات بضغطتين متتاليتين.
  const onEscape = asking ? keepEditing : requestClose;

  return { asking, onEdit, requestClose, keepEditing, onEscape };
}
