import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { useState } from 'react';
import Form, { FieldError } from './Form';

function Harness({ onSubmit = (event) => event.preventDefault(), inner = null }) {
  const [name, setName] = useState('');
  return (
    <Form onSubmit={onSubmit} aria-label="نموذج">
      <label htmlFor="name">الاسم</label>
      <input id="name" required value={name} onChange={(e) => setName(e.target.value)} aria-describedby="hint" />
      <p id="hint">تلميح</p>
      <FieldError field="name" />
      <label htmlFor="mail">البريد</label>
      <input id="mail" type="email" />
      <FieldError field="mail" />
      <label htmlFor="count">العدد</label>
      <input id="count" type="number" min="1" max="50" step="1" defaultValue="1" />
      <FieldError field="count" />
      <label htmlFor="price">السعر</label>
      <input id="price" type="number" min="0" step="0.01" />
      <FieldError field="price" />
      <label htmlFor="kind">النوع</label>
      <select id="kind" required defaultValue=""><option value="">—</option><option value="a">أ</option></select>
      <FieldError field="kind" />
      <button type="submit">حفظ</button>
      {inner}
    </Form>
  );
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));

describe('Form', () => {
  it('يمنع الإرسال ويعرض رسالة عربية مربوطة بالحقل، وينقل التركيز إلى أول خطأ', () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    save();
    expect(onSubmit).not.toHaveBeenCalled();
    const name = screen.getByLabelText('الاسم');
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription('هذا الحقل مطلوب تلميح');
    expect(screen.getByLabelText('النوع')).toHaveAccessibleDescription('اختر من القائمة');
  });

  it('تختفي الرسالة حين يصح الحقل، ويعود تلميحه وحده', () => {
    render(<Harness />);
    save();
    type('الاسم', 'أحمد');
    expect(screen.queryByText('هذا الحقل مطلوب')).toBeNull();
    expect(screen.getByLabelText('الاسم')).toHaveAccessibleDescription('تلميح');
    expect(screen.getByText('اختر من القائمة')).toBeInTheDocument();
  });

  it.each([
    ['البريد', 'ahmed', 'اكتب بريداً صحيحاً مثل name@example.com'],
    ['العدد', '0', 'أقل قيمة مقبولة 1'],
    ['العدد', '51', 'أعلى قيمة مقبولة 50'],
    ['العدد', '1.5', 'اكتب رقماً بلا كسور'],
    ['السعر', '-3', 'لا يُقبل رقم سالب'],
    ['السعر', '1.234', 'أقصى عدد للخانات العشرية 2'],
  ])('%s = %s', (label, value, message) => {
    render(<Harness />);
    type(label, value);
    save();
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message);
  });

  it('يرسل مرة واحدة حين تصح الحقول', () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(<Harness onSubmit={onSubmit} />);
    type('الاسم', 'أحمد');
    fireEvent.change(screen.getByLabelText('النوع'), { target: { value: 'a' } });
    save();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('نموذج في نافذة فوقه لا يُرسله', () => {
    const outer = vi.fn();
    const innerSubmit = vi.fn((event) => event.preventDefault());
    render(<Harness onSubmit={outer} inner={createPortal(
      <Form onSubmit={innerSubmit}><button type="submit">تسوية</button></Form>, document.body)} />);
    fireEvent.click(screen.getByRole('button', { name: 'تسوية' }));
    expect(innerSubmit).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
    expect(screen.queryByText('هذا الحقل مطلوب')).toBeNull();
  });
});
