import { formatPriceCompact } from '../../utils/currency';
import { formatNumber } from '../../utils/numbers';

/** قطع الطلب وبيانات لا تظهر في سطره؛ تُفتح تحت الطلب نفسه لا في آخر الصفحة. */
export default function OrderDetails({ order, id }) {
  return (
    <div id={id} className="space-y-3 text-sm">
      <ul className="divide-y divide-surface-700 border-y border-surface-700" aria-label={`قطع الطلب #${order.id}`}>
        {order.items.map((item) => (
          <li key={item.id} className="py-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="min-w-0">
              <span className="font-bold text-white">{item.spare_part_name}</span>{' '}
              <span className="font-mono text-xs text-surface-400" dir="ltr">{item.part_number}</span>
            </span>
            <span className="text-xs text-surface-300 tabular-nums">
              {formatNumber(item.quantity)} × {formatPriceCompact(item.unit_price)} ={' '}
              <span className="text-sm font-bold text-accent-400">{formatPriceCompact(Number(item.unit_price) * item.quantity)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-surface-400">
        <span>البريد: {order.email || 'غير مسجّل'}</span>
        {order.invoice && <span className="text-primary-300">فاتورة البيع: #{order.invoice}</span>}
      </p>
    </div>
  );
}
