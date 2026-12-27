import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, ImageOff, Loader2, ShieldCheck, Undo2 } from 'lucide-react';
import { mediaUrl } from '../../api/media';
import { formatCurrencyCompact } from '../../utils/currency';
import { formatDateTime } from './format';

/** أجزاء التحويل المشتركة بين سطر الجدول (TransferRow) وبطاقة الهاتف (TransferCard). */

const KIND_BADGES = {
  sale: 'bg-primary-500/10 text-primary-300 border-primary-500/20',
  collection: 'bg-success-500/10 text-success-400 border-success-500/20',
  refund: 'bg-danger-500/10 text-danger-400 border-danger-500/20',
};

export function TransferKind({ payment }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${KIND_BADGES[payment.kind] || KIND_BADGES.sale}`}>
      {payment.kind_display}
    </span>
  );
}

/** المردود للعميل (صادر) بالسالب حتى لا يُخلط بالوارد عند المقارنة بكشف الحساب. */
export function TransferAmount({ payment }) {
  const refund = payment.kind === 'refund';
  const color = payment.rejected_at ? 'text-surface-400 line-through' : refund ? 'text-danger-400' : 'text-white';
  return (
    <span className={`font-bold tabular-nums whitespace-nowrap ${color}`}>
      {refund ? '− ' : ''}{formatCurrencyCompact(payment.amount)}
    </span>
  );
}

/** العميل والفاتورة إن وُجدا. */
export function TransferParty({ payment, touch = false }) {
  // مساحة لمس 44px حول رابط صغير دون إبعاد الأسطر عن بعضها.
  const hit = touch ? 'inline-block py-3.5 -my-3.5' : '';
  if (!payment.customer && !payment.invoice) return <span className="text-surface-400">—</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {payment.customer && (
        <Link to={`/customers/${payment.customer}`} className={`text-primary-400 hover:text-primary-300 ${hit}`}>
          {payment.customer_name}
        </Link>
      )}
      {payment.invoice && (
        <Link to="/invoices" className={`text-primary-400 hover:text-primary-300 whitespace-nowrap ${hit}`} title="سجل الفواتير">
          فاتورة <span className="font-mono">#{payment.invoice}</span>
        </Link>
      )}
    </span>
  );
}

export function TransferProof({ payment }) {
  const proof = mediaUrl(payment.proof_image);
  if (!proof) {
    return (
      <span className="flex items-center gap-1 text-xs text-surface-400 whitespace-nowrap">
        <ImageOff className="w-3.5 h-3.5" aria-hidden="true" />
        لا توجد صورة
      </span>
    );
  }
  return (
    <a
      href={proof}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`فتح صورة إشعار التحويل ${payment.reference_id || ''} كاملة في نافذة جديدة`}
      className="block w-12 h-12 shrink-0 rounded-lg overflow-hidden border border-white/10 hover:border-primary-500 transition"
    >
      <img src={proof} alt="" loading="lazy" className="w-full h-full object-cover" />
    </a>
  );
}

export function TransferStatus({ payment }) {
  if (payment.rejected_at) {
    return (
      <span className="flex flex-col gap-0.5 text-xs text-surface-400">
        <span className="inline-flex items-center gap-1 font-bold text-danger-400 whitespace-nowrap">
          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
          مرفوض (لم يصل)
        </span>
        <span>{payment.rejected_by_name || '—'} · {formatDateTime(payment.rejected_at)}</span>
        {payment.rejection_reason && <span>{payment.rejection_reason}</span>}
      </span>
    );
  }
  if (payment.verified_at) {
    return (
      <span className="flex flex-col gap-0.5 text-xs text-surface-400">
        <span className="inline-flex items-center gap-1 font-bold text-success-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          مطابق
        </span>
        <span>{payment.verified_by_name || '—'} · {formatDateTime(payment.verified_at)}</span>
      </span>
    );
  }
  return (
    <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-warning-500/10 text-warning-400 border border-warning-500/20 whitespace-nowrap">
      غير مطابق
    </span>
  );
}

/** `touch`: أزرار بارتفاع 44px للهاتف. */
export function TransferActions({ payment, busy, onAction, touch = false }) {
  const verified = Boolean(payment.verified_at);
  const rejected = Boolean(payment.rejected_at);
  const settled = verified || rejected;
  const size = touch ? 'h-11 px-4 text-sm justify-center' : 'px-3 py-1.5 text-xs';
  const Icon = busy ? Loader2 : settled ? Undo2 : ShieldCheck;

  return (
    <div className={`flex items-center gap-2 ${touch ? '' : 'justify-end'}`}>
      <button
        type="button"
        onClick={() => onAction(payment, rejected ? 'unreject' : verified ? 'unverify' : 'verify')}
        disabled={busy}
        className={`rounded-lg font-semibold transition flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer ${size} ${
          settled
            ? 'bg-surface-700/60 hover:bg-surface-700 text-surface-300'
            : `bg-success-500/15 hover:bg-success-500/25 text-success-400 border border-success-500/25 ${touch ? 'flex-1' : ''}`
        }`}
      >
        <Icon className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
        {rejected ? 'تراجع عن الرفض' : verified ? 'إلغاء المطابقة' : 'مطابقة'}
      </button>
      {!settled && payment.kind !== 'refund' && (
        <button
          type="button"
          onClick={() => onAction(payment, 'reject')}
          disabled={busy}
          className={`rounded-lg font-semibold text-danger-400 hover:bg-danger-500/10 transition flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer ${size}`}
        >
          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
          لم يصل
        </button>
      )}
    </div>
  );
}
