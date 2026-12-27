import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, ShoppingBag, ShoppingCart, Trash2, Wrench, X } from 'lucide-react';
import { mediaUrl } from '../../api/media';
import { useCart } from '../../context/useCart';
import { formatPriceCompact } from '../../utils/currency';
import { STORE_PRIMARY } from './storeStyles';
import { formatNumber } from '../../utils/numbers';

const STEP = 'w-10 h-10 rounded-lg hover:bg-gray-100 text-slate-700 text-lg font-bold cursor-pointer';

/** سلة المتجر: واحدة لكل صفحاته. التركيز عليها عند الفتح، Escape يغلقها، ويعود التركيز لمشغّلها. */
export default function CartDrawer({ onClose, onCheckout, paused }) {
  const { cart, removeFromCart, updateQuantity, cartCount, cartTotal } = useCart();
  const ref = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (paused) return undefined; // نافذة إتمام الطلب فوقها
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, paused]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title" ref={ref} tabIndex={-1}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 w-full max-w-md bg-white text-slate-800 shadow-2xl flex flex-col">
        <div className="ps-5 pe-3 h-16 shrink-0 flex items-center justify-between bg-dal-dark text-white">
          <h2 id="cart-drawer-title" className="flex items-center gap-2 font-bold">
            <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            سلة التسوق ({formatNumber(cartCount)})
          </h2>
          <button type="button" onClick={onClose} aria-label="إغلاق السلة" className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 cursor-pointer">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-slate-600">
            <ShoppingBag className="w-10 h-10" aria-hidden="true" />
            <p className="text-sm font-semibold">سلة التسوق فارغة حالياً</p>
            <Link to="/shop" onClick={onClose} className={STORE_PRIMARY}>تصفح القطع</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-5 divide-y divide-gray-200">
              {cart.map(({ part, quantity }) => (
                <li key={part.id} className="py-4 flex gap-3">
                  <div className="w-16 h-16 rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                    {part.image
                      ? <img src={mediaUrl(part.image)} alt="" className="w-full h-full object-cover" />
                      : <Wrench className="w-6 h-6 text-gray-500" aria-hidden="true" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-dal-dark">{part.name}</p>
                        <p className="text-xs text-slate-600 font-mono text-right" dir="ltr">{part.part_number}</p>
                      </div>
                      <button type="button" onClick={() => removeFromCart(part.id)} aria-label={`حذف ${part.name} من السلة`}
                        className="w-11 h-11 -mt-2 shrink-0 flex items-center justify-center rounded-lg text-slate-600 hover:text-danger-600 hover:bg-red-50 cursor-pointer">
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <div className="flex items-center border border-gray-300 rounded-xl">
                        <button type="button" onClick={() => updateQuantity(part.id, quantity - 1)} aria-label={`تقليل كمية ${part.name}`} className={STEP}>−</button>
                        <span className="w-8 text-center text-sm font-bold nums">{formatNumber(quantity)}</span>
                        <button type="button" onClick={() => updateQuantity(part.id, quantity + 1)} disabled={quantity >= part.stock_quantity}
                          aria-label={`زيادة كمية ${part.name}`} className={`${STEP} disabled:opacity-40 disabled:cursor-not-allowed`}>+</button>
                      </div>
                      <span className="text-sm font-bold text-dal-dark nums">{formatPriceCompact(part.selling_price * quantity)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="p-5 border-t border-gray-200 space-y-4">
              <p className="flex items-center justify-between">
                <span className="text-sm font-semibold">إجمالي القيمة:</span>
                <span className="text-lg font-bold text-dal-dark nums">{formatPriceCompact(cartTotal)}</span>
              </p>
              <button type="button" onClick={onCheckout} className={`${STORE_PRIMARY} w-full`}>
                <CheckSquare className="w-4 h-4" aria-hidden="true" />
                إتمام الطلب الآن
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
