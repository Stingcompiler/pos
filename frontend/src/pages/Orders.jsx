import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { CheckCircle, Clock, DollarSign, Inbox, Loader2, ShoppingCart, XCircle } from 'lucide-react';
import { DATE_LOCALE } from '../utils/dates';
import { apiErrorMessage } from '../utils/api';
import SellOrderModal from '../components/orders/SellOrderModal';
import { ErrorState } from '../components/cash/PageStates';
import Pagination from '../components/sales/Pagination';
import usePagedList from '../hooks/usePagedList';
import useMediaQuery from '../hooks/useMediaQuery';
import { formatPriceCompact } from '../utils/currency';
import ScrollTable from '../components/ScrollTable';
import { STICKY_END } from '../components/tableStyles';
import StatCard from '../components/cash/StatCard';
import OrderDetails from '../components/orders/OrderDetails';
import { OrderActions, OrderStatusBadge } from '../components/orders/OrderParts';

const PAGE_SIZE = 20;
const STATUS_FILTERS = [
  { value: '', label: 'كل الطلبات' },
  { value: 'pending', label: 'قيد الانتظار' },
  { value: 'confirmed', label: 'مؤكدة' },
  { value: 'completed', label: 'تم البيع' },
  { value: 'cancelled', label: 'ملغاة' },
];

export default function Orders() {
  const wide = useMediaQuery('(min-width: 1280px)');
  const [statusFilter, setStatusFilter] = useState('');
  const {
    items: orders, setItems: setOrders, count, page, setPage, loading, error: listError, reload,
  } = usePagedList('public-orders/', { pageSize: PAGE_SIZE, params: { status: statusFilter } });
  const [summary, setSummary] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [sellingOrder, setSellingOrder] = useState(null);

  // البطاقات من كل الطلبات لا من الصفحة المعروضة.
  const loadSummary = useCallback(() => {
    api.get('public-orders/summary/').then(({ data }) => setSummary(data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const patchOrder = (orderId, changes) => {
    setOrders((prev) => prev.map((ord) => (ord.id === orderId ? { ...ord, ...changes } : ord)));
  };

  const handleSold = (invoice) => {
    const order = sellingOrder;
    setSellingOrder(null);
    patchOrder(order.id, { status: 'completed', invoice: invoice.id });
    loadSummary();
    setErrorMessage('');
    setSuccessMessage(`بِيع الطلب #${order.id} بالفاتورة #${invoice.id}؛ تجدها في صفحة الفواتير للطباعة.`);
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const { data } = await api.patch(`public-orders/${orderId}/`, { status: newStatus });
      patchOrder(orderId, { status: data.status });
      loadSummary();
    } catch (err) {
      setErrorMessage(apiErrorMessage(
        err, 'عذراً، فشل تحديث حالة الطلب. قد يكون السبب نقص كميات المخزون المتوفرة.',
      ));
    } finally {
      setUpdatingId(null);
    }
  };

  const retry = () => {
    reload();
    loadSummary();
  };

  // تعذّر الملخص = «—» لا صفر: الصفر يعني أنه لا توجد طلبات فعلاً.
  const countOf = (status) => (summary ? summary.counts?.[status] ?? 0 : '—');

  const detailsId = (orderId) => `order-${orderId}-details`;
  const actionProps = (order) => ({
    order,
    detailsId: detailsId(order.id),
    expanded: expandedId === order.id,
    updating: updatingId === order.id,
    onToggle: (orderId) => setExpandedId((prev) => (prev === orderId ? null : orderId)),
    onStatusChange: handleUpdateStatus,
    onSell: (target) => { setSuccessMessage(''); setSellingOrder(target); },
  });

  if (loading && !orders.length && !listError) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-8 text-right font-sans pb-12" dir="rtl">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">إدارة الطلبات الخارجية</h1>
          <p className="text-surface-400 text-xs md:text-sm">
            مراجعة وتأكيد طلبات الشراء الواردة من العملاء عبر الموقع الإلكتروني
          </p>
        </div>
      </div>

      {/* خطأ آخر تحديث للحالة — كان يُعرض في alert فقط دون أي أثر مرئي دائم */}
      {errorMessage && (
        <div className="flex items-start gap-2 p-4 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm">
          <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div role="status" className="flex items-start gap-2 p-4 rounded-xl bg-success-500/10 border border-success-500/20 text-success-400 text-sm">
          <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
        <StatCard icon={Clock} label="طلبات قيد الانتظار" value={countOf('pending')} tone="warning" />
        <StatCard icon={CheckCircle} label="مؤكدة بانتظار البيع" value={countOf('confirmed')} tone="success" />
        <StatCard icon={XCircle} label="طلبات ملغاة" value={countOf('cancelled')} tone="danger" />
        <StatCard icon={DollarSign} label="مبيعات الطلبات (بفواتير)" value={summary ? formatPriceCompact(summary.completed_total) : '—'} />
      </div>

      {/* Main Table card */}
      <div className="glass-card border border-white/5 overflow-hidden">
        <div className="p-5 border-b border-white/5 flex items-center justify-between bg-surface-900/40">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-primary-400" />
            سجل طلبات الزبائن
          </h2>
          <label className="flex items-center gap-2 text-xs text-surface-400">
            <span className="sr-only">تصفية حسب الحالة</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2 py-3 md:py-1.5 rounded-lg bg-surface-800 border border-white/10 text-white text-xs font-semibold"
            >
              {STATUS_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>

        {listError ? (
          <ErrorState message={apiErrorMessage(listError, 'تعذّر تحميل الطلبات.')} onRetry={retry} />
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 text-center py-16 text-surface-400 text-sm">
            <Inbox className="w-12 h-12 opacity-30" />
            <span>{statusFilter ? 'لا توجد طلبات بهذه الحالة' : 'لا توجد طلبات خارجية واردة حالياً'}</span>
          </div>
        ) : !wide ? (
          <ul className="divide-y divide-surface-700">
            {orders.map((order) => (
              <li key={order.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-white">{order.customer_name}</p>
                    <p className="text-xs text-surface-400">
                      <span className="font-mono text-primary-400">#{order.id}</span>
                      {' · '}{new Date(order.created_at).toLocaleString(DATE_LOCALE)}
                    </p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-xs text-surface-300">
                    <span className="font-mono" dir="ltr">{order.phone_number}</span>
                    {order.location && ` · ${order.location}`}
                  </p>
                  <p className="font-bold text-accent-400 whitespace-nowrap">{formatPriceCompact(order.total_amount)}</p>
                </div>
                <OrderActions {...actionProps(order)} touch />
                {expandedId === order.id && <OrderDetails id={detailsId(order.id)} order={order} />}
              </li>
            ))}
          </ul>
        ) : (
          <ScrollTable stickyEnd>
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-surface-400 text-xs font-semibold">
                  <th scope="col" className="p-4">الطلب</th>
                  <th scope="col" className="p-4">الزبون</th>
                  <th scope="col" className="p-4">المنطقة</th>
                  <th scope="col" className="p-4">القيمة</th>
                  <th scope="col" className="p-4">الحالة</th>
                  <th scope="col" className={`p-4 ${STICKY_END}`}><span className="sr-only">إجراءات</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm text-surface-200">
                {orders.map((order) => (
                  <Fragment key={order.id}>
                    <tr>
                      <td className="p-4">
                        <span className="block font-mono font-bold text-primary-400">#{order.id}</span>
                        <span className="block text-xs text-surface-400">{new Date(order.created_at).toLocaleString(DATE_LOCALE)}</span>
                      </td>
                      <td className="p-4">
                        <span className="block font-bold text-white">{order.customer_name}</span>
                        <span className="block font-mono text-xs text-surface-300 text-right" dir="ltr">{order.phone_number}</span>
                      </td>
                      <td className="p-4 text-xs text-surface-300">{order.location || 'غير محدد'}</td>
                      <td className="p-4 font-bold text-accent-400 whitespace-nowrap">{formatPriceCompact(order.total_amount)}</td>
                      <td className="p-4"><OrderStatusBadge status={order.status} /></td>
                      <td className={`p-4 ${STICKY_END}`}><OrderActions {...actionProps(order)} /></td>
                    </tr>
                    {expandedId === order.id && (
                      <tr>
                        <td colSpan={6} className="px-4 pb-4"><OrderDetails id={detailsId(order.id)} order={order} /></td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </ScrollTable>
        )}
        <div className="px-5 pb-4">
          <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} disabled={loading} noun="طلب" />
        </div>
      </div>

      {sellingOrder && (
        <SellOrderModal order={sellingOrder} onClose={() => setSellingOrder(null)} onSuccess={handleSold} />
      )}
    </div>
  );
}
