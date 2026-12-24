import { useId, useState } from 'react';
import { HandCoins, Loader2 } from 'lucide-react';
import api from '../../api/axios';
import { apiErrorMessage } from '../../utils/api';
import ModalShell from '../sales/ModalShell';
import useActiveBankAccounts from '../sales/useActiveBankAccounts';
import { OWNER_KINDS, parseMoneyInput, toCents } from './cashMath';
import { InlineAlert } from './PageStates';

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:border-primary-500 h-10';

const METHODS = [
  { value: 'cash', label: 'نقداً (الدرج)' },
  { value: 'bank', label: 'حساب بنكي' },
];

const HINTS = {
  withdrawal: {
    cash: 'يُخصم من النقد المتوقع في الدرج. لا يُحسب مصروفاً ولا يُنقص الربح.',
    bank: 'يظهر صادراً من الحساب. لا يُحسب مصروفاً ولا يُنقص الربح.',
  },
  deposit: {
    cash: 'يُضاف إلى النقد المتوقع في الدرج. لا يُحسب مبيعات ولا يزيد الربح.',
    bank: 'يظهر وارداً إلى الحساب. لا يُحسب مبيعات ولا يزيد الربح.',
  },
};

/** تسجيل سحب للمالك أو إيداع منه في يوم الصفحة. */
export default function OwnerMovementModal({ kind, date, onClose, onSuccess }) {
  const ids = useId();
  const { accounts, loading, error: accountsError } = useActiveBankAccounts();
  const [method, setMethod] = useState('cash');
  const [amountInput, setAmountInput] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const amount = parseMoneyInput(amountInput);
    if (amount === null || toCents(amount) <= 0) {
      setError('أدخل مبلغاً صحيحاً أكبر من صفر.');
      return;
    }
    if (method === 'bank' && !bankAccount) {
      setError('اختر الحساب البنكي.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await api.post('owner-movements/', {
        date,
        kind,
        method,
        amount,
        bank_account: method === 'bank' ? Number(bankAccount) : null,
        note: note.trim(),
      });
      onSuccess();
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر تسجيل الحركة.'));
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={OWNER_KINDS[kind].label} icon={HandCoins} onClose={onClose} busy={submitting}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="block text-xs font-semibold text-surface-300 mb-1.5">{OWNER_KINDS[kind].source}</legend>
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
          <p className="mt-1.5 text-xs text-surface-400">{HINTS[kind][method]}</p>
        </fieldset>

        {method === 'bank' && (
          <div>
            <label htmlFor={`${ids}-bank`} className="block text-xs font-semibold text-surface-300 mb-1">الحساب البنكي *</label>
            <select
              id={`${ids}-bank`}
              value={bankAccount}
              onChange={(event) => setBankAccount(event.target.value)}
              disabled={loading}
              className={inputClass}
            >
              <option value="">{loading ? 'جارٍ التحميل…' : 'اختر الحساب'}</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}{account.account_number ? ` — ${account.account_number}` : ''}
                </option>
              ))}
            </select>
            {!loading && accounts.length === 0 && (
              <p className="mt-1 text-xs text-warning-400">
                {accountsError || 'لا يوجد حساب بنكي مفعّل. أضفه من الإعدادات أولاً.'}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor={`${ids}-amount`} className="block text-xs font-semibold text-surface-300 mb-1">المبلغ *</label>
          <input
            id={`${ids}-amount`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            value={amountInput}
            onChange={(event) => setAmountInput(event.target.value)}
            className={`${inputClass} text-left tabular-nums`}
            placeholder="0.00"
          />
        </div>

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
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold transition disabled:opacity-40 flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {OWNER_KINDS[kind].submit}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
