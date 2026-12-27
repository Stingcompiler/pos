import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import api from '../api/axios';
import { CartProvider } from '../context/CartProvider';
import { clearPublicSettingsCache } from '../utils/publicSettings';
import FilterPage from './FilterPage';
import LandingPage from './LandingPage';
import ProductDetails from './ProductDetails';

vi.mock('../api/axios', () => ({ API_BASE_URL: '/api/', default: { get: vi.fn(), post: vi.fn() } }));

const PART = {
  id: 13, name: 'طرمبة بنزين', part_number: 'FP-2401', brand: 'Hyundai', quality_grade_display: 'تجاري',
  selling_price: '95000.00', stock_quantity: 3, compatible_cars: [], category: { id: 2, name: 'محرك' },
  description: '', image: null, is_featured: true,
};
let contacts;
let settingsFail;

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{decodeURIComponent(pathname + search)}</output>;
}

function open(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <CartProvider>
        <Routes>
          <Route path="/store" element={<LandingPage />} />
          <Route path="/shop" element={<FilterPage />} />
          <Route path="/product/:id" element={<ProductDetails />} />
        </Routes>
        <Where />
      </CartProvider>
    </MemoryRouter>,
  );
}
const partsParams = () => api.get.mock.calls.filter(([url]) => url === 'public/parts/').map(([, config]) => config.params);

beforeEach(() => {
  vi.clearAllMocks();
  clearPublicSettingsCache();
  contacts = [];
  settingsFail = false;
  api.get.mockImplementation((url) => {
    if (url === 'public/settings/') {
      return settingsFail ? Promise.reject(new Error('down')) : Promise.resolve({
        data: { settings: { site_name: 'محل النيل' }, contact_methods: contacts, categories: [{ id: 2, name: 'محرك', parts_count: 1 }], car_models: [] },
      });
    }
    if (url === 'public/featured-parts/') return Promise.resolve({ data: [PART] });
    if (url === 'public/parts/') return Promise.resolve({ data: { count: 1, next: null, results: [PART] } });
    return Promise.resolve({ data: PART });
  });
});

describe('المتجر: رأس واحد لكل الصفحات', () => {
  it.each(['/store', '/shop', '/product/13'])('%s: البحث ظاهر، ودخول الموظفين في التذييل لا الرأس', async (path) => {
    open(path);
    await screen.findAllByText('طرمبة بنزين');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('searchbox', { name: 'ابحث عن قطعة' })).toBeInTheDocument();
    expect(within(header).queryByText(/موظفين/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'دخول الموظفين' })).toHaveAttribute('href', '/admin');
  });

  it('البحث من الرئيسية يفتح القائمة بالكلمة نفسها ويطلبها من الخادم', async () => {
    open('/store');
    await screen.findByText('طرمبة بنزين');
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'بوجي' } });
    fireEvent.submit(input.closest('form'));
    expect(await screen.findByRole('heading', { name: 'قطع الغيار' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('بوجي');
    await waitFor(() => expect(partsParams()).toContainEqual({ page: 1, search: 'بوجي' }));
    expect(screen.getByTestId('url')).toHaveTextContent('/shop?search=بوجي');
  });
});

describe('المتجر: القائمة', () => {
  it('التصفية تصل إلى الرابط والخادم، والمسح يزيلها', async () => {
    open('/shop?category_id=2');
    await screen.findByText('طرمبة بنزين');
    expect(partsParams()).toEqual([{ page: 1, category_id: '2' }]);
    fireEvent.click(screen.getByRole('button', { name: 'مسح البحث والتصفية' }));
    await waitFor(() => expect(partsParams().at(-1)).toEqual({ page: 1 }));
    await waitFor(() => expect(screen.getByTestId('url').textContent).toBe('/shop'));
    // تحديث الرابط لا يعيد الطلب: طلب واحد لكل تغيير (ننتظر أكثر من مهلة الكتابة 300ms).
    await new Promise((resolve) => { setTimeout(resolve, 700); });
    expect(partsParams()).toHaveLength(2);
  });

  it('تعذّر الأقسام لا يحجب القطع', async () => {
    settingsFail = true;
    open('/shop');
    expect(await screen.findByText('طرمبة بنزين')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('الإضافة تفتح السلة، وEscape يغلقها', async () => {
    open('/shop');
    fireEvent.click(await screen.findByRole('button', { name: 'أضف طرمبة بنزين إلى السلة' }));
    expect(screen.getByRole('dialog', { name: 'سلة التسوق (1)' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'فتح سلة التسوق (1)' })).toBeInTheDocument();
  });
});

describe('المتجر: واتساب المحل', () => {
  it('بلا رقم مضبوط لا يظهر زر واتساب (لا رقم بديل)', async () => {
    open('/product/13');
    await screen.findByText('FP-2401');
    await screen.findByText('محل النيل');
    expect(screen.queryByText(/الواتساب/)).not.toBeInTheDocument();
  });

  it('مع رقم مضبوط يفتح محادثة المحل نفسه', async () => {
    contacts = [{ id: 1, platform_name: 'واتساب', icon_name: 'MessageCircle', value: '0912345678' }];
    open('/product/13');
    const [link] = await screen.findAllByRole('link', { name: 'اطلب عبر الواتساب' });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/249912345678\?text=/);
  });
});
