import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../api/axios';
import NotificationBadge from './NotificationBadge';

let role;
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { role } }) }));
vi.mock('../api/axios', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: { unread_count: 2 } })) } }));

describe('جرس الإشعارات', () => {
  beforeEach(() => vi.clearAllMocks());

  it('الكاشير: لا جرس ولا طلب يرفضه الخادم', () => {
    role = 'employee';
    render(<MemoryRouter><NotificationBadge /></MemoryRouter>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each(['manager', 'supervisor'])('%s: الجرس والعدد', async (value) => {
    role = value;
    render(<MemoryRouter><NotificationBadge /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'الإشعارات، 2 غير مقروءة' })).toBeInTheDocument();
  });
});
