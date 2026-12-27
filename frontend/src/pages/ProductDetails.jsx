import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle, Loader2, MessageSquare, ShoppingCart, Wrench } from 'lucide-react';
import api from '../api/axios';
import { mediaUrl } from '../api/media';
import { useCart } from '../context/useCart';
import { formatPriceCompact } from '../utils/currency';
import { shopWhatsAppLink } from '../utils/phone';
import { getPublicSettings } from '../utils/publicSettings';
import StoreShell from '../components/shop/StoreShell';
import { STORE_BADGE, STORE_CARD, STORE_PRIMARY, STORE_SECONDARY } from '../components/shop/storeStyles';
import { formatNumber } from '../utils/numbers';

const STEP = 'w-11 h-11 rounded-lg text-lg font-bold text-dal-dark hover:bg-gray-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed';

export default function ProductDetails() {
  const { id } = useParams();
  const { cart, addToCart } = useCart();

  const [quantity, setQuantity] = useState(1);
  const [addedCount, setAddedCount] = useState(0);
  const [part, setPart] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [settings, setSettings] = useState({ site_name: 'اسبير', logo: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const siteName = settings.site_name;

  // useCallback يربط الجلب بمعرّف القطعة فقط بدل إعادة إنشاء الدالة كل تصيير.
  const fetchPart = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPart((await api.get(`public/parts/${id}/`)).data);
    } catch (err) {
      setError(err.response?.status === 404
        ? 'هذه القطعة لم تعد معروضة في المتجر.'
        : 'تعذّر تحميل القطعة. تحقق من الاتصال ثم أعد المحاولة.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPart();
  }, [fetchPart]);

  // تعذّر الإعدادات لا يحجب القطعة: ينقص الاسم والواتساب فقط.
  useEffect(() => {
    let active = true;
    getPublicSettings().then((data) => {
      if (!active) return;
      if (data.settings) setSettings(data.settings);
      setContacts(data.contact_methods || []);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (part) document.title = `${part.name} | ${siteName}`;
  }, [part, siteName]);

  const shell = (children) => (
    <StoreShell siteName={siteName} logo={settings.logo} cartOpen={cartOpen} setCartOpen={setCartOpen}>{children}</StoreShell>
  );

  if (loading) {
    return shell(
      <div className="py-32 flex justify-center">
        <Loader2 className="w-8 h-8 text-primary-600 animate-spin" aria-label="جارٍ تحميل القطعة" />
      </div>,
    );
  }

  if (error || !part) {
    return shell(
      <div role="alert" className="max-w-md mx-auto px-4 py-24 flex flex-col items-center gap-4 text-center">
        <AlertTriangle className="w-8 h-8 text-warn-600" aria-hidden="true" />
        <p className="font-bold text-dal-dark">{error}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={fetchPart} className={STORE_SECONDARY}>إعادة المحاولة</button>
          <Link to="/shop" className={STORE_PRIMARY}>تصفح القطع</Link>
        </div>
      </div>,
    );
  }

  const price = formatPriceCompact(part.selling_price);
  const whatsappUrl = shopWhatsAppLink(contacts, `مرحباً ${siteName}، أود الاستفسار عن قطعة الغيار المعروضة في موقعكم:
الاسم: ${part.name}
السعر: ${price}
الرابط: ${window.location.href}`);

  // ──── السلة: الكمية المسموحة = المخزون ناقص ما في السلة أصلاً ────
  const inStock = part.stock_quantity > 0;
  const inCart = cart.find((item) => item.part.id === part.id)?.quantity || 0;
  const available = Math.max(part.stock_quantity - inCart, 0);
  const chosen = Math.min(quantity, Math.max(available, 1));
  const handleAdd = () => {
    if (available <= 0) return;
    for (let i = 0; i < chosen; i += 1) addToCart(part);
    setAddedCount(chosen);
    setQuantity(1);
  };
  const buyBox = (
    <div className="space-y-3">
      {inStock ? (
        <div className="flex items-center gap-3">
          <div role="group" aria-label="الكمية" className="flex items-center border border-gray-300 rounded-xl">
            <button type="button" aria-label="تقليل الكمية" disabled={chosen <= 1} onClick={() => setQuantity(chosen - 1)} className={STEP}>−</button>
            <span aria-live="polite" className="w-8 text-center font-bold text-dal-dark nums">{chosen}</span>
            <button type="button" aria-label="زيادة الكمية" disabled={chosen >= available} onClick={() => setQuantity(chosen + 1)} className={STEP}>+</button>
          </div>
          <button type="button" onClick={handleAdd} disabled={available <= 0} className={`${STORE_PRIMARY} flex-1`}>
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            أضف إلى السلة
          </button>
        </div>
      ) : (
        <p className="text-sm text-danger-600 font-semibold">غير متوفرة حالياً؛ تواصل معنا لمعرفة موعد التوفر.</p>
      )}
      {inStock && available <= 0 && (
        <p className="text-sm text-warn-600">أضفتَ كل الكمية المتوفرة ({inCart}) إلى السلة.</p>
      )}
      {inCart > 0 && (
        <div role="status" className="flex items-center justify-between gap-3 text-sm text-ok-600">
          <span>{addedCount > 0 ? `أُضيفت ${formatNumber(addedCount)} إلى السلة. ` : ''}في السلة: {formatNumber(inCart)}</span>
          <button type="button" onClick={() => setCartOpen(true)} className="min-h-11 font-bold text-primary-700 underline cursor-pointer">
            عرض السلة وإتمام الطلب
          </button>
        </div>
      )}
      {whatsappUrl && (
        <a href={whatsappUrl} target="_blank" rel="noreferrer" className={`${STORE_SECONDARY} w-full`}>
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          اطلب عبر الواتساب
        </a>
      )}
    </div>
  );

  const facts = [
    ['رقم القطعة', part.part_number, true],
    ['الماركة / المصنّع', part.brand],
    ['درجة الجودة', part.quality_grade_display],
    ['القسم', part.category?.name],
  ].filter(([, value]) => value);
  const cars = part.compatible_cars || [];

  return shell(
    <>
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-4 md:py-8">
        <Link to="/shop" className="inline-flex items-center gap-1.5 h-11 text-sm font-semibold text-primary-700 hover:underline">
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          كل القطع
        </Link>
        <div className="mt-2 grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-start">
          <div className="lg:col-span-2 space-y-4 lg:space-y-6">
            <div className={`${STORE_CARD} overflow-hidden`}>
              <div className={`${part.image ? 'h-64 md:h-96' : 'h-28 md:h-48'} bg-gray-100 flex flex-col items-center justify-center gap-2`}>
                {part.image ? (
                  <img src={mediaUrl(part.image)} alt={part.name} className="w-full h-full object-contain p-4" />
                ) : (
                  <>
                    <Wrench className="w-8 h-8 text-slate-600" aria-hidden="true" />
                    <span className="text-sm text-slate-600">لا تتوفر صورة لهذه القطعة</span>
                  </>
                )}
              </div>
              <div className="p-4 md:p-6 space-y-4">
                <div className="space-y-2">
                  {part.is_featured && <span className={STORE_BADGE}>منتج مميز</span>}
                  <h1 className="text-xl md:text-2xl font-bold text-dal-dark">{part.name}</h1>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="text-2xl font-bold text-dal-dark nums">{price}</span>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${inStock ? 'text-ok-600' : 'text-danger-600'}`}>
                      {inStock ? <CheckCircle className="w-4 h-4" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4" aria-hidden="true" />}
                      {inStock ? 'متوفر في المخزن' : 'غير متوفر حالياً'}
                    </span>
                  </p>
                </div>
                <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  {facts.map(([label, value, code]) => (
                    <div key={label}>
                      <dt className="text-slate-600">{label}</dt>
                      <dd className={`font-semibold text-dal-dark ${code ? 'font-mono text-right' : ''}`} dir={code ? 'ltr' : undefined}>{value}</dd>
                    </div>
                  ))}
                </dl>
                {part.description && (
                  <div>
                    <h2 className="font-bold text-dal-dark mb-1">الوصف</h2>
                    <p className="text-sm md:text-base text-slate-700 leading-relaxed whitespace-pre-line">{part.description}</p>
                  </div>
                )}
              </div>
            </div>

            <section className={`${STORE_CARD} p-4 md:p-6`} aria-labelledby="fits-title">
              <h2 id="fits-title" className="font-bold text-dal-dark mb-3">السيارات التي تناسبها</h2>
              {cars.length > 0 ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y divide-gray-200 sm:divide-y-0">
                  {cars.map((car) => (
                    <li key={car.id} className="py-2 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold text-dal-dark">{car.brand} {car.model_name}</span>
                      <span className="text-slate-600 nums">{car.year_start} - {car.year_end || 'الآن'}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-600">لم تُسجَّل سيارات لهذه القطعة؛ تأكد من ملاءمتها قبل الطلب.</p>
              )}
            </section>
          </div>

          <aside className={`hidden lg:block ${STORE_CARD} p-6 sticky top-24 space-y-4`} aria-label="الشراء">
            <p className="text-2xl font-bold text-dal-dark nums">{price}</p>
            {buyBox}
          </aside>
        </div>
      </main>

      {/* sticky لا fixed: يبقى في أسفل الشاشة دون أن يغطي آخر المحتوى أو التذييل. */}
      <div className="lg:hidden sticky bottom-0 z-30 bg-white border-t border-gray-200 px-4 py-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        {buyBox}
      </div>
    </>,
  );
}
