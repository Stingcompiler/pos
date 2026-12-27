import { formatDateTime, formatTime } from './format';
import {
  TransferActions, TransferAmount, TransferKind, TransferParty, TransferProof, TransferStatus,
} from './TransferParts';

/**
 * تحويل واحد على الهاتف. المبلغ ورقم الإشعار أولاً لأنهما ما يُقارن بكشف البنك،
 * وزر «مطابقة» ظاهر دون تمرير جانبي.
 */
export default function TransferCard({ payment, showDate, busy, onAction }) {
  return (
    <li className={`p-4 space-y-3 ${payment.verified_at ? 'bg-success-500/[0.03]' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-lg leading-tight"><TransferAmount payment={payment} /></p>
          <p className="text-xs text-surface-400 tabular-nums">
            {payment.bank_account_name || payment.bank_name || '—'}
            {' · '}
            {showDate ? formatDateTime(payment.created_at) : formatTime(payment.created_at)}
          </p>
        </div>
        <TransferKind payment={payment} />
      </div>
      <div className="flex items-start justify-between gap-3">
        <dl className="min-w-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-surface-400">الإشعار</dt>
          <dd className="font-mono text-sm text-accent-400 text-right break-all" dir="ltr">{payment.reference_id || '—'}</dd>
          {payment.sender_account_number && (
            <>
              <dt className="text-surface-400">المرسل</dt>
              <dd className="font-mono text-surface-300 text-right break-all" dir="ltr">{payment.sender_account_number}</dd>
            </>
          )}
          {(payment.customer || payment.invoice) && (
            <>
              <dt className="text-surface-400">لحساب</dt>
              <dd><TransferParty payment={payment} touch /></dd>
            </>
          )}
        </dl>
        <TransferProof payment={payment} />
      </div>
      <TransferStatus payment={payment} />
      <TransferActions payment={payment} busy={busy} onAction={onAction} touch />
    </li>
  );
}
