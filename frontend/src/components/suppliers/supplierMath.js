import { bankFieldsError, centsToAmount, toCents } from '../sales/salesUtils';

export function validateSupplierPayment({ method, amount, balance, bank }) {
  const cents = toCents(amount);
  if (cents <= 0) return 'أدخل مبلغاً أكبر من صفر.';
  if (cents > toCents(balance)) return 'المبلغ أكبر من المستحق للمورد.';
  if (method !== 'bank') return '';
  // السداد يخرج من حساب معرَّف في النظام: اسم بنك مكتوب لا يكفي لملخص اليوم.
  if (!bank.bankAccount) return 'اختر الحساب المحوَّل منه. أضف حساباتك من الإعدادات إن لم تظهر.';
  return bankFieldsError(bank, { requireSender: false });
}

/** جسم طلب POST suppliers/{id}/payments/ */
export function buildSupplierPaymentPayload({ method, amount, note, bank }) {
  const payload = { method, amount: centsToAmount(toCents(amount)) };
  if (String(note || '').trim()) payload.note = String(note).trim();
  if (method === 'bank') {
    payload.bank_account = Number(bank.bankAccount);
    payload.reference_id = String(bank.referenceId).trim();
  }
  return payload;
}
