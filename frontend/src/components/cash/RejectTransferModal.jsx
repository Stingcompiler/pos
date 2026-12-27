import { useId, useState } from 'react';
import { Ban, Loader2 } from 'lucide-react';
import api from '../../api/axios';
import { apiErrorMessage } from '../../utils/api';
import { formatCurrencyCompact } from '../../utils/currency';
import CustomerPicker from '../pos/CustomerPicker';
import ModalShell from '../sales/ModalShell';
import { InlineAlert } from './PageStates';

function effectText(payment, customer) {
  const debtor = payment.customer_name || customer?.name;
  if (debtor) return `سيُضاف المبلغ ديناً على ${debtor}، حتى لو تجاوز حد ائتمانه.`;
  return `ستظهر فاتورة #${payment.invoice} غير مدفوعة دون مدين. اختر العميل إن عرفته ليُسجَّل الدين عليه.`;
}

/**
 * تأكيد رفض تحويل لم يصل إلى الحساب. بلا <form>: نافذة «إضافة عميل» تُفتح من
 * داخل هذه النافذة ولها نموذجها، والنماذج لا تتداخل.
 */
export default function RejectTransferModal({ payment, onClose, onSuccess }) {
  const ids = useId();
  const [customer, setCustomer] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleReject = async () => {
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`payments/${payment.id}/reject/`, {
        reason: reason.trim(), customer: customer?.id ?? null,
      });
      onSuccess(data);
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر رفض التحويل.'));
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="رفض تحويل لم يصل" icon={Ban} onClose={onClose} busy={submitting}>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-surface-400">المبلغ</dt>
          <dd className="font-bold text-white tabular-nums">{formatCurrencyCompact(payment.amount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-surface-400">رقم الإشعار</dt>
          <dd className="font-mono text-accent-400" dir="ltr">{payment.reference_id || '—'}</dd>
        </div>
      </dl>

      {!payment.customer && payment.invoice && (
        <CustomerPicker
          customer={customer}
          onChange={setCustomer}
          placeholder="ابحث بالاسم أو الهاتف..."
          clearLabel="إزالة العميل"
        />
      )}

      <InlineAlert tone="warning">
        {effectText(payment, customer)} ولن يُقبل رقم الإشعار نفسه مرة أخرى.
      </InlineAlert>

      <div>
        <label htmlFor={`${ids}-reason`} className="block text-xs font-semibold text-surface-300 mb-1">السبب (اختياري)</label>
        <input
          id={`${ids}-reason`}
          type="text"
          maxLength={255}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="مثال: لا يوجد في كشف الحساب"
          className="w-full px-3 py-2 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:border-primary-500 h-10"
        />
      </div>

      {error && <InlineAlert>{error}</InlineAlert>}

      <div className="flex gap-3 pt-2 border-t border-white/5 justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 text-sm font-semibold transition disabled:opacity-40"
        >
          إلغاء
        </button>
        <button
          type="button"
          onClick={handleReject}
          disabled={submitting}
          className="px-5 py-2 rounded-xl bg-danger-600 hover:bg-danger-500 text-white text-sm font-semibold transition disabled:opacity-40 flex items-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          رفض التحويل
        </button>
      </div>
    </ModalShell>
  );
}
