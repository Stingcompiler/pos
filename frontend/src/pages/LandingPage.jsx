import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle, AtSign, Camera, Car, CheckCircle, FolderOpen, Globe, Loader2, Mail, MapPin, MessageCircle, Package,
  Phone, Send, ThumbsUp,
} from 'lucide-react';
import api from '../api/axios';
import { getPublicSettings } from '../utils/publicSettings';
import { mediaUrl } from '../api/media';
import { useCart } from '../context/useCart';
import PartCard from '../components/shop/PartCard';
import StoreShell from '../components/shop/StoreShell';
import {
  STORE_CARD, STORE_INPUT, STORE_LABEL, STORE_PRIMARY, STORE_SECONDARY,
} from '../components/shop/storeStyles';
import Form, { FieldError } from '../components/Form';
import { formatNumber } from '../utils/numbers';

// أيقونات وسائل التواصل بحسب الاسم المخزّن من صفحة الإعدادات. أيقونات العلامات
// (فيسبوك، تويتر، انستغرام) غير موجودة في lucide الحالية، فلها بدائل معبّرة.
const CONTACT_ICONS = {
  Phone, Mail, MessageCircle, MapPin, Globe,
  Facebook: ThumbsUp,
  Twitter: AtSign,
  Instagram: Camera,
};

// الصفحة الرئيسية تعرض عيّنة؛ الكتالوج الكامل مقسّم إلى صفحات في /shop.
const PREVIEW_COUNT = 8;
const FEATURED_LIMIT = 12;
const TILES = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5';

function TileSkeletons({ tall = false }) {
  return (
    <div className={TILES} aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={`rounded-2xl bg-gray-200 ${tall ? 'h-64' : 'h-40'}`} />
      ))}
    </div>
  );
}

function Section({ id, title, hint, children, tinted = false }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-28 lg:scroll-mt-16 py-10 md:py-16 ${tinted ? 'bg-gray-50' : 'bg-white'}`}>
      <div className="max-w-7xl mx-auto px-4 lg:px-8">
        <div className="mb-6 md:mb-8 space-y-1">
          <h2 id={`${id}-title`} className="text-xl md:text-2xl font-bold text-dal-dark">{title}</h2>
          <p className="text-sm text-slate-600">{hint}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

/** بطاقة قسم أو سيارة: رابط إلى القائمة مصفّاة. */
function Tile({ to, image, icon, title, note }) {
  const Icon = icon;
  return (
    <Link to={to} className={`${STORE_CARD} overflow-hidden hover:border-primary-600 transition-colors`}>
      <span className={`${image ? 'h-28 md:h-36' : 'h-16 md:h-20'} bg-gray-100 flex items-center justify-center`}>
        {image
          ? <img src={mediaUrl(image)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
          : <Icon className="w-7 h-7 text-primary-600" aria-hidden="true" />}
      </span>
      <span className="block p-3 md:p-4">
        <span className="block text-sm md:text-base font-bold text-dal-dark">{title}</span>
        <span className="block mt-0.5 text-xs text-slate-600">{note}</span>
      </span>
    </Link>
  );
}

function ShowAll({ total, open, onToggle, label }) {
  if (total <= PREVIEW_COUNT) return null;
  return (
    <button type="button" onClick={onToggle} className={`${STORE_SECONDARY} mt-6`}>
      {open ? 'عرض أقل' : `عرض ${label} (${formatNumber(total)})`}
    </button>
  );
}

export default function LandingPage() {
  const { addToCart } = useCart();
  const { hash, key } = useLocation();
  const [cartOpen, setCartOpen] = useState(false);

  // ──── States ────
  const [settings, setSettings] = useState({
    site_name: 'اسبير',
    logo: '',
    hero_title: 'أفضل قطع الغيار لسيارتك',
    hero_subtitle: 'نوفر قطع غيار لكافة أنواع السيارات بدرجات جودة واضحة — أصلي وتجاري ومستعمل — وبأسعار منافسة.',
  });
  const [contacts, setContacts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [carModels, setCarModels] = useState([]);
  const [featuredParts, setFeaturedParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllCars, setShowAllCars] = useState(false);

  // ──── Contact Form States ────
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [formLoading, setFormLoading] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formError, setFormError] = useState('');

  // ──── Fetch Branding & Featured Products ────
  useEffect(() => {
    document.title = `${settings.site_name} — قطع غيار السيارات`;
  }, [settings.site_name]);

  // الطلبان معاً لا بالتتابع، والصفحة تُعرض فوراً بأقسام مؤقتة حتى تصل البيانات.
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getPublicSettings(),
      api.get('public/featured-parts/', { params: { limit: FEATURED_LIMIT } }),
    ]).then(([settingsResult, partsResult]) => {
      if (!active) return;
      if (settingsResult.status === 'fulfilled') {
        const data = settingsResult.value;
        if (data.settings) setSettings(data.settings);
        setContacts(data.contact_methods || []);
        setCategories(data.categories || []);
        setCarModels(data.car_models || []);
      }
      if (partsResult.status === 'fulfilled') setFeaturedParts(partsResult.value.data);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  // روابط الرأس (#contact…) من صفحة أخرى: القسم لا يوجد إلا بعد وصول البيانات.
  useEffect(() => {
    if (!loading && hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash, key, loading]);

  // ──── Form Submission ────
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormMsg('');
    setFormError('');

    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setFormError('الرجاء تعبئة جميع الحقول المطلوبة (*)');
      setFormLoading(false);
      return;
    }

    try {
      await api.post('public/contact/', form);
      setFormMsg('تم إرسال رسالتك بنجاح! سنتواصل معك في أقرب وقت ممكن.');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch {
      setFormError('فشل إرسال الرسالة، الرجاء التحقق من المدخلات والمحاولة لاحقاً.');
    } finally {
      setFormLoading(false);
    }
  };

  const setField = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const handleAdd = (part) => { addToCart(part); setCartOpen(true); };
  const visibleCategories = showAllCategories ? categories : categories.slice(0, PREVIEW_COUNT);
  const visibleCars = showAllCars ? carModels : carModels.slice(0, PREVIEW_COUNT);

  return (
    <StoreShell siteName={settings.site_name} logo={settings.logo} cartOpen={cartOpen} setCartOpen={setCartOpen}>
      <section className="bg-dal-dark text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 md:py-20 space-y-4">
          <h1 className="text-3xl md:text-5xl font-extrabold leading-tight max-w-3xl">{settings.hero_title}</h1>
          <p className="text-base md:text-lg text-surface-200 max-w-2xl leading-relaxed">{settings.hero_subtitle}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/shop" className={STORE_PRIMARY}>
              <Package className="w-4 h-4" aria-hidden="true" />
              تصفح القطع
            </Link>
            <Link to="#contact" className="inline-flex items-center h-11 px-5 rounded-xl border border-white/30 text-sm font-bold hover:bg-white/10">
              تواصل معنا
            </Link>
          </div>
        </div>
      </section>

      <Section id="categories" title="تسوق حسب القسم" hint="اختر القسم لترى قطعه المتوفرة.">
        {loading ? <TileSkeletons /> : categories.length === 0 ? (
          <p className="text-sm text-slate-600">لا توجد أقسام متوفرة حالياً.</p>
        ) : (
          <>
            <div className={TILES}>
              {visibleCategories.map((cat) => (
                <Tile key={cat.id} to={`/shop?category_id=${cat.id}`} image={cat.image} icon={FolderOpen}
                  title={cat.name} note={`${formatNumber(cat.parts_count || 0)} قطعة`} />
              ))}
            </div>
            <ShowAll total={categories.length} open={showAllCategories} label="كل الأقسام"
              onToggle={() => setShowAllCategories((value) => !value)} />
          </>
        )}
      </Section>

      <Section id="vehicles" title="تسوق حسب السيارة" hint="اختر سيارتك لترى القطع التي تناسبها." tinted>
        {loading ? <TileSkeletons /> : carModels.length === 0 ? (
          <p className="text-sm text-slate-600">لا توجد موديلات سيارات حالياً.</p>
        ) : (
          <>
            <div className={TILES}>
              {visibleCars.map((car) => (
                <Tile key={car.id} to={`/shop?car_model_id=${car.id}`} image={car.image} icon={Car}
                  title={`${car.brand} ${car.model_name}`} note={`${car.year_start} - ${car.year_end || 'الآن'}`} />
              ))}
            </div>
            <ShowAll total={carModels.length} open={showAllCars} label="كل السيارات"
              onToggle={() => setShowAllCars((value) => !value)} />
          </>
        )}
      </Section>

      <Section id="featured" title="قطع مميزة" hint="اختارها لك المحل.">
        {loading ? <TileSkeletons tall /> : featuredParts.length === 0 ? (
          <p className="text-sm text-slate-600">لا توجد قطع مميزة معروضة حالياً.</p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-5">
            {featuredParts.map((part) => <PartCard key={part.id} part={part} onAdd={handleAdd} />)}
          </ul>
        )}
        <Link to="/shop" className={`${STORE_SECONDARY} mt-6`}>تصفح كل القطع</Link>
      </Section>

      <Section id="contact" title="تواصل معنا" hint="اتصل بنا مباشرة أو اترك رسالة." tinted>
        <div className={`grid grid-cols-1 gap-6 ${contacts.length ? 'md:grid-cols-3' : 'max-w-3xl'}`}>
          {/* يُخفى القسم إن لم يضبط المحل وسائل تواصل، ويبقى نموذج الرسالة */}
          {contacts.length > 0 && (
            <ul className="space-y-3">
              {contacts.map((contact) => {
                const Icon = CONTACT_ICONS[contact.icon_name] || Phone;
                const external = contact.value.startsWith('http');
                return (
                  <li key={contact.id}>
                    <a href={external ? contact.value : `tel:${contact.value}`} target={external ? '_blank' : undefined} rel="noreferrer"
                      className={`${STORE_CARD} flex items-center gap-3 p-4 hover:border-primary-600 transition-colors`}>
                      <Icon className="w-5 h-5 shrink-0 text-primary-600" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-dal-dark">{contact.platform_name}</span>
                        <span className="block text-sm text-slate-600 truncate text-right" dir="ltr">{contact.value}</span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}

          <Form light onSubmit={handleFormSubmit} className={`${STORE_CARD} md:col-span-2 p-4 md:p-6 space-y-4`}>
            {formMsg && (
              <p role="status" className="flex items-center gap-2 p-3 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm">
                <CheckCircle className="w-5 h-5 shrink-0" aria-hidden="true" />{formMsg}
              </p>
            )}
            {formError && (
              <p role="alert" className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />{formError}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className={STORE_LABEL}>الاسم *</label>
                <input id="contact-name" type="text" required autoComplete="name" value={form.name} onChange={setField('name')} className={STORE_INPUT} />
                <FieldError field="contact-name" />
              </div>
              <div>
                <label htmlFor="contact-email" className={STORE_LABEL}>البريد الإلكتروني *</label>
                <input id="contact-email" type="email" required autoComplete="email" dir="ltr" value={form.email} onChange={setField('email')}
                  className={STORE_INPUT} placeholder="name@example.com" />
                <FieldError field="contact-email" />
              </div>
            </div>
            <div>
              <label htmlFor="contact-phone" className={STORE_LABEL}>رقم الهاتف (اختياري)</label>
              <input id="contact-phone" type="tel" autoComplete="tel" dir="ltr" value={form.phone} onChange={setField('phone')} className={STORE_INPUT} />
            </div>
            <div>
              <label htmlFor="contact-message" className={STORE_LABEL}>الرسالة *</label>
              <textarea id="contact-message" rows="4" required value={form.message} onChange={setField('message')}
                className={`${STORE_INPUT} h-auto py-2.5`} placeholder="نوع سيارتك وموديلها والقطعة المطلوبة" />
              <FieldError field="contact-message" />
            </div>
            <button type="submit" disabled={formLoading} className={`${STORE_PRIMARY} w-full sm:w-auto`}>
              {formLoading
                ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                : <Send className="w-4 h-4" aria-hidden="true" />}
              {formLoading ? 'جارٍ الإرسال…' : 'إرسال الرسالة'}
            </button>
          </Form>
        </div>
      </Section>
    </StoreShell>
  );
}
