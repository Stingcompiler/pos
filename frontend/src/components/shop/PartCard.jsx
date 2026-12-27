import { Link } from 'react-router-dom';
import { ShoppingCart, Wrench } from 'lucide-react';
import { mediaUrl } from '../../api/media';
import { formatPriceCompact } from '../../utils/currency';
import { STORE_BADGE, STORE_CARD, STORE_PRIMARY } from './storeStyles';
import { formatNumber } from '../../utils/numbers';

const CARS_SHOWN = 2;

/**
 * بطاقة قطعة في المتجر (الرئيسية والقائمة). على الهاتف أفقية: الصورة بجانب البيانات،
 * فتظهر أكثر من قطعة في الشاشة.
 */
export default function PartCard({ part, onAdd }) {
  const soldOut = part.stock_quantity <= 0;
  const cars = part.compatible_cars || [];
  const facts = [part.brand, part.category?.name].filter(Boolean).join(' · ');

  return (
    <li className={`${STORE_CARD} overflow-hidden flex sm:flex-col hover:border-primary-600 transition-colors`}>
      {/* هدف لمس كبير للقطعة نفسها؛ رابط الاسم يكفي للوحة المفاتيح وقارئ الشاشة. */}
      <Link to={`/product/${part.id}`} tabIndex={-1} aria-hidden="true" className="w-28 sm:w-full sm:h-40 shrink-0 bg-gray-100 flex items-center justify-center">
        {part.image
          ? <img src={mediaUrl(part.image)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
          : <Wrench className="w-8 h-8 text-gray-450" aria-hidden="true" />}
      </Link>
      <div className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col gap-1.5">
        <h3 className="font-bold text-dal-dark leading-snug">
          <Link to={`/product/${part.id}`} className="hover:text-primary-700">{part.name}</Link>
        </h3>
        <p className="text-xs text-slate-600">
          <span className="font-mono" dir="ltr">{part.part_number}</span>
          {facts && ` · ${facts}`}
        </p>
        {part.quality_grade_display && <p><span className={STORE_BADGE}>{part.quality_grade_display}</span></p>}
        <p className="text-xs text-slate-600">
          {cars.length > 0
            ? `تناسب: ${cars.slice(0, CARS_SHOWN).map((car) => `${car.brand} ${car.model_name}`).join('، ')}${
              cars.length > CARS_SHOWN ? ` و${formatNumber(cars.length - CARS_SHOWN)} غيرها` : ''}`
            : 'قطعة عامة — تحقق من المواصفات'}
        </p>
        <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-dal-dark nums whitespace-nowrap">{formatPriceCompact(part.selling_price)}</span>
          {soldOut ? (
            <span className="h-11 flex items-center text-sm font-semibold text-danger-600">غير متوفر حالياً</span>
          ) : (
            <button type="button" onClick={() => onAdd(part)} aria-label={`أضف ${part.name} إلى السلة`} className={`${STORE_PRIMARY} px-4`}>
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              أضف
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
