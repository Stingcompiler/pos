import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { savePosDraft } from '../utils/posDraft';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';

vi.mock('../api/axios', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: { id: 1 } })), post: vi.fn(() => Promise.reject(new Error('offline'))) },
}));

const LogoutButton = () => <button type="button" onClick={useAuth().logout}>خروج</button>;

it('الخروج يمسح مسودة البيع من الجهاز المشترك حتى دون اتصال', async () => {
  savePosDraft(1, { cart: [{ id: 7 }], customer: null, payment: {}, checkoutKey: null });
  render(<AuthProvider><LogoutButton /></AuthProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'خروج' }));
  await waitFor(() => expect(sessionStorage).toHaveLength(0));
});
