import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Loader2, UserPlus } from 'lucide-react';
import api from '../../api/axios';
import { apiErrorMessage } from '../../utils/api';
import ModalShell from '../sales/ModalShell';
import Form, { FieldError } from '../Form';

const fieldClass = 'w-full px-3 py-2 rounded-xl bg-surface-800 border border-white/10 text-white text-sm '
  + 'focus:border-primary-500 h-10 placeholder-surface-400';

/**
 * إضافة عميل سريعة من نقطة البيع (متاحة للموظف أيضاً). النوع والخصم وحد
 * الائتمان يحددها المدير لاحقاً من صفحة العملاء.
 *
 * `initialText`: ما كتبه الكاشير في البحث؛ يُملأ في الهاتف إن كان أرقاماً
 * وفي الاسم إن كان نصاً، فلا يُعاد كتابته.
 */
export default function QuickAddCustomerModal({ initialText = '', onClose, onCreated }) {
  const ids = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const looksLikePhone = /^[\d+\s-]+$/.test(initialText.trim());

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name) => String(form.get(name) || '').trim();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('customers/', {
        name: value('name'),
        phone: value('phone'),
        location: value('location'),
        email: value('email'),
        whatsapp_number: value('whatsapp_number'),
      });
      onCreated(data);
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر إضافة العميل. راجع الحقول ثم أعد المحاولة.'));
      setSaving(false);
    }
  };

  const fields = [
    { name: 'name', label: 'اسم العميل *', required: true, placeholder: 'الاسم الكامل', defaultValue: looksLikePhone ? '' : initialText.trim() },
    { name: 'phone', label: 'رقم الهاتف *', required: true, placeholder: 'رقم الهاتف الأساسي', dir: 'ltr', inputMode: 'tel', defaultValue: looksLikePhone ? initialText.trim() : '' },
    { name: 'location', label: 'الموقع (اختياري)', placeholder: 'العنوان أو المدينة' },
    { name: 'email', label: 'البريد الإلكتروني (اختياري)', type: 'email', placeholder: 'example@domain.com', dir: 'ltr' },
    { name: 'whatsapp_number', label: 'رقم الواتساب (اختياري)', placeholder: 'رقم الواتساب', dir: 'ltr', inputMode: 'tel' },
  ];

  // يُرسم في body: داخل لوحة السلة يحبسه سياق التراكب فتظهر القائمة الجانبية فوقه.
  return createPortal(
    <ModalShell title="إضافة عميل جديد" icon={UserPlus} onClose={onClose} busy={saving} maxWidth="max-w-md">
      <Form onSubmit={handleSubmit} className="space-y-4">
        {fields.map((field, index) => (
          <div key={field.name}>
            <label htmlFor={`${ids}-${field.name}`} className="block text-xs font-semibold text-surface-300 mb-1">
              {field.label}
            </label>
            <input
              id={`${ids}-${field.name}`}
              name={field.name}
              type={field.type || 'text'}
              required={field.required}
              dir={field.dir}
              inputMode={field.inputMode}
              defaultValue={field.defaultValue}
              placeholder={field.placeholder}
              autoFocus={index === 0}
              className={fieldClass}
            />
            <FieldError field={`${ids}-${field.name}`} />
          </div>
        ))}

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-3 pt-2 border-t border-white/5 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 text-sm font-semibold transition"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl gradient-primary hover:opacity-95 text-white text-sm font-semibold transition shadow-lg shadow-primary-600/20 disabled:opacity-50 flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            حفظ العميل
          </button>
        </div>
      </Form>
    </ModalShell>,
    document.body,
  );
}
