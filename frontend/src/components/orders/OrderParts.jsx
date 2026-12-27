import { CheckCircle, ChevronDown, ChevronUp, Clock, MessageSquare, ReceiptText, XCircle } from 'lucide-react';
import { formatNumber } from '../../utils/numbers';
import { whatsAppLink } from '../../utils/phone';

/** أجزاء الطلب المشتركة بين سطر الجدول وبطاقة الهاتف. */

const STATUS = {
  pending: ['قيد الانتظار', Clock, 'bg-warning-500/10 text-warning-400 border-warning-500/20'],
  confirmed: ['تم التأكيد', CheckCircle, 'bg-success-500/10 text-success-400 border-success-500/20'],
  completed: ['تم البيع', ReceiptText, 'bg-primary-500/10 text-primary-300 border-primary-500/20'],
  cancelled: ['ملغي', XCircle, 'bg-danger-500/10 text-danger-400 border-danger-500/20'],
};

export function OrderStatusBadge({ status }) {
  const [label, Icon, tone] = STATUS[status] || STATUS.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${tone}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

// الطلب المبيع أُغلق بفاتورته: لا تغيير لحالته بعدها (الإرجاع مرتجع على الفاتورة).
const canSell = (order) => order.status === 'pending' || order.status === 'confirmed';

/** `touch`: أزرار بارتفاع 44px للهاتف، و«بيع» أعرضها. */
export function OrderActions({ order, detailsId, expanded, updating, onToggle, onStatusChange, onSell, touch = false }) {
  const size = touch ? 'h-11 px-3 text-sm' : 'h-9 px-3 text-xs';
  // رقم غير صالح: لا رابط بدل رابط يفتح محادثة خاطئة.
  const whatsapp = whatsAppLink(
    order.phone_number,
    `السلام عليكم يا ${order.customer_name}، بخصوص طلبك رقم #${order.id} من موقعنا الالكتروني لقطع الغيار...`,
  );
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <div className={`flex items-center gap-2 ${touch ? 'flex-wrap' : 'justify-end'}`}>
      {canSell(order) && (
        <button
          type="button"
          onClick={() => onSell(order)}
          className={`rounded-lg gradient-primary text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${size} ${touch ? 'flex-1' : ''}`}
        >
          <ReceiptText className="w-4 h-4" aria-hidden="true" />
          بيع
        </button>
      )}
      <select
        aria-label={`حالة الطلب #${order.id}`}
        disabled={updating || order.status === 'completed'}
        value={order.status}
        onChange={(e) => onStatusChange(order.id, e.target.value)}
        className={`rounded-lg bg-surface-900 border border-white/10 text-white font-semibold cursor-pointer disabled:opacity-50 ${size}`}
      >
        <option value="pending">قيد الانتظار</option>
        <option value="confirmed">تأكيد الطلب</option>
        <option value="completed" disabled>تم البيع</option>
        <option value="cancelled">إلغاء الطلب</option>
      </select>
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          title="تواصل واتساب"
          aria-label={`مراسلة ${order.customer_name} على واتساب`}
          className={`rounded-lg border border-success-500/20 text-success-400 flex items-center justify-center hover:bg-success-500/10 transition-colors ${size}`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
        </a>
      )}
      <button
        type="button"
        onClick={() => onToggle(order.id)}
        aria-expanded={expanded}
        aria-controls={expanded ? detailsId : undefined}
        aria-label={`قطع الطلب #${order.id}`}
        className={`rounded-lg bg-surface-700/60 text-surface-200 font-semibold hover:bg-surface-700 transition-colors flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${size} ${touch ? 'w-full' : ''}`}
      >
        القطع ({formatNumber(order.items.length)})
        <Chevron className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
