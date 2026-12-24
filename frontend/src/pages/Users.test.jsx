import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import api from '../api/axios';
import Users from './Users';

vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { id: 1, role: 'manager' } }) }));
vi.mock('../api/axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const USERS = [
  { id: 1, username: 'boss', first_name: 'علي', last_name: '', email: '', role: 'manager', is_active: true },
  { id: 2, username: 'sara', first_name: 'سارة', last_name: '', email: '', role: 'employee', is_active: true },
];

beforeEach(() => {
  api.get.mockResolvedValue({ data: { count: 2, next: null, results: USERS } });
  api.patch.mockResolvedValue({ data: {} });
  vi.stubGlobal('confirm', vi.fn(() => true));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('صفحة المستخدمين', () => {
  it('تعطّل حساب الموظف بعد التأكيد، ولا تعرض تعطيل الحساب الحالي أو حذفه', async () => {
    render(<Users />);
    fireEvent.click(await screen.findByRole('button', { name: 'تعطيل المستخدم sara' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('users/2/', { is_active: false }));
    expect(screen.queryByRole('button', { name: 'تعطيل المستخدم boss' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'حذف المستخدم boss' })).toBeNull();
  });

  it('ترسل كلمة المرور الجديدة فقط إن كُتبت', async () => {
    render(<Users />);
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل المستخدم sara' }));
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('users/2/', {
      first_name: 'سارة', last_name: '', role: 'employee',
    }));

    fireEvent.click(await screen.findByRole('button', { name: 'تعديل المستخدم sara' }));
    fireEvent.change(screen.getByLabelText('كلمة مرور جديدة'), { target: { value: 'Xk9$mQ2Lp7nR' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(api.patch).toHaveBeenLastCalledWith('users/2/', expect.objectContaining({
      password: 'Xk9$mQ2Lp7nR',
    })));
  });

  it('تعرض سبب رفض الحذف من الخادم', async () => {
    api.delete.mockRejectedValue({ response: { status: 400, data: { detail: 'عطّل الحساب بدل حذفه.' } } });
    render(<Users />);
    fireEvent.click(await screen.findByRole('button', { name: 'حذف المستخدم sara' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('عطّل الحساب بدل حذفه.');
  });
});
