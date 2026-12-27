import { useCallback, useEffect, useRef, useState } from 'react';
import { HandCoins, Loader2, Trash2 } from 'lucide-react';
import api from '../../api/axios';
import confirmAction from '../../utils/confirmAction';
import { apiErrorMessage, fetchAllPages } from '../../utils/api';
import { formatCurrencyCompact } from '../../utils/currency';
import { OWNER_KINDS } from './cashMath';
import OwnerMovementModal from './OwnerMovementModal';
import { EmptyState, ErrorState, InlineAlert, LoadingState } from './PageStates';

const buttonClass = 'px-3 py-2 rounded-xl bg-surface-800 hover:bg-surface-700 border border-white/10 text-surface-200 text-xs font-semibold transition cursor-pointer';

/**
 * سحوبات المالك وإيداعاته في اليوم. تغيّر النقد المتوقع ولا تدخل في الربح.
 * اليوم المُقفل للعرض فقط، والحذف للمدير (الخادم يفرض الأمرين أيضاً).
 *
 * يُركَّب بمفتاح التاريخ؛ و`version` يتغيّر عند «تحديث» الصفحة فيُعاد الجلب.
 */
export default function OwnerCashPanel({ date, version, closed, canDelete, onChanged }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [adding, setAdding] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const seq = useRef(0);

  const load = useCallback(() => {
    seq.current += 1;
    const current = seq.current;
    return fetchAllPages('owner-movements/', { date })
      .then((data) => {
        if (current !== seq.current) return;
        setRows(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (current !== seq.current) return;
        setError(apiErrorMessage(err, 'تعذّر تحميل حركة المالك.'));
        setStatus('error');
      });
  }, [date]);

  useEffect(() => {
    load();
  }, [load, version]);

  const retry = () => {
    setStatus('loading');
    load();
  };

  const handleSaved = () => {
    setAdding(null);
    load();
    onChanged();
  };

  const handleDelete = async (row) => {
    const confirmed = await confirmAction({
      title: `حذف «${row.kind_display}»؟`,
      message: `المبلغ ${formatCurrencyCompact(row.amount)}. لا يمكن التراجع عن الحذف.`,
      confirmLabel: 'حذف الحركة',
    });
    if (!confirmed) return;
    setDeletingId(row.id);
    setActionError('');
    try {
      await api.delete(`owner-movements/${row.id}/`);
      await Promise.all([load(), onChanged()]);
    } catch (err) {
      setActionError(apiErrorMessage(err, 'تعذّر حذف الحركة.'));
    }
    setDeletingId(null);
  };

  const showDelete = canDelete && !closed;

  return (
    <section className="glass-card overflow-hidden" aria-labelledby="owner-title">
      <div className="p-4 border-b border-white/5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="owner-title" className="text-sm font-bold text-white flex items-center gap-2">
          <HandCoins className="w-4 h-4 text-primary-400" aria-hidden="true" />
          سحوبات المالك وإيداعاته
        </h2>
        {!closed && (
          <div className="flex gap-2">
            {Object.entries(OWNER_KINDS).map(([kind, { label }]) => (
              <button key={kind} type="button" onClick={() => setAdding(kind)} className={buttonClass}>{label}</button>
            ))}
          </div>
        )}
      </div>

      {actionError && (
        <div className="p-4 pb-0"><InlineAlert onDismiss={() => setActionError('')}>{actionError}</InlineAlert></div>
      )}

      {status === 'loading' ? (
        <LoadingState compact label="جارٍ تحميل حركة المالك…" />
      ) : status === 'error' ? (
        <ErrorState compact message={error} onRetry={retry} />
      ) : rows.length === 0 ? (
        <EmptyState compact icon={HandCoins} title="لا سحب ولا إيداع للمالك في هذا اليوم" />
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-white/5 text-surface-400 text-xs">
                <th scope="col" className="p-3 font-semibold">النوع</th>
                <th scope="col" className="p-3 font-semibold">المبلغ</th>
                <th scope="col" className="p-3 font-semibold">الطريقة</th>
                <th scope="col" className="p-3 font-semibold">ملاحظة</th>
                <th scope="col" className="p-3 font-semibold">بواسطة</th>
                {showDelete && <th scope="col" className="p-3"><span className="sr-only">إجراءات</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-surface-200">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="p-3 font-semibold text-white">{row.kind_display}</td>
                  <td className="p-3 tabular-nums font-semibold">{formatCurrencyCompact(row.amount)}</td>
                  <td className="p-3 text-xs text-surface-300">
                    {row.method === 'bank' ? row.bank_account_name || 'حساب بنكي' : 'نقدي'}
                  </td>
                  <td className="p-3 text-xs text-surface-400">{row.note || '—'}</td>
                  <td className="p-3 text-xs text-surface-400">{row.created_by_name}</td>
                  {showDelete && (
                    <td className="p-3 text-left">
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        disabled={deletingId === row.id}
                        aria-label={`حذف ${row.kind_display} بمبلغ ${formatCurrencyCompact(row.amount)}`}
                        title="حذف"
                        className="p-1.5 rounded-lg bg-danger-600/10 hover:bg-danger-600/20 text-danger-400 transition disabled:opacity-50 cursor-pointer"
                      >
                        {deletingId === row.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <OwnerMovementModal kind={adding} date={date} onClose={() => setAdding(null)} onSuccess={handleSaved} />
      )}
    </section>
  );
}
