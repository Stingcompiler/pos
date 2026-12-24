import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../api/axios';
import SingleSupplier from './SingleSupplier';
import SuppliersList from './SuppliersList';

const auth = vi.hoisted(() => ({ role: 'manager' }));
vi.mock('../api/axios', () => ({
  API_BASE_URL: '/api/',
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { role: auth.role } }) }));

const SUPPLIER = {
  id: 3, company_name: 'النيل', phone_number: '0912', is_active: true,
  opening_balance: '100.00', balance: '250.00', supplied_parts: [], deals: [],
};
const ENTRIES = [
  { date: null, type: 'opening', payment: null, note: '', reference: 'رصيد افتتاحي', owed: '100.00', paid: '0', balance: '100.00' },
  { date: '2026-12-01T10:00:00Z', type: 'deal', payment: null, note: '', reference: 'توريد #5: فلتر × 10', owed: '200.00', paid: '0', balance: '300.00' },
  { date: '2026-12-02T10:00:00Z', type: 'payment', payment: 9, note: '', reference: 'سداد نقدي', owed: '0', paid: '50.00', balance: '250.00' },
];

function renderSupplier() {
  render(
    <MemoryRouter initialEntries={['/dashboard/suppliers/3']}>
      <Routes><Route path="/dashboard/suppliers/:id" element={<SingleSupplier />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  auth.role = 'manager';
  api.get.mockImplementation((url) => {
    if (url === 'suppliers/3/') return Promise.resolve({ data: SUPPLIER });
    if (url === 'suppliers/3/statement/') return Promise.resolve({ data: { supplier: SUPPLIER, entries: ENTRIES } });
    if (url === 'suppliers/debt/') return Promise.resolve({ data: { total: '250.00' } });
    if (url === 'suppliers/') return Promise.resolve({ data: { count: 1, results: [SUPPLIER] } });
    if (url === 'bank-accounts/') return Promise.resolve({ data: { count: 1, next: null, results: [{ id: 4, name: 'بنكك' }] } });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
});
afterEach(() => vi.resetAllMocks());

describe('حساب المورد', () => {
  it('يعرض الكشف ويلغي سداداً سُجّل خطأً', async () => {
    api.delete.mockResolvedValue({});
    renderSupplier();
    fireEvent.click(await screen.findByRole('tab', { name: /المستحق له/ }));
    expect(await screen.findByText('توريد #5: فلتر × 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /إلغاء سداد/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'إلغاء السداد' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('suppliers/3/payments/9/'));
    expect(await screen.findByText(/أُلغي السداد/)).toBeInTheDocument();
  });

  it('يرفض مبلغاً أكبر من المستحق ثم يرسل السداد', async () => {
    api.post.mockResolvedValue({ data: { id: 10, amount: '80.00' } });
    renderSupplier();
    fireEvent.click(await screen.findByRole('button', { name: 'سداد للمورد' }));
    const dialog = screen.getByRole('dialog', { name: /سداد إلى النيل/ });
    const amount = within(dialog).getByLabelText('المبلغ *');
    expect(amount).toHaveValue(250);
    fireEvent.change(amount, { target: { value: '251' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'تسجيل السداد' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('أكبر من المستحق');
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(amount, { target: { value: '80' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'تسجيل السداد' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('suppliers/3/payments/', { method: 'cash', amount: '80.00' }));
    expect(await screen.findByText(/سُجّل سداد/)).toBeInTheDocument();
  });

  it('السداد البنكي يتطلب الحساب ورقم الإشعار', async () => {
    api.post.mockResolvedValue({ data: { id: 10, amount: '250.00' } });
    renderSupplier();
    fireEvent.click(await screen.findByRole('button', { name: 'سداد للمورد' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('تحويل بنكي'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'تسجيل السداد' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('اختر الحساب');
    fireEvent.change(await within(dialog).findByLabelText('الحساب المحوَّل منه *'), { target: { value: '4' } });
    fireEvent.change(within(dialog).getByLabelText('رقم الإشعار *'), { target: { value: ' 991 ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'تسجيل السداد' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('suppliers/3/payments/', {
      method: 'bank', amount: '250.00', bank_account: 4, reference_id: '991',
    }));
  });

  it('المشرف لا يلغي السداد', async () => {
    auth.role = 'supervisor';
    renderSupplier();
    fireEvent.click(await screen.findByRole('tab', { name: /المستحق له/ }));
    await screen.findByText('سداد نقدي');
    expect(screen.queryByRole('button', { name: /إلغاء سداد/ })).toBeNull();
  });
});

describe('قائمة الموردين', () => {
  const renderList = () => render(<MemoryRouter><SuppliersList /></MemoryRouter>);

  it('تعرض المستحق وتصفّي عليه', async () => {
    renderList();
    expect(await screen.findByText('المستحق له')).toBeInTheDocument();
    expect(await screen.findByText(/المستحق لكل الموردين/)).toHaveTextContent('٢٥٠٫٠٠');
    fireEvent.click(screen.getByLabelText('من لهم مستحقات فقط'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('suppliers/', {
      params: expect.objectContaining({ has_balance: 1 }),
    }));
  });

  it('لا تطلب المستحق للموظف', async () => {
    auth.role = 'employee';
    renderList();
    await screen.findByText('النيل');
    expect(api.get).not.toHaveBeenCalledWith('suppliers/debt/');
    expect(screen.queryByLabelText('من لهم مستحقات فقط')).toBeNull();
  });
});
