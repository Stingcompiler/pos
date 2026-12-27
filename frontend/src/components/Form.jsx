import { createContext, useContext, useEffect, useRef, useState } from 'react';
import fieldMessage from '../utils/fieldMessage';

const FormContext = createContext({ errors: {}, light: false });

/**
 * <form> برسائل عربية تحت الحقول بدل فقاعة المتصفح التي تظهر بلغة الجهاز.
 *
 * القيود تبقى على الحقول نفسها (required, min, type="email"...). عند الإرسال
 * يُمنع الطلب إن رُفض حقل، وتظهر رسالته في <FieldError field="معرّف الحقل" />،
 * وينتقل التركيز إلى أول حقل مرفوض. light للمتجر العام.
 */
export default function Form({ onSubmit, light = false, children, ...props }) {
  const [errors, setErrors] = useState({});
  const focusRef = useRef(null);

  // بعد التصيير: يكون FieldError قد ربط الرسالة بالحقل فيقرؤها قارئ الشاشة مع التركيز.
  useEffect(() => {
    focusRef.current?.focus();
    focusRef.current = null;
  }, [errors]);

  const handleSubmit = (event) => {
    // أحداث React تصعد عبر portal: نموذج في نافذة فوق هذه ليس إرسالاً لها.
    if (event.target !== event.currentTarget) return;
    const invalid = [...event.currentTarget.elements].filter((el) => el.willValidate && !el.validity.valid);
    setErrors(Object.fromEntries(invalid.map((el) => [el.id, fieldMessage(el)])));
    if (invalid.length === 0) {
      onSubmit(event);
      return;
    }
    event.preventDefault();
    [focusRef.current] = invalid;
  };

  const handleChange = ({ target }) => {
    if (!errors[target.id]) return;
    setErrors((prev) => ({ ...prev, [target.id]: target.validity.valid ? '' : fieldMessage(target) }));
  };

  return (
    <FormContext.Provider value={{ errors, light }}>
      <form {...props} noValidate onSubmit={handleSubmit} onChange={handleChange}>{children}</form>
    </FormContext.Provider>
  );
}

/** رسالة حقل داخل Form؛ field هو id الحقل، ولا يظهر شيء ما دام صحيحاً. */
export function FieldError({ field }) {
  const { errors, light } = useContext(FormContext);
  const message = errors[field];
  const messageId = `${field}-error`;

  useEffect(() => {
    const input = message && document.getElementById(field);
    if (!input) return undefined;
    // يُضاف إلى تلميح الحقل إن وُجد، ولا يحل محله.
    const hint = input.getAttribute('aria-describedby');
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', hint ? `${messageId} ${hint}` : messageId);
    return () => {
      input.removeAttribute('aria-invalid');
      if (hint) input.setAttribute('aria-describedby', hint);
      else input.removeAttribute('aria-describedby');
    };
  }, [message, field, messageId]);

  if (!message) return null;
  return (
    <p id={messageId} className={`mt-1 text-xs font-semibold ${light ? 'text-red-700' : 'text-danger-400'}`}>
      {message}
    </p>
  );
}
