import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import ConfirmHost from './ConfirmHost';
import confirmAction from '../utils/confirmAction';

const QUESTION = { title: 'حذف «فلتر»؟', message: 'لا يمكن التراجع عن الحذف.', confirmLabel: 'حذف القطعة' };

function Leave() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate('/other')}>مغادرة</button>;
}
async function ask() {
  render(<MemoryRouter><Leave /><ConfirmHost /></MemoryRouter>);
  let answer;
  await act(async () => { answer = confirmAction(QUESTION); });
  return answer.then ? { answer } : null;
}

afterEach(() => vi.restoreAllMocks());

describe('ConfirmHost', () => {
  it('تعرض الإجراء باسمه، والتركيز على التراجع لا على الحذف', async () => {
    await ask();
    expect(screen.getByRole('dialog', { name: QUESTION.title })).toHaveTextContent(QUESTION.message);
    expect(screen.getByRole('button', { name: 'تراجع' })).toHaveFocus();
  });

  it.each([
    ['زر الإجراء', () => fireEvent.click(screen.getByRole('button', { name: 'حذف القطعة' })), true],
    ['تراجع', () => fireEvent.click(screen.getByRole('button', { name: 'تراجع' })), false],
    ['Escape', () => fireEvent.keyDown(window, { key: 'Escape' }), false],
    ['مغادرة الصفحة', () => fireEvent.click(screen.getByRole('button', { name: 'مغادرة' })), false],
  ])('%s', async (_, act_, expected) => {
    const { answer } = await ask();
    act_();
    await expect(answer).resolves.toBe(expected);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('سؤال ثانٍ يُلغي الأول', async () => {
    const { answer } = await ask();
    await act(async () => { confirmAction({ ...QUESTION, title: 'سؤال آخر' }); });
    await expect(answer).resolves.toBe(false);
    expect(screen.getByRole('dialog', { name: 'سؤال آخر' })).toBeInTheDocument();
  });

  it('بلا نافذة حاضرة يسأل المتصفح ولا يُنفَّذ الإجراء بلا سؤال', async () => {
    const native = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await expect(confirmAction(QUESTION)).resolves.toBe(false);
    expect(native).toHaveBeenCalledWith(`${QUESTION.title}\n${QUESTION.message}`);
  });
});
