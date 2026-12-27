import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PartsModal from './PartsModal';

const field = (name) => screen.getByLabelText(name);
const dialog = (name) => screen.getByRole('dialog', { name });

describe('PartsModal', () => {
  it('Escape والنقر خارجها بعد الكتابة يسألان بدل المسح', () => {
    const onClose = vi.fn();
    render(<PartsModal title="قطعة" onClose={onClose}><input aria-label="الاسم" /></PartsModal>);
    fireEvent.change(field('الاسم'), { target: { value: 'فلتر' } });
    fireEvent.keyDown(field('الاسم'), { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'متابعة الكتابة' }));
    fireEvent.mouseDown(dialog('قطعة').parentElement);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(field('الاسم')).toHaveValue('فلتر');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('نافذة لم يُكتب فيها، أو انتهى عملها (guard=false)، تُغلق مباشرة', () => {
    const onClose = vi.fn();
    const { rerender } = render(<PartsModal title="قطعة" onClose={onClose}><input aria-label="الاسم" /></PartsModal>);
    fireEvent.keyDown(field('الاسم'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.change(field('الاسم'), { target: { value: 'ملف' } });
    rerender(<PartsModal title="قطعة" onClose={onClose} guard={false}><input aria-label="الاسم" /></PartsModal>);
    fireEvent.keyDown(field('الاسم'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('الكتابة في نافذة متداخلة لا تُحسب على النافذة الأم', () => {
    const onClose = vi.fn();
    render(
      <PartsModal title="الأم" onClose={onClose}>
        <PartsModal title="تسوية" onClose={() => {}}><input aria-label="الكمية" /></PartsModal>
      </PartsModal>,
    );
    fireEvent.change(field('الكمية'), { target: { value: '3' } });
    fireEvent.keyDown(dialog('الأم'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
