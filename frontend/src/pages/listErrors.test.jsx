import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../api/axios';
import Users from './Users';
import Categories from './Categories';
import CarModels from './CarModels';
import Messages from './Messages';
import Orders from './Orders';

vi.mock('../api/axios', () => ({ API_BASE_URL: '/api/', default: { get: vi.fn() } }));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { id: 1, role: 'manager' } }) }));

const EMPTY = { data: { count: 0, results: [] } };

// انقطاع الشبكة كان يُعرض «لا يوجد مستخدمون»: المدير يظن أن البيانات حُذفت.
describe.each([
  ['المستخدمون', Users, /لا يوجد مستخدمون/],
  ['الفئات', Categories, /لا توجد فئات/],
  ['الموديلات', CarModels, /لا توجد موديلات/],
  ['الرسائل', Messages, /لا توجد رسائل/],
  ['الطلبات', Orders, /لا توجد طلبات/],
])('فشل تحميل %s', (_, Page, emptyText) => {
  beforeEach(() => vi.clearAllMocks());

  it('يظهر خطأ مع إعادة المحاولة، لا حالة فراغ', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));
    render(<MemoryRouter><Page /></MemoryRouter>);
    const retry = await screen.findByRole('button', { name: 'إعادة المحاولة' });
    expect(screen.queryByText(emptyText)).toBeNull();

    api.get.mockResolvedValue(EMPTY);
    fireEvent.click(retry);
    expect(await screen.findByText(emptyText)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('الطلبات: عدادات الملخص «—» عند فشله لا صفر', async () => {
  api.get.mockRejectedValue(new Error('Network Error'));
  render(<MemoryRouter><Orders /></MemoryRouter>);
  await screen.findByRole('button', { name: 'إعادة المحاولة' });
  expect(screen.getAllByText('—')).toHaveLength(4);
  expect(screen.queryByText('0')).toBeNull();
});
