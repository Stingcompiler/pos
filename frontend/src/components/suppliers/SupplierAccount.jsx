import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, ScrollText, Undo2 } from 'lucide-react';
import api from '../../api/axios';
import ScrollTable from '../ScrollTable';
import { EmptyState, ErrorState, InlineAlert, LoadingState } from '../cash/PageStates';
import ModalShell from '../sales/ModalShell';
import { formatDate, formatDateTime, toCents } from '../sales/salesUtils';
import { apiErrorMessage } from '../../utils/api';
import { formatCurrencyCompact } from '../../utils/currency';

function CancelPaymentModal({ supplierId, entry, onClose, onSuccess }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCancel = async () => {
    setSubmitting(true);
    setError('');
    try {
      await api.delete(`suppliers/${supplierId}/payments/${entry.payment}/`);
      onSuccess();
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر إلغاء السداد.'));
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="إلغاء سداد" icon={Undo2} onClose={onClose} busy={submitting}>
      <p className="text-sm text-surface-300 leading-relaxed">
        يُحذف سداد {formatCurrencyCompact(entry.paid)} ويعود مستحقاً للمورد، ويعود أثره على الصندوق أو الحساب البنكي.
        استخدمه لتصحيح سداد سُجّل خطأً فقط.
      </p>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div className="flex gap-3 justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 text-sm font-semibold transition disabled:opacity-40"
        >
          رجوع
        </button>
        <button
          type="button"
          onClick={handleCancel}
          disabled={submitting}
          className="px-5 py-2 rounded-xl bg-danger-600 hover:bg-danger-500 text-white text-sm font-semibold transition disabled:opacity-40 flex items-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          إلغاء السداد
        </button>
      </div>
    </ModalShell>
  );
}

/**
 * كشف حساب المورد: التوريد الآجل والسداد بالرصيد الجاري. `version` يتغيّر بعد
 * كل عملية تمسّ الحساب فيُعاد التحميل.
 */
export default function SupplierAccount({ supplierId, version, canCancel, onChanged }) {
  const [state, setState] = useState({ entries: [], loading: true, error: '' });
  const [toCancel, setToCancel] = useState(null);
  const closeCancel = useCallback(() => setToCancel(null), []);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    setState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const { data } = await api.get(`suppliers/${supplierId}/statement/`);
      if (current === request.current) setState({ entries: data.entries, loading: false, error: '' });
    } catch (err) {
      if (current !== request.current) return;
      setState((prev) => ({ ...prev, loading: false, error: apiErrorMessage(err, 'تعذّر تحميل كشف الحساب.') }));
    }
  }, [supplierId]);

  useEffect(() => {
    load();
  }, [load, version]);

  const { entries, loading, error } = state;
  if (error) return <div className="glass-card"><ErrorState message={error} onRetry={load} /></div>;
  if (loading && entries.length === 0) return <div className="glass-card"><LoadingState label="جارٍ تحميل كشف الحساب…" /></div>;
  if (entries.length === 0) {
    return (
      <div className="glass-card">
        <EmptyState
          icon={ScrollText}
          title="لا دين مسجّل لهذا المورد"
          hint="التوريد «الآجل» يظهر هنا. ولدين سابق على استخدام النظام، أدخل الرصيد الافتتاحي من «تعديل بيانات الملف»."
        />
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden">
      <ScrollTable>
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-white/5 text-surface-400 text-xs">
              <th scope="col" className="p-3 font-semibold">التاريخ</th>
              <th scope="col" className="p-3 font-semibold">البيان</th>
              <th scope="col" className="p-3 font-semibold">مستحق له</th>
              <th scope="col" className="p-3 font-semibold">سُدّد</th>
              <th scope="col" className="p-3 font-semibold">الرصيد</th>
              {canCancel && <th scope="col" className="p-3"><span className="sr-only">إجراءات</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-surface-200">
            {entries.map((entry, index) => (
              <tr key={`${entry.type}-${entry.payment ?? index}`}>
                <td className="p-3 text-xs text-surface-400 whitespace-nowrap" title={formatDateTime(entry.date)}>
                  {entry.date ? formatDate(entry.date) : '—'}
                </td>
                <td className="p-3">
                  {entry.reference}
                  {entry.note && <span className="block text-xs text-surface-400">{entry.note}</span>}
                </td>
                <td className="p-3 tabular-nums whitespace-nowrap">{toCents(entry.owed) > 0 ? formatCurrencyCompact(entry.owed) : ''}</td>
                <td className="p-3 tabular-nums whitespace-nowrap">{toCents(entry.paid) > 0 ? formatCurrencyCompact(entry.paid) : ''}</td>
                <td className="p-3 tabular-nums whitespace-nowrap font-bold text-white">{formatCurrencyCompact(entry.balance)}</td>
                {canCancel && (
                  <td className="p-3 text-left">
                    {entry.type === 'payment' && (
                      <button
                        type="button"
                        onClick={() => setToCancel(entry)}
                        aria-label={`إلغاء سداد ${formatCurrencyCompact(entry.paid)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-danger-400 hover:bg-danger-500/10 transition-colors font-semibold cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        إلغاء
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>
      {toCancel && (
        <CancelPaymentModal
          supplierId={supplierId}
          entry={toCancel}
          onClose={closeCancel}
          onSuccess={() => {
            setToCancel(null);
            onChanged('أُلغي السداد وعاد مبلغه مستحقاً للمورد.');
          }}
        />
      )}
    </div>
  );
}
