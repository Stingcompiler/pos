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

  describe('بيانات لم تُحفظ', () => {
    const openAndType = (props) => {
      const onClose = vi.fn();
      render(<Harness onClose={onClose} {...props} />);
      fireEvent.click(screen.getByRole('button', { name: 'فتح' }));
      fireEvent.change(screen.getByLabelText('الاسم'), { target: { value: 'فلاتر' } });
      return onClose;
    };

    it('Escape بعد الكتابة يسأل، و«متابعة الكتابة» تعيد إلى الحقل بما كُتب', () => {
      const onClose = openAndType();
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'متابعة الكتابة' }));
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.getByLabelText('الاسم')).toHaveValue('فلاتر');
      expect(screen.getByLabelText('الاسم')).toHaveFocus();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('Escape مرتين لا يمسح ما كُتب', () => {
      const onClose = openAndType();
      fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('زر × والنقر خارج النافذة يسألان، و«تجاهل وإغلاق» يغلق', () => {
      const onClose = openAndType({ closeOnBackdrop: true });
      fireEvent.mouseDown(screen.getByRole('dialog').parentElement);
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'متابعة الكتابة' }));
      fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));
      fireEvent.click(screen.getByRole('button', { name: 'تجاهل وإغلاق' }));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('نافذتان متراكبتان: Escape يغلق العليا فقط', () => {
    const [outer, inner] = [vi.fn(), vi.fn()];
    render(
      <>
        <ModalShell title="بيع الطلب" onClose={outer} />
        <ModalShell title="عميل جديد" onClose={inner} />
      </>,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
