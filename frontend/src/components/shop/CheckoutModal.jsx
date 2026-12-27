import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Send, X } from 'lucide-react';
import api from '../../api/axios';
import { useCart } from '../../context/useCart';
import { apiErrorMessage } from '../../utils/api';
import { formatPriceCompact } from '../../utils/currency';
import { STORE_INPUT, STORE_LABEL, STORE_PRIMARY } from './storeStyles';

const EMPTY_FORM = { customer_name: '', phone_number: '', email: '', location: '' };

/**
 * نافذة إتمام طلب المتجر.
 *
 * الخادم يقبل الطلب دائماً ويعيد stock_warnings للبنود التي تتجاوز المتوفر؛
 * كانت الصفحتان تتجاهلانها وتعلنان النجاح، فيفاجأ العميل لاحقاً باتصال المحل.
 */
export default function CheckoutModal({ onClose, onOrdered }) {
  const { cart, cartTotal, clearCart } = useCart();
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [warnings, setWarnings] = useState([]);
  const closeTimer = useRef(null);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const finish = () => {
    onOrdered?.();
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.customer_name.trim() || !form.phone_number.trim()) {
      setError('الرجاء تعبئة الاسم ورقم الهاتف لإكمال الطلب.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await api.post('public-orders/', {
        customer_name: form.customer_name,
        phone_number: form.phone_number,
        email: form.email || null,
        location: form.location || null,
        items: cart.map((item) => ({ spare_part: item.part.id, quantity: item.quantity })),
      });
      const stockWarnings = response.data.stock_warnings || [];
      setWarnings(stockWarnings);
      setSuccess(true);
      clearCart();
      setForm(EMPTY_FORM);
      // عند نقص الكمية تبقى الرسالة حتى يقرأها العميل ويغلقها بنفسه.
      if (!stockWarnings.length) {
        closeTimer.current = window.setTimeout(finish, 3000);
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'فشل إرسال الطلب، يرجى المحاولة مرة أخرى.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" dir="rtl">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="scheme-light bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl text-slate-800 relative animate-scale-in max-h-[92vh] overflow-y-auto"
      >
        <button onClick={success ? finish : onClose} aria-label="إغلاق" className="absolute top-2 left-2 w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 hover:bg-gray-100 cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2 mb-6">
          <h3 id="checkout-title" className="text-lg font-bold text-dal-dark">إتمام طلب الشراء</h3>
          <p className="text-sm text-slate-600">الرجاء إدخال معلوماتك لتأكيد حجز قطع الغيار وتسهيل التواصل معك.</p>
        </div>

        {success ? (
          <div role="status" className="p-6 text-center space-y-3 bg-green-50 border border-green-150 rounded-2xl animate-fade-in text-green-700">
            <CheckCircle className="w-12 h-12 mx-auto text-green-600" />
            <h4 className="font-bold">تم إرسال طلبك بنجاح!</h4>
            <p className="text-sm">شكراً لك، تم استلام طلبك وسيتم إشعار الإدارة فوراً والتواصل معك قريباً.</p>
            {warnings.length > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-right space-y-1.5">
                <p className="text-sm font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  بعض الكميات غير متوفرة كاملة حالياً — سيتواصل معك المحل لتأكيد التوفر قبل التجهيز:
                </p>
                <ul className="text-sm space-y-0.5">
                  {warnings.map((warning) => (
                    <li key={warning.part}>
                      {warning.part}: طلبت {warning.requested}، المتوفر {warning.available}
                    </li>
                  ))}
                </ul>
                <button onClick={finish} className="w-full mt-2 h-11 rounded-lg bg-amber-800 text-white text-sm font-bold cursor-pointer">
                  حسناً
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="checkout-name" className={STORE_LABEL}>الاسم الكامل *</label>
              <input id="checkout-name" type="text" required value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className={STORE_INPUT} placeholder="اسمك الكامل" />
            </div>
            <div>
              <label htmlFor="checkout-phone" className={STORE_LABEL}>رقم الهاتف الجوال *</label>
              <input id="checkout-phone" type="tel" required value={form.phone_number}
                onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                className={STORE_INPUT} placeholder="رقم الهاتف للتواصل أو الواتساب" dir="ltr" />
            </div>
            <div>
              <label htmlFor="checkout-email" className={STORE_LABEL}>البريد الإلكتروني (اختياري)</label>
              <input id="checkout-email" type="email" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={STORE_INPUT} placeholder="name@example.com" dir="ltr" />
            </div>
            <div>
              <label htmlFor="checkout-location" className={STORE_LABEL}>العنوان / المنطقة *</label>
              <input id="checkout-location" type="text" required value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={STORE_INPUT} placeholder="مثال: الخرطوم، بحري، بورتسودان..." />
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between text-sm font-bold text-dal-dark mb-3 border-t border-gray-100 pt-3">
                <span>المجموع النهائي:</span>
                <span className="text-lg nums">{formatPriceCompact(cartTotal)}</span>
              </div>
              <button
                type="submit"
                disabled={loading || cart.length === 0}
                className={`${STORE_PRIMARY} w-full`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري معالجة الطلب...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال وتأكيد الطلب الآن</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
