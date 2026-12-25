import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCart } from '../context/useCart';
import {
  ArrowRight, MessageSquare, Wrench, Shield, CheckCircle,
  AlertTriangle, Layers, MapPin, Hash, Loader2, ShoppingCart
} from 'lucide-react';
import api from '../api/axios';
import { mediaUrl } from '../api/media';

// روابط الصور تُبنى مركزياً من مساعد الميديا الموحّد (بدون أي نطاق مكتوب).
const getImageUrl = mediaUrl;

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cart, addToCart } = useCart();

  // ──── States ────
  const [quantity, setQuantity] = useState(1);
  const [addedCount, setAddedCount] = useState(0);
  const [part, setPart] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [siteName, setSiteName] = useState('اسبير');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // useCallback يربط الجلب بمعرّف القطعة فقط بدل إعادة إنشاء الدالة كل تصيير.
  const fetchProductDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // 1. Fetch part detail
      const partRes = await api.get(`public/parts/${id}/`);
      setPart(partRes.data);

      // 2. Fetch site settings for contact numbers
      const settingsRes = await api.get('public/settings/');
      if (settingsRes.data.settings) {
        setSiteName(settingsRes.data.settings.site_name);
      }
      if (settingsRes.data.contact_methods) {
        setContacts(settingsRes.data.contact_methods);
      }
    } catch (err) {
      console.error(err);
      setError('عذراً، لم نتمكن من العثور على قطعة الغيار المطلوبة أو حدث خطأ في الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProductDetails();
  }, [fetchProductDetails]);

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val) + ' ج.س';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-950 text-surface-200">
        <Loader2 className="w-10 h-10 text-primary-500 animate-spin mb-4" />
        <p className="text-sm font-semibold text-surface-400">جاري تحميل تفاصيل قطعة الغيار...</p>
      </div>
    );
  }

  if (error || !part) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-950 text-surface-200 px-4">
        <div className="glass-card p-8 max-w-md text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-warning-400 mx-auto" />
          <h2 className="text-lg font-bold text-white">خطأ في التحميل</h2>
          <p className="text-xs text-surface-400 leading-relaxed">{error || 'حدث خطأ غير متوقع'}</p>
          <button
            onClick={() => navigate('/')}
            className="w-full h-10 rounded-xl gradient-primary text-white font-semibold hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            العودة للصفحة الرئيسية
          </button>
        </div>
      </div>
    );
  }

  // ──── Smart WhatsApp Number Extraction & Message Prefilling ────
  const whatsappContact = contacts.find((contact) => {
    const platform = (contact.platform_name || '').toLowerCase();
    const icon = (contact.icon_name || '').toLowerCase();
    const value = contact.value || '';
    return platform.includes('whatsapp') || icon.includes('whatsapp') || value.includes('wa.me');
  });
  // Extracted plain digits. Fallback to common country code if not defined
  const rawNumber = whatsappContact ? whatsappContact.value.replace(/[^0-9]/g, '') : '249912345678';
  const partUrl = window.location.href;
  const messageText = `مرحباً ${siteName}، أود الاستفسار عن قطعة الغيار المعروضة في موقعكم:
الاسم: ${part.name}
السعر: ${formatCurrency(part.selling_price)}
الرابط: ${partUrl}`;
  const whatsappUrl = `https://wa.me/${rawNumber}?text=${encodeURIComponent(messageText)}`;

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
          <div role="group" aria-label="الكمية" className="flex items-center gap-1 border border-white/10 rounded-xl p-1">
            <button type="button" aria-label="تقليل الكمية" disabled={chosen <= 1}
              onClick={() => setQuantity(chosen - 1)}
              className="w-9 h-9 rounded-lg hover:bg-white/10 disabled:opacity-40 text-white cursor-pointer">−</button>
            <span aria-live="polite" className="w-8 text-center font-bold text-white nums">{chosen}</span>
            <button type="button" aria-label="زيادة الكمية" disabled={chosen >= available}
              onClick={() => setQuantity(chosen + 1)}
              className="w-9 h-9 rounded-lg hover:bg-white/10 disabled:opacity-40 text-white cursor-pointer">+</button>
          </div>
          <button type="button" onClick={handleAdd} disabled={available <= 0}
            className="flex-1 h-11 rounded-xl bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer">
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            أضف إلى السلة
          </button>
        </div>
      ) : (
        <p className="text-xs text-danger-400 font-semibold">غير متوفرة حالياً؛ تواصل معنا لمعرفة موعد التوفر.</p>
      )}
      {inStock && available <= 0 && (
        <p className="text-xs text-warning-400">أضفتَ كل الكمية المتوفرة ({inCart}) إلى السلة.</p>
      )}
      {inCart > 0 && (
        <div role="status" className="flex items-center justify-between gap-3 text-xs text-success-400">
          <span>{addedCount > 0 ? `أُضيفت ${addedCount} إلى السلة. ` : ''}في السلة: {inCart}</span>
          <button type="button" onClick={() => navigate('/shop?cart=1')} className="font-bold text-primary-400 underline cursor-pointer">
            عرض السلة وإتمام الطلب
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-950 text-surface-200 select-none pb-56 lg:pb-12 relative overflow-hidden font-sans" dir="rtl">
      {/* Background radial overlays */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-primary-600/5 blur-[120px]" />
        <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-accent-500/4 blur-[140px]" />
      </div>

      {/* ──── Header bar ──── */}
      <header className="sticky top-0 z-40 bg-surface-950/80 backdrop-blur-md border-b border-white/5 py-4 w-full">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 flex items-center justify-between">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-semibold hover:bg-white/10 transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            العودة للمعرض
          </button>
          <span className="font-bold text-white text-sm tracking-tight">{siteName}</span>
        </div>
      </header>

      {/* ──── Main Content Layout ──── */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Columns 1 & 2: Large image + Info + Specs + Compatibility */}
          <div className="lg:col-span-2 space-y-6">
            {/* Part Image container */}
            <div className="glass-card overflow-hidden bg-gradient-to-br from-surface-900 to-surface-950 border border-white/5 h-[320px] md:h-[420px] w-full flex items-center justify-center relative">
              {part.image ? (
                <img src={getImageUrl(part.image)} alt={part.name} className="w-full h-full object-contain p-4" />
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <Wrench className="w-16 h-16 text-surface-800 opacity-30 animate-pulse" />
                  <span className="text-xs text-surface-400 italic">لا تتوفر صورة لهذه القطعة حالياً</span>
                </div>
              )}
              {part.is_featured && (
                <span className="absolute top-4 right-4 px-3 py-1 rounded-xl bg-accent-500/20 text-accent-400 text-xs font-bold border border-accent-500/30">
                  منتج مميز
                </span>
              )}
            </div>

            {/* General Info block */}
            <div className="glass-card p-6 md:p-8 space-y-4">
              <div>
                <h1 className="text-xl md:text-2xl font-black text-white">{part.name}</h1>
              </div>

              <div className="flex items-center gap-4">
                <span className="text-2xl font-black text-accent-400">{formatCurrency(part.selling_price)}</span>
                {part.stock_quantity > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-success-500/10 border border-success-500/20 text-success-400 text-xs font-semibold">
                    <CheckCircle className="w-3.5 h-3.5" />
                    متوفر في المخزن
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-danger-500/10 border border-danger-500/20 text-danger-400 text-xs font-semibold animate-pulse">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    غير متوفر حالياً
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                {part.part_number && (
                  <div><dt className="text-surface-400">رقم القطعة</dt><dd dir="ltr" className="font-mono text-white text-right">{part.part_number}</dd></div>
                )}
                {part.brand && (
                  <div><dt className="text-surface-400">الماركة / المصنّع</dt><dd className="text-white">{part.brand}</dd></div>
                )}
                {part.quality_grade_display && (
                  <div><dt className="text-surface-400">درجة الجودة</dt><dd className="text-white">{part.quality_grade_display}</dd></div>
                )}
              </dl>

              {part.description ? (
                <div className="pt-2">
                  <h3 className="text-sm font-bold text-white mb-2">الوصف والمواصفات:</h3>
                  <p className="text-xs md:text-sm text-surface-400 leading-relaxed whitespace-pre-line bg-surface-950/30 p-4 rounded-xl border border-white/3">
                    {part.description}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-surface-400 italic">لا توجد تفاصيل إضافية مسجلة لهذه القطعة.</p>
              )}
            </div>

            {/* Specifications Box */}
            <div className="glass-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-white border-b border-white/5 pb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary-400" />
                المواصفات الفنية
              </h3>

              <div className="grid grid-cols-1 gap-4 text-xs">
                {part.category && (
                  <div className="col-span-full flex items-center gap-4 p-4 rounded-xl bg-surface-950/30 border border-white/3">
                    {part.category.image ? (
                      <img src={getImageUrl(part.category.image)} alt={part.category.name} className="w-12 h-12 rounded-lg object-cover border border-white/5" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-surface-900 flex items-center justify-center border border-white/5">
                        <Layers className="w-6 h-6 text-surface-400" />
                      </div>
                    )}
                    <div>
                      <span className="text-[10px] text-surface-400 block">فئة قطعة الغيار</span>
                      <span className="text-white font-bold text-sm block mt-0.5">{part.category.name}</span>
                      {part.category.description && (
                        <p className="text-[10px] text-surface-450 leading-relaxed mt-1">{part.category.description}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Compatibility Section ("السيارات المتوافقة") */}
            <div className="glass-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-white border-b border-white/5 pb-3">سيارات متوافقة مع القطعة</h3>

              {part.compatible_cars && part.compatible_cars.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {part.compatible_cars.map((car) => (
                    <div key={car.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-950/30 border border-white/3 hover:border-warning-500/10 transition-all">
                      {car.image ? (
                        <img src={getImageUrl(car.image)} alt={car.brand} className="w-12 h-12 rounded-lg object-cover border border-white/5 flex-shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-surface-900 border border-white/5 flex items-center justify-center flex-shrink-0">
                          <Wrench className="w-5 h-5 text-surface-700" />
                        </div>
                      )}
                      <div className="overflow-hidden">
                        <span className="font-extrabold text-white text-xs block truncate">{car.brand} {car.model_name}</span>
                        <span className="text-[10px] text-surface-450 font-mono block mt-0.5">سنوات الموديل: {car.year_start} - {car.year_end || 'الآن'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-surface-400 italic">لا توجد سيارات متوافقة مسجلة لهذه القطعة حالياً.</p>
              )}
            </div>
          </div>

          {/* Column 3: Sticky details sidebar (desktop) */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="glass-card p-6 sticky top-24 space-y-6">
              <div className="space-y-2">
                <span className="text-xs text-surface-400 block">السعر</span>
                <span className="text-3xl font-black text-accent-400 block">{formatCurrency(part.selling_price)}</span>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/5 text-xs text-surface-400">
                {part.quality_grade_display && (
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-primary-400 flex-shrink-0" aria-hidden="true" />
                    <span>درجة الجودة: {part.quality_grade_display}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-primary-400 flex-shrink-0" />
                  <span>دعم فني واستشارة ملائمة قبل الشراء</span>
                </div>
              </div>

              {buyBox}

              {/* واتساب: خيار آخر للطلب */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 h-12 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold transition-all shadow-lg shadow-emerald-600/25 cursor-pointer text-sm"
              >
                <MessageSquare className="w-5 h-5" />
                اطلب عبر الواتساب
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* ──── Fixed-Bottom CTA Panel for Mobile screens ──── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-950/95 backdrop-blur-md border-t border-white/5 px-4 py-3 space-y-3 animate-slide-up">
        {buyBox}
        <div className="flex items-center justify-between gap-4">
        <div className="flex-shrink-0">
          <span className="text-[10px] text-surface-400 block">السعر</span>
          <span className="text-base font-black text-accent-400">{formatCurrency(part.selling_price)}</span>
        </div>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold transition-all text-xs cursor-pointer shadow-md"
        >
          <MessageSquare className="w-4 h-4" />
          اطلب بالواتساب
        </a>
        </div>
      </div>
    </div>
  );
}
