import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';

let role = 'manager';
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { username: 'demo', role }, logout: vi.fn() }) }));

function setViewport(desktop) {
  window.matchMedia = (query) => ({
    matches: desktop, media: query, addEventListener: () => {}, removeEventListener: () => {},
  });
}

function renderSidebar(props) {
  return render(
    <MemoryRouter>
      <Sidebar collapsed={false} setCollapsed={() => {}} onClose={() => {}} {...props} />
    </MemoryRouter>,
  );
}

describe('القائمة الجانبية', () => {
  afterEach(() => { delete window.matchMedia; });

  it('على الجوال وهي مغلقة: خارج التنقل بلوحة المفاتيح وقارئ الشاشة', () => {
    setViewport(false);
    renderSidebar({ isOpen: false });
    expect(document.getElementById('app-sidebar')).toHaveAttribute('inert');
  });

  it('على الجوال وهي مفتوحة: التركيز على أول رابط، وEscape يغلقها', () => {
    setViewport(false);
    const onClose = vi.fn();
    renderSidebar({ isOpen: true, onClose });
    const sidebar = document.getElementById('app-sidebar');
    expect(sidebar).not.toHaveAttribute('inert');
    expect(document.activeElement).toBe(screen.getAllByRole('link')[0]);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('على الكمبيوتر: ظاهرة دائماً وزر الطي له اسم', () => {
    setViewport(true);
    renderSidebar({ isOpen: false });
    expect(document.getElementById('app-sidebar')).not.toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'طي القائمة الجانبية' })).toBeInTheDocument();
  });
});

describe('القائمة الجانبية المطوية', () => {
  afterEach(() => { delete window.matchMedia; });

  it('كل رابط وزر الخروج يحتفظان باسم وصولي وتلميح', () => {
    setViewport(true);
    renderSidebar({ isOpen: false, collapsed: true });
    expect(screen.getByRole('link', { name: 'لوحة التحكم' })).toHaveAttribute('title', 'لوحة التحكم');
    expect(screen.getByRole('link', { name: 'نقطة البيع' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تسجيل الخروج' })).toHaveAttribute('title', 'تسجيل الخروج');
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAccessibleName();
    }
  });
});

describe('القائمة الجانبية: ثبات العرض', () => {
  afterEach(() => { delete window.matchMedia; });

  it('العرض w-64 ثابت مفتوحةً ومغلقة، والإخفاء بالإزاحة لا بتغيير الموضع', () => {
    setViewport(false);
    const { rerender } = renderSidebar({ isOpen: false });
    const sidebar = document.getElementById('app-sidebar');
    expect(sidebar).toHaveClass('w-64', 'translate-x-full');
    rerender(
      <MemoryRouter>
        <Sidebar collapsed={false} setCollapsed={() => {}} onClose={() => {}} isOpen />
      </MemoryRouter>,
    );
    expect(sidebar).toHaveClass('w-64', 'translate-x-0');
    expect(sidebar.className).not.toMatch(/right-\[-/);
  });
});

describe('مجموعات القائمة الجانبية', () => {
  afterEach(() => { delete window.matchMedia; role = 'manager'; });
  const groupNames = () => screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'));

  it('المدير: أربع مجموعات فيها كل الروابط الستة عشر', () => {
    setViewport(true);
    renderSidebar({ isOpen: false });
    expect(groupNames()).toEqual(['البيع', 'المخزون', 'المال', 'الإدارة']);
    const paths = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(new Set(paths).size).toBe(16);
    expect(paths).toHaveLength(16);
  });

  it('الموظف: روابطه السبعة نفسها، ولا يظهر عنوان مجموعة فارغة', () => {
    role = 'employee';
    setViewport(true);
    renderSidebar({ isOpen: false });
    expect(groupNames()).toEqual(['البيع', 'المخزون']);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href')).sort()).toEqual([
      '/car-models', '/categories', '/customers', '/dashboard/suppliers', '/invoices', '/pos', '/spare-parts',
    ]);
  });

  it('المشرف: لا مستخدمين ولا إعدادات', () => {
    role = 'supervisor';
    setViewport(true);
    renderSidebar({ isOpen: false });
    expect(screen.getAllByRole('link')).toHaveLength(14);
    expect(screen.queryByRole('link', { name: 'المستخدمون' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'إعدادات الموقع' })).not.toBeInTheDocument();
  });
});
