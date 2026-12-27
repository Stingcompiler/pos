import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronDown, ChevronUp, Loader2, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/useCart';
import { apiErrorMessage } from '../utils/api';
import { getPublicSettings } from '../utils/publicSettings';
import PartCard from '../components/shop/PartCard';
import StoreShell from '../components/shop/StoreShell';
import { STORE_CARD, STORE_INPUT, STORE_LABEL, STORE_SECONDARY } from '../components/shop/storeStyles';
import { formatNumber } from '../utils/numbers';

/** قائمة قطع المتجر: البحث في الرأس دائماً، والتصفية بالقسم والسيارة بجانب النتائج. */
export default function FilterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart } = useCart();
  // ?cart=1 يفتح السلة مباشرة.
  const [cartOpen, setCartOpen] = useState(() => searchParams.get('cart') === '1');

  const [settings, setSettings] = useState({ site_name: 'اسبير', logo: '' });
  const [categories, setCategories] = useState([]);
  const [carModels, setCarModels] = useState([]);
  const [metadataError, setMetadataError] = useState('');

  const [parts, setParts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [nextPage, setNextPage] = useState(null);
  const [partsLoading, setPartsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [partsError, setPartsError] = useState('');

  // الفلاتر تبدأ من رابط الصفحة: روابط الأقسام، والبحث من رأس الصفحات الأخرى، والرجوع من منتج.
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('category_id') || '');
  const [selectedCarModel, setSelectedCarModel] = useState(() => searchParams.get('car_model_id') || '');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  // رقم آخر طلب: ردّ بحث قديم يصل متأخراً لا يكتب فوق نتائج البحث الحالي.
  const requestId = useRef(0);

  useEffect(() => {
    document.title = `تصفح القطع | ${settings.site_name}`;
  }, [settings.site_name]);

  // تعذّر الأقسام لا يحجب القطع: البحث يعمل بدونها.
  const fetchMetadata = useCallback(async () => {
    setMetadataError('');
    try {
      const data = await getPublicSettings();
      if (data.settings) setSettings(data.settings);
      setCategories(data.categories || []);
      setCarModels(data.car_models || []);
    } catch (err) {
      setMetadataError(apiErrorMessage(err, 'تعذّر تحميل الأقسام والسيارات.'));
    }
  }, []);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  const buildParams = useCallback((page) => {
    const params = { page };
    if (selectedCategory) params.category_id = selectedCategory;
    if (selectedCarModel) params.car_model_id = selectedCarModel;
    if (searchQuery.trim()) params.search = searchQuery.trim();
    return params;
  }, [selectedCategory, selectedCarModel, searchQuery]);

  // ──── Fetch Parts on Filter / Search Change (الصفحة الأولى) ────
  const fetchFirstPage = useCallback(async () => {
    const current = ++requestId.current;
    setPartsLoading(true);
    setPartsError('');
    try {
      const res = await api.get('public/parts/', { params: buildParams(1) });
      if (current !== requestId.current) return;
      setParts(res.data.results);
      setTotalCount(res.data.count);
      setNextPage(res.data.next ? 2 : null);
    } catch (err) {
      if (current !== requestId.current) return;
      // فشل التحميل ليس «لا توجد نتائج»: الزائر يحتاج أن يعرف ويعيد المحاولة.
      setPartsError(apiErrorMessage(err, 'تعذّر تحميل المنتجات.'));
    } finally {
      if (current === requestId.current) setPartsLoading(false);
    }
  }, [buildParams]);

  // الطلب بعد توقف الكتابة لا مع كل حرف.
  useEffect(() => {
    const timer = setTimeout(fetchFirstPage, 300);
    return () => clearTimeout(timer);
  }, [fetchFirstPage]);

  // الرابط يتبع الفلاتر (للمشاركة والرجوع). أثر مستقل: setSearchParams تتغير هويتها
  // مع كل تغيير للرابط، ولو كانت مع الطلب لأُرسل كل بحث مرتين.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = {};
      if (selectedCategory) next.category_id = selectedCategory;
      if (selectedCarModel) next.car_model_id = selectedCarModel;
      if (searchQuery.trim()) next.search = searchQuery.trim();
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [selectedCategory, selectedCarModel, searchQuery, setSearchParams]);

  const loadMore = async () => {
    if (!nextPage || loadingMore) return;
    const current = requestId.current;
    setLoadingMore(true);
    try {
      const res = await api.get('public/parts/', { params: buildParams(nextPage) });
      if (current !== requestId.current) return;
      setParts((prev) => [...prev, ...res.data.results]);
      setNextPage(res.data.next ? nextPage + 1 : null);
    } catch (err) {
      setPartsError(apiErrorMessage(err, 'تعذّر تحميل المزيد من المنتجات.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const clearFilters = () => {
    setSelectedCategory('');
    setSelectedCarModel('');
    setSearchQuery('');
  };
  const handleAdd = (part) => { addToCart(part); setCartOpen(true); };

  const filterCount = [selectedCategory, selectedCarModel].filter(Boolean).length;
  const retry = (onClick) => (
    <button type="button" onClick={onClick} className={STORE_SECONDARY}>
      <RefreshCw className="w-4 h-4" aria-hidden="true" />
      إعادة المحاولة
    </button>
  );

  return (
    <StoreShell siteName={settings.site_name} logo={settings.logo} search={searchQuery} onSearch={setSearchQuery}
      cartOpen={cartOpen} setCartOpen={setCartOpen}>
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-4 md:py-8">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-lg md:text-2xl font-bold text-dal-dark">قطع الغيار</h1>
            <p role="status" className="text-sm text-slate-600">
              {partsLoading ? 'جارٍ البحث…' : partsError && parts.length === 0 ? '' : `${formatNumber(totalCount)} قطعة`}
            </p>
          </div>
          <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="shop-filters"
            className={`${STORE_SECONDARY} lg:hidden`}>
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            تصفية{filterCount > 0 && ` (${formatNumber(filterCount)})`}
            {filtersOpen ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6 items-start">
          <section id="shop-filters" aria-label="تصفية النتائج" className={`${filtersOpen ? 'block' : 'hidden'} lg:block ${STORE_CARD} p-4 space-y-4`}>
            <div>
              <label htmlFor="shop-category" className={STORE_LABEL}>القسم</label>
              <select id="shop-category" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className={STORE_INPUT}>
                <option value="">كل الأقسام</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name} ({cat.parts_count || 0})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="shop-car" className={STORE_LABEL}>السيارة</label>
              <select id="shop-car" value={selectedCarModel} onChange={(e) => setSelectedCarModel(e.target.value)} className={STORE_INPUT}>
                <option value="">كل السيارات</option>
                {carModels.map((car) => (
                  <option key={car.id} value={car.id}>
                    {car.brand} {car.model_name} ({car.year_start}-{car.year_end || 'الآن'})
                  </option>
                ))}
              </select>
            </div>
            {metadataError && (
              <div role="alert" className="space-y-2 text-sm text-danger-600">
                <p>{metadataError}</p>
                {retry(fetchMetadata)}
              </div>
            )}
            {(filterCount > 0 || searchQuery) && (
              <button type="button" onClick={clearFilters} className={`${STORE_SECONDARY} w-full`}>
                <X className="w-4 h-4" aria-hidden="true" />
                مسح البحث والتصفية
              </button>
            )}
          </section>

          <section aria-label="النتائج" aria-busy={partsLoading} className="lg:col-span-3 space-y-6">
            {partsLoading && parts.length === 0 ? (
              <div className={`${STORE_CARD} py-20 flex justify-center`}>
                <Loader2 className="w-8 h-8 text-primary-600 animate-spin" aria-label="جارٍ التحميل" />
              </div>
            ) : partsError && parts.length === 0 ? (
              <div role="alert" className={`${STORE_CARD} py-16 px-6 flex flex-col items-center gap-4 text-center`}>
                <AlertTriangle className="w-8 h-8 text-warn-600" aria-hidden="true" />
                <p className="text-sm font-bold text-dal-dark">{partsError}</p>
                {retry(fetchFirstPage)}
              </div>
            ) : parts.length === 0 ? (
              <div className={`${STORE_CARD} py-16 px-6 flex flex-col items-center gap-3 text-center`}>
                <h2 className="font-bold text-dal-dark">لا توجد قطع مطابقة لبحثك</h2>
                <p className="text-sm text-slate-600 max-w-sm">جرّب اسماً آخر أو رقم القطعة، أو تواصل معنا لنبحث عنها لك.</p>
                <button type="button" onClick={clearFilters} className={STORE_SECONDARY}>عرض كل القطع</button>
              </div>
            ) : (
              <ul className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-5 ${partsLoading ? 'opacity-60' : ''}`}>
                {parts.map((part) => <PartCard key={part.id} part={part} onAdd={handleAdd} />)}
              </ul>
            )}

            {!partsLoading && parts.length > 0 && (nextPage || partsError) && (
              <div className="flex flex-col items-center gap-2">
                {partsError && <p role="alert" className="text-sm text-danger-600">{partsError}</p>}
                {nextPage && (
                  <button type="button" onClick={loadMore} disabled={loadingMore} className={STORE_SECONDARY}>
                    {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    تحميل المزيد ({formatNumber(parts.length)} من {formatNumber(totalCount)})
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </StoreShell>
  );
}
