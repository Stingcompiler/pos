import { useCallback, useLayoutEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingCart, X } from 'lucide-react';
import { mediaUrl } from '../../api/media';
import { useCart } from '../../context/useCart';
import BrandMark from '../BrandMark';
import CartDrawer from './CartDrawer';
import CheckoutModal from './CheckoutModal';
import { formatNumber } from '../../utils/numbers';

const HEADER_BTN = 'relative w-11 h-11 shrink-0 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer';

function Brand({ siteName, logo }) {
  return (
    <>
      {logo
        ? <img src={mediaUrl(logo)} alt="" className="w-9 h-9 rounded-xl object-contain" />
        : <BrandMark className="w-9 h-9 rounded-xl ring-1 ring-white/10" />}
      <span className="font-bold text-white text-lg truncate">{siteName}</span>
    </>
  );
}

/**
 * إطار المتجر العام: رأس وبحث وسلة وتذييل واحدة للصفحة الرئيسية والقائمة وصفحة المنتج.
 *
 * البحث ظاهر دائماً. صفحة القائمة تمرّر `search`/`onSearch` فتتحدث النتائج مع الكتابة،
 * وغيرها ينتقل إلى القائمة بالكلمة عند الإرسال.
 */
export default function StoreShell({ siteName, logo, search, onSearch, cartOpen, setCartOpen, children }) {
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();
  const { cartCount } = useCart();
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const live = Boolean(onSearch);
  const closeCart = useCallback(() => setCartOpen(false), [setCartOpen]);

  // الانتقال من منتصف الرئيسية إلى منتج يبدأ من أعلى صفحته.
  useLayoutEffect(() => {
    if (!hash) document.documentElement.scrollTop = 0;
  }, [pathname, hash]);

  // «/» هي متجر المحل، وفي نسخة العرض صفحة تسويق؛ /store هو المتجر في الحالتين.
  const home = pathname === '/' ? '/' : '/store';
  const links = [
    { to: home, label: 'الرئيسية' },
    { to: '/shop', label: 'تصفح القطع' },
    { to: `${home}#categories`, label: 'الأقسام' },
    { to: `${home}#vehicles`, label: 'السيارات' },
    { to: `${home}#contact`, label: 'تواصل معنا' },
  ];

  const submitSearch = (event) => {
    event.preventDefault();
    event.currentTarget.querySelector('input')?.blur(); // يُغلق لوحة مفاتيح الهاتف
    if (live) return;
    const query = draft.trim();
    navigate(query ? `/shop?search=${encodeURIComponent(query)}` : '/shop');
  };

  const nav = (linkClass) => links.map(({ to, label }) => (
    <Link key={to} to={to} onClick={() => setMenuOpen(false)} aria-current={to === pathname && !hash ? 'page' : undefined}
      className={`${linkClass} text-sm font-semibold ${to === pathname && !hash ? 'text-white' : 'text-surface-200 hover:text-white'}`}>
      {label}
    </Link>
  ));

  return (
    <div className="min-h-screen scheme-light bg-gray-50 text-slate-800 font-sans flex flex-col" dir="rtl">
      <header className="sticky top-0 z-40 bg-dal-dark">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 lg:gap-x-6">
          <Link to={home} className="flex items-center gap-2.5 min-w-0 me-auto lg:me-0 h-11">
            <Brand siteName={siteName} logo={logo} />
          </Link>
          <nav aria-label="صفحات المتجر" className="hidden md:flex items-center gap-5">{nav('py-3')}</nav>
          <form role="search" onSubmit={submitSearch} className="order-last w-full lg:order-none lg:w-auto lg:flex-1 relative">
            <label htmlFor="store-search" className="sr-only">ابحث عن قطعة</label>
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600 pointer-events-none" aria-hidden="true" />
            <input
              id="store-search"
              type="search"
              enterKeyHint="search"
              value={live ? search : draft}
              onChange={(event) => (live ? onSearch : setDraft)(event.target.value)}
              placeholder="ابحث باسم القطعة أو رقمها أو السيارة"
              className="w-full h-11 ps-10 pe-3 rounded-xl bg-white text-dal-dark placeholder-gray-500 text-base md:text-sm"
            />
          </form>
          <button type="button" onClick={() => setCartOpen(true)} aria-label={`فتح سلة التسوق (${formatNumber(cartCount)})`} className={HEADER_BTN}>
            <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            {cartCount > 0 && (
              <span aria-hidden="true" className="absolute top-0 right-0 min-w-5 h-5 px-1 rounded-full bg-white text-dal-dark text-xs font-bold flex items-center justify-center nums">
                {formatNumber(cartCount)}
              </span>
            )}
          </button>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} className={`${HEADER_BTN} md:hidden`}>
            {menuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
        {menuOpen && (
          <nav aria-label="قائمة المتجر" className="md:hidden px-4 pb-3 flex flex-col">
            {nav('h-11 px-2 flex items-center rounded-lg hover:bg-white/5')}
          </nav>
        )}
      </header>

      <div className="flex-1">{children}</div>

      <footer className="bg-dal-dark py-8">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-sm text-surface-300">
          <p>جميع الحقوق محفوظة © {new Date().getFullYear()} {siteName}</p>
          <Link to="/admin" className="h-11 flex items-center hover:text-white">دخول الموظفين</Link>
        </div>
      </footer>

      {cartOpen && <CartDrawer onClose={closeCart} onCheckout={() => setCheckoutOpen(true)} paused={checkoutOpen} />}
      {checkoutOpen && <CheckoutModal onClose={() => setCheckoutOpen(false)} onOrdered={closeCart} />}
    </div>
  );
}
