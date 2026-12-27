import { useId, useState } from 'react';
import { HandCoins, Loader2 } from 'lucide-react';
import api from '../../api/axios';
import { apiErrorMessage } from '../../utils/api';
import { formatCurrencyCompact } from '../../utils/currency';
import BankTransferFields from '../sales/BankTransferFields';
import ModalShell from '../sales/ModalShell';
import { EMPTY_BANK, centsToAmount, toCents } from '../sales/salesUtils';
import { buildSupplierPaymentPayload, validateSupplierPayment } from './supplierMath';

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:border-primary-500 h-10';

const METHODS = [
  { value: 'cash', label: 'نقداً من الصندوق', hint: 'يُخصم من النقد المتوقع اليوم. لا تسجّله مصروفاً أيضاً.' },
  { value: 'bank', label: 'تحويل بنكي', hint: 'يظهر صادراً من الحساب في ملخص اليوم.' },
];

/** سداد من دين المورد. لا يتجاوز المستحق (الخادم يرفض ذلك أيضاً). */
export default function PaySupplierModal({ supplier, onClose, onSuccess }) {
  const ids = useId();
  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState(() => centsToAmount(toCents(supplier.balance)));
  const [bank, setBank] = useState(EMPTY_BANK);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateSupplierPayment({ method, amount, balance: supplier.balance, bank });
    setError(validation);
    if (validation) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(
        `suppliers/${supplier.id}/payments/`,
        buildSupplierPaymentPayload({ method, amount, note, bank }),
      );
      onSuccess(data);
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر تسجيل السداد.'));
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={`سداد إلى ${supplier.company_name}`} icon={HandCoins} onClose={onClose} busy={submitting}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="flex items-center justify-between text-sm">
          <span className="text-surface-300">المستحق للمورد</span>
          <span className="font-bold text-white tabular-nums">{formatCurrencyCompact(supplier.balance)}</span>
        </p>

        <fieldset>
          <legend className="block text-xs font-semibold text-surface-300 mb-1.5">طريقة السداد</legend>
          <div className="flex gap-2">
            {METHODS.map((option) => (
              <label
                key={option.value}
                className={`flex-1 text-center px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                  method === option.value
                    ? 'bg-primary-600/20 border-primary-500/40 text-primary-200'
                    : 'bg-surface-800 border-white/10 text-surface-300 hover:border-white/20'
                }`}
              >
                <input
                  type="radio"
                  name={`${ids}-method`}
                  value={option.value}
                  checked={method === option.value}
                  onChange={() => setMethod(option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-surface-400">{METHODS.find((option) => option.value === method).hint}</p>
        </fieldset>

        <div>
          <label htmlFor={`${ids}-amount`} className="block text-xs font-semibold text-surface-300 mb-1">المبلغ *</label>
          <input
            id={`${ids}-amount`}
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className={inputClass}
            dir="ltr"
          />
        </div>

        {method === 'bank' && (
          <BankTransferFields
            value={bank}
            onChange={(patch) => setBank((prev) => ({ ...prev, ...patch }))}
            accountLabel="الحساب المحوَّل منه *"
          />
        )}

        <div>
          <label htmlFor={`${ids}-note`} className="block text-xs font-semibold text-surface-300 mb-1">ملاحظة</label>
          <input
            id={`${ids}-note`}
            type="text"
            maxLength={255}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm">
            {error}
          </div>
        )}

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
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold transition disabled:opacity-40 flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            تسجيل السداد
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
