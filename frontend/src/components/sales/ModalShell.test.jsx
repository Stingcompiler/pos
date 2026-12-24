import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import ModalShell from './ModalShell';

function Harness({ onClose, autoFocus = false, ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>فتح</button>
      {open && (
        <ModalShell {...props} title="فئة جديدة" onClose={() => { onClose(); setOpen(false); }}>
          <label htmlFor="f">الاسم</label>
          <input id="f" autoFocus={autoFocus} />
        </ModalShell>
      )}
    </>
  );
}

describe('ModalShell', () => {
  it('نافذة مسمّاة بعنوانها، والحقل مربوط بتسميته', () => {
    render(<Harness onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'فتح' }));
    expect(screen.getByRole('dialog', { name: 'فئة جديدة' })).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم')).toBeInTheDocument();
  });

  it('Escape يغلق النافذة ويعيد التركيز إلى مشغّلها', () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'فتح' });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it.each([
    ['الإنتاج', ({ children }) => children],
    ['StrictMode', StrictMode],
  ])('حقل autoFocus يحتفظ بالتركيز، ويعود التركيز إلى المشغّل عند الإغلاق (%s)', (_, wrapper) => {
    render(<Harness onClose={() => {}} autoFocus />, { wrapper });
    const opener = screen.getByRole('button', { name: 'فتح' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByLabelText('الاسم')).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(opener).toHaveFocus();
  });

  it('النقر خارج النافذة يغلقها فقط مع closeOnBackdrop', () => {
    const { unmount } = render(<Harness onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'فتح' }));
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmount();

    render(<Harness onClose={() => {}} closeOnBackdrop />);
    fireEvent.click(screen.getByRole('button', { name: 'فتح' }));
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
