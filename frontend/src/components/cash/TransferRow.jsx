import { STICKY_END } from '../tableStyles';
import { formatDateTime, formatTime } from './format';
import {
  TransferActions, TransferAmount, TransferKind, TransferParty, TransferProof, TransferStatus,
} from './TransferParts';

/** سطر تحويل بنكي واحد في جدول المطابقة (الشاشات العريضة). */
export default function TransferRow({ payment, showDate, busy, onAction }) {
  return (
    <tr className={payment.verified_at ? 'bg-success-500/[0.03]' : undefined}>
      <td className="p-3 text-xs text-surface-400 tabular-nums">
        {showDate ? formatDateTime(payment.created_at) : formatTime(payment.created_at)}
      </td>
      <td className="p-3"><TransferKind payment={payment} /></td>
      <td className="p-3"><TransferAmount payment={payment} /></td>
      <td className="p-3 text-xs text-surface-200">{payment.bank_account_name || payment.bank_name || '—'}</td>
      <td className="p-3 text-xs">
        <span className="block font-mono text-accent-400 text-right" dir="ltr">{payment.reference_id || '—'}</span>
        {payment.sender_account_number && (
          <span className="block mt-0.5 text-surface-400">
            من <span className="font-mono" dir="ltr">{payment.sender_account_number}</span>
          </span>
        )}
      </td>
      <td className="p-3 text-xs"><TransferParty payment={payment} /></td>
      <td className="p-3"><TransferProof payment={payment} /></td>
      <td className="p-3"><TransferStatus payment={payment} /></td>
      <td className={`p-3 ${STICKY_END}`}>
        <TransferActions payment={payment} busy={busy} onAction={onAction} />
      </td>
    </tr>
  );
}
