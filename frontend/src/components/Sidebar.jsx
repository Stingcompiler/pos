import { useEffect, useRef } from 'react';
import useMediaQuery from '../hooks/useMediaQuery';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import BrandMark from './BrandMark';
import {
  Car, ChartColumn, ChevronLeft, ChevronRight, ClipboardList, FileText, FolderOpen, Landmark, LayoutDashboard,
  LogOut, Mail, Package, Settings, ShoppingBag, ShoppingCart, Truck, UserCog, Users, Wallet,
} from 'lucide-react';

const ALL = ['manager', 'supervisor', 'employee'];
const OFFICE = ['manager', 'supervisor'];
const MANAGER = ['manager'];

// لكل رابط أيقونة مختلفة: القائمة المطوية تعرض الأيقونات وحدها.
const menuGroups = [
  {
    items: [{ label: 'لوحة التحكم', icon: LayoutDashboard, path: '/dashboard', roles: OFFICE }],
  },
  {
    title: 'البيع',
    items: [
      { label: 'نقطة البيع', icon: ShoppingCart, path: '/pos', roles: ALL },
      { label: 'الفواتير', icon: FileText, path: '/invoices', roles: ALL },
      { label: 'العملاء', icon: Users, path: '/customers', roles: ALL },
      { label: 'الطلبات الخارجية', icon: ShoppingBag, path: '/dashboard/orders', roles: OFFICE },
    ],
  },
  {
    title: 'المخزون',
    items: [
      { label: 'قطع الغيار', icon: Package, path: '/spare-parts', roles: ALL },
      { label: 'الفئات', icon: FolderOpen, path: '/categories', roles: ALL },
      { label: 'موديلات السيارات', icon: Car, path: '/car-models', roles: ALL },
      { label: 'الموردون', icon: Truck, path: '/dashboard/suppliers', roles: ALL },
      { label: 'الجرد', icon: ClipboardList, path: '/stock-counts', roles: OFFICE },
    ],
  },
  {
    title: 'المال',
    items: [
      { label: 'إقفال اليومية', icon: Wallet, path: '/dashboard/daily-close', roles: OFFICE },
      { label: 'مطابقة التحويلات', icon: Landmark, path: '/dashboard/transfers', roles: OFFICE },
      { label: 'تقارير المبيعات', icon: ChartColumn, path: '/dashboard/reports', roles: OFFICE },
    ],
  },
  {
    title: 'الإدارة',
    items: [
      { label: 'رسائل التواصل', icon: Mail, path: '/dashboard/messages', roles: OFFICE },
      { label: 'المستخدمون', icon: UserCog, path: '/users', roles: MANAGER },
      { label: 'إعدادات الموقع', icon: Settings, path: '/dashboard/settings', roles: MANAGER },
    ],
  },
];

// اللمس (هاتف أو لوحي): 44px. الفأرة: 36px، و32px على شاشة قصيرة (لابتوب 768)،
// و28px على 720 فأقل، لتظهر الروابط كلها دون تمرير.
const ROW = 'flex items-center gap-3 px-3 h-11 [@media(pointer:fine)_and_(min-height:821px)]:h-9 '
  + '[@media(pointer:fine)_and_(min-height:741px)_and_(max-height:820px)]:h-8 '
  + '[@media(pointer:fine)_and_(max-height:740px)]:h-7 '
  + 'rounded-xl text-sm font-medium transition-colors';

export default function Sidebar({ isOpen, onClose, collapsed, setCollapsed }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const asideRef = useRef(null);
  // على الجوال المغلقة مزاحة خارج الشاشة فقط: inert يخرجها من التنقل بلوحة
  // المفاتيح ومن قارئ الشاشة، وإلا تلقّى زر خروج غير مرئي التركيز.
  const hiddenOnMobile = !isDesktop && !isOpen;
  const showLabels = !collapsed || isOpen;

  useEffect(() => {
    if (isDesktop || !isOpen) return undefined;
    asideRef.current?.querySelector('a, button')?.focus();
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, isOpen, onClose]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const groups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.roles.includes(user?.role)) }))
    .filter((group) => group.items.length > 0);

  const roleLabels = {
    manager: 'مدير',
    supervisor: 'مشرف',
    employee: 'موظف',
  };

  return (
    <aside
      id="app-sidebar"
      ref={asideRef}
      inert={hiddenOnMobile}
      aria-label="القائمة الرئيسية"
      // العرض ثابت (w-64) والإخفاء بالإزاحة: كان w-64 يُنزع لحظة الإغلاق فيقفز
      // العرض إلى عرض المحتوى (185px) قبل أن تنزلق القائمة.
      className={`fixed top-0 bottom-0 right-0 w-64 h-screen z-40 flex flex-col
        transition-[translate,width] duration-300 ease-in-out motion-reduce:transition-none
        ${collapsed ? 'md:w-20' : 'md:w-64'}
        ${isOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
      `}
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        background: 'linear-gradient(180deg, rgba(20,20,35,0.98) 0%, rgba(15,15,28,0.99) 100%)',
        borderLeft: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {/* Header */}
      <div className="px-5 py-4 flex items-center gap-3 border-b border-white/5">
        <BrandMark className="w-9 h-9 flex-shrink-0 rounded-xl ring-1 ring-white/10" />
        {(!collapsed || isOpen) && (
          <div className="animate-fade-in overflow-hidden">
            <p className="text-base font-bold text-white whitespace-nowrap">اسبير</p>
            <p className="text-xs text-surface-400 whitespace-nowrap">نظام الإدارة</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 overflow-y-auto">
        {groups.map((group, index) => (
          <div key={group.title || 'home'} role={group.title && 'group'} aria-label={group.title}>
            {group.title && (showLabels ? (
              <p aria-hidden="true" className="px-3 h-6 flex items-end pb-0.5 text-xs text-surface-400">{group.title}</p>
            ) : index > 0 && <hr className="mx-3 my-1 border-surface-700" />)}
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/dashboard'}
                onClick={onClose}
                title={showLabels ? undefined : item.label}
                className={({ isActive }) =>
                  `${ROW} ${
                    isActive ? 'bg-primary-600/20 text-primary-400' : 'text-surface-300 hover:text-white hover:bg-white/5'
                  } ${showLabels ? '' : 'md:justify-center'}`
                }
              >
                <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                {/* مطوية: يبقى الاسم للقارئ والتلميح، ويخفى بصرياً فقط. */}
                <span className={showLabels ? 'animate-fade-in whitespace-nowrap' : 'sr-only'}>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* User Info */}
      <div className="p-2 border-t border-white/5 flex items-center justify-between gap-2">
        {showLabels && (
          <p className="min-w-0 px-3 animate-fade-in">
            <span className="block text-sm font-semibold text-white truncate">{user?.username}</span>
            <span className="block text-xs text-primary-400">{roleLabels[user?.role]}</span>
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          aria-label="تسجيل الخروج"
          title={showLabels ? undefined : 'تسجيل الخروج'}
          className={`flex items-center justify-center gap-2 h-11 px-3 rounded-xl text-sm font-medium whitespace-nowrap
            text-danger-400 hover:bg-danger-500/10 transition-colors ${showLabels ? '' : 'w-full'}`}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
          {showLabels && 'خروج'}
        </button>
      </div>

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
        className="hidden md:flex absolute top-1/2 -translate-y-1/2 -left-3 w-6 h-6 rounded-full
          bg-surface-800 border border-white/10 items-center justify-center
          text-surface-400 hover:text-white hover:bg-surface-700 transition-all duration-200
          shadow-lg"
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" />
        ) : (
          <ChevronLeft className="w-3 h-3" />
        )}
      </button>
    </aside>
  );
}
