import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, within } from '@testing-library/react';
import api from '../../api/axios';
import { AuthContext } from '../../context/authContext';
import POS from '../../pages/POS';
import { clearPosDraft, loadDraftProof } from '../../utils/posDraft';
import { playScanFeedback } from '../../utils/scanTools';

vi.mock('../../api/axios', () => ({
  API_BASE_URL: '/api/',
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('../../utils/scanTools', () => ({ playScanFeedback: vi.fn() }));

const PART = {
  id: 7, name: 'فلتر زيت', part_number: 'OF-100', selling_price: '25.00', stock_quantity: 5,
  brand: 'Toyota', quality_grade: 'original', quality_grade_display: 'أصلي',
};
const WORKSHOP = {
  id: 3, name: 'ورشة النور', phone: '0912345678', customer_type: 'workshop',
  customer_type_display: 'ورشة', effective_discount_percent: '10.00', credit_limit: '0.00', balance: '0.00',
};
const INVOICE = {
  id: 42, total_amount: '25.00', paid_amount: '25.00', credit_amount: '0.00',
  payment_method: 'cash', payment_method_display: 'نقدي', items: [], payments: [],
};

const COMMERCIAL = { ...PART, id: 8, name: 'فلتر زيت تجاري', part_number: 'OF-100C', quality_grade: 'commercial' };

const notFound = () => Promise.reject({ response: { status: 404, data: { detail: 'لا توجد قطعة بهذا الرمز.' } } });
const ambiguous = () => Promise.reject({
  response: { status: 409, data: { detail: 'الرمز «90915-YZZE1» يطابق 2 قطع. اختر القطعة الصحيحة من البحث.' } },
});

function mockApi({ searchFails = false } = {}) {
  api.get.mockImplementation((url, config = {}) => {
    switch (url) {
      case 'receipt-settings/':
        return Promise.resolve({ data: { site_name: 'المحل', receipt_paper: '80mm' } });
      case 'bank-accounts/':
        return Promise.resolve({ data: { results: [], next: null } });
      case 'customers/':
        return Promise.resolve({ data: { results: [WORKSHOP] } });
      case 'spare-parts/lookup/':
        if (config.params.code === '90915-YZZE1') return ambiguous();
        return config.params.code === 'OF-100' ? Promise.resolve({ data: PART }) : notFound();
      case 'spare-parts/search-pos/':
        if (searchFails) {
          return Promise.reject({ response: { status: 500, data: { detail: 'انقطع الاتصال بقاعدة البيانات.' } } });
        }
        return Promise.resolve({ data: config.params.q === '90915-YZZE1' ? [PART, COMMERCIAL] : [] });
      default:
        return Promise.reject(new Error(`unexpected GET ${url}`));
    }
  });
}

const searchBox = () => screen.getByLabelText('ابحث عن قطعة أو امسح الباركود');

async function scan(code) {
  fireEvent.change(searchBox(), { target: { value: code } });
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
}

describe('صفحة نقطة البيع', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  it('الباركود + Enter يضيف القطعة مباشرة، والبيع يُرسل بلا سعر وحدة وبمفتاح Idempotency', async () => {
    api.post.mockResolvedValue({ status: 201, data: INVOICE });
    render(<POS />);

    await scan('OF-100');
    expect(await screen.findByRole('heading', { name: 'فلتر زيت' })).toBeInTheDocument();
    expect(searchBox()).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: /إتمام البيع/ }));
    expect(await screen.findByText(/فاتورة رقم #42/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /طباعة الإيصال/ })).toBeInTheDocument();

    const [url, payload, config] = api.post.mock.calls[0];
    expect(url).toBe('invoices/');
    expect(payload).toEqual({
      items: [{ spare_part: 7, quantity: 1 }],
      customer: null,
      payments: [{ method: 'cash', amount: '25.00' }],
      // الإجمالي المعروض: الخادم يرفض البيع بـ 409 إن تغيّر سعر أثناء البيع.
      expected_total: '25.00',
    });
    expect(config.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('رقم أصلي مشترك بين قطعتين: لا يُضاف شيء تلقائياً وتظهر القطعتان للاختيار', async () => {
    render(<POS />);

    await scan('90915-YZZE1');
    expect(await screen.findByText(/يطابق 2 قطع/)).toBeInTheDocument();
    expect(await screen.findByText('فلتر زيت تجاري')).toBeInTheDocument();
    expect(screen.getByText('السلة فارغة')).toBeInTheDocument();
    expect(searchBox()).toHaveValue('90915-YZZE1');
  });

  it('كل مسح له نتيجة ظاهرة ومسموعة: إضافة، بلوغ المخزون، رمز مجهول', async () => {
    api.get.mockImplementation((url, config = {}) => {
      if (url === 'spare-parts/lookup/') {
        return config.params.code === 'OF-100' ? Promise.resolve({ data: { ...PART, stock_quantity: 2 } }) : notFound();
      }
      return Promise.resolve({ data: url === 'bank-accounts/' ? { results: [], next: null } : [] });
    });
    render(<POS />);

    await scan('OF-100');
    expect(await screen.findByText('أُضيفت «فلتر زيت» — في السلة ١')).toBeInTheDocument();
    expect(playScanFeedback).toHaveBeenLastCalledWith(true);
    expect(searchBox()).toHaveFocus();

    await scan('OF-100');
    expect(await screen.findByText('أُضيفت «فلتر زيت» — في السلة ٢')).toBeInTheDocument();

    await scan('OF-100');
    expect(await screen.findByText(/^لم تُضف: .*بلغت المتوفر/)).toBeInTheDocument();
    expect(playScanFeedback).toHaveBeenLastCalledWith(false);

    playScanFeedback.mockClear();
    await scan('مجهول');
    expect(await screen.findByText(/لا توجد قطع متوفرة في المخزون تطابق «مجهول»/)).toBeInTheDocument();
    await vi.waitFor(() => expect(playScanFeedback).toHaveBeenCalledWith(false));
  });

  it('فشل البحث يظهر كخطأ لا كـ«لا توجد نتائج»', async () => {
    mockApi({ searchFails: true });
    render(<POS />);

    fireEvent.change(searchBox(), { target: { value: 'فلتر' } });
    expect(await screen.findByText('انقطع الاتصال بقاعدة البيانات.')).toBeInTheDocument();
    expect(screen.queryByText(/لا توجد قطع متوفرة/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /إعادة المحاولة/ })).toBeInTheDocument();
  });

  it('التحويل: صورة الإشعار تُرفع بعد الفاتورة، وفشلها تحذير لا يلغي البيع', async () => {
    const bankInvoice = {
      ...INVOICE, payment_method: 'bank', payment_method_display: 'تحويل بنكي',
      payments: [{ id: 5, kind: 'sale', method: 'bank', amount: '25.00' }],
    };
    api.post.mockImplementation((url) => (url === 'invoices/'
      ? Promise.resolve({ status: 201, data: bankInvoice })
      : Promise.reject({ response: { status: 400, data: { detail: 'الملف المرفوع ليس صورة صالحة.' } } })));
    render(<POS />);

    await scan('OF-100');
    await screen.findByRole('heading', { name: 'فلتر زيت' });
    fireEvent.click(screen.getByRole('button', { name: 'تحويل' }));
    // لا حسابات بنكية مسجّلة → اسم البنك نصاً.
    fireEvent.change(screen.getByLabelText('اسم البنك *'), { target: { value: 'بنك الخرطوم' } });
    fireEvent.change(screen.getByLabelText('رقم الإشعار *'), { target: { value: 'TRX-1' } });
    fireEvent.change(screen.getByLabelText('رقم حساب المرسل *'), { target: { value: '998877' } });
    const file = new File(['x'], 'proof.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/إرفاق صورة الإشعار/), { target: { files: [file] } });

    fireEvent.click(screen.getByRole('button', { name: /إتمام البيع/ }));
    expect(await screen.findByText(/فاتورة رقم #42/)).toBeInTheDocument();
    expect(await screen.findByText(/تعذّر رفع صورة الإشعار/)).toBeInTheDocument();

    expect(api.post.mock.calls[0][1].payments).toEqual([{
      method: 'bank', amount: '25.00', bank_name: 'بنك الخرطوم', reference_id: 'TRX-1', sender_account_number: '998877',
    }]);
    const [proofUrl, form] = api.post.mock.calls[1];
    expect(proofUrl).toBe('payments/5/proof/');
    expect(form.get('proof_image')).toBe(file);
  });

  it('فشل إضافة عميل سريعة يظهر داخل النافذة لا في alert', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { phone: ['هذا الرقم مسجّل لعميل آخر.'] } } });
    render(<POS />);

    fireEvent.click(screen.getByRole('button', { name: 'إضافة عميل جديد' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('اسم العميل *'), { target: { value: 'سامي' } });
    fireEvent.change(within(dialog).getByLabelText('رقم الهاتف *'), { target: { value: '0911111111' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /حفظ العميل/ }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('هذا الرقم مسجّل لعميل آخر.');
  });

  it('خصم العميل يظهر في السلة، والآجل يُمنع لعميل حده صفر', async () => {
    render(<POS />);

    fireEvent.focus(screen.getByLabelText('العميل'));
    fireEvent.click(await screen.findByRole('button', { name: /ورشة النور/ }));
    await scan('OF-100');
    await screen.findByRole('heading', { name: 'فلتر زيت' });

    // 25.00 بخصم 10% = 22.50، كما يحسبه الخادم.
    const totals = screen.getByText('الإجمالي').closest('dl');
    expect(within(totals).getByText(/خصم العميل/)).toBeInTheDocument();
    expect(within(totals).getByText('٢٢٫٥٠')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'آجل' }));
    expect(screen.getByText(/غير مسموح له بالبيع الآجل/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /إتمام البيع/ })).toBeDisabled();
  });
});

describe('مسودة البيع', () => {
  const asUser = (id) => (
    <AuthContext.Provider value={{ user: { id } }}><POS /></AuthContext.Provider>
  );
  const cartItem = () => screen.findByRole('heading', { name: 'فلتر زيت' });
  const pay = () => fireEvent.click(screen.getByRole('button', { name: /إتمام البيع/ }));

  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  async function startSale() {
    const view = render(asUser(1));
    await scan('OF-100');
    await cartItem();
    return view;
  }

  it('مغادرة الشاشة والعودة إليها تُبقي السلة مع تنبيه', async () => {
    const { unmount } = await startSale();
    unmount();
    render(asUser(1));
    expect(await cartItem()).toBeInTheDocument();
    expect(screen.getByText(/استُعيدت سلة بيع لم يكتمل/)).toBeInTheDocument();
  });

  it('المبلغ المستلم يعود مع السلة', async () => {
    const { unmount } = await startSale();
    fireEvent.change(screen.getByLabelText('المبلغ المستلم (اختياري)'), { target: { value: '100' } });
    unmount();
    render(asUser(1));
    await cartItem();
    expect(screen.getByLabelText('المبلغ المستلم (اختياري)')).toHaveValue('100');
  });

  describe('صورة إشعار التحويل', () => {
    const attach = async () => {
      const view = await startSale();
      fireEvent.click(screen.getByRole('button', { name: 'تحويل' }));
      const file = new File(['proof-bytes'], 'proof.png', { type: 'image/png' });
      fireEvent.change(screen.getByLabelText(/إرفاق صورة الإشعار/), { target: { files: [file] } });
      return view;
    };
    const proofSaved = () => vi.waitFor(() => expect(sessionStorage).toHaveLength(2));

    it('تعود بمحتواها، وتُمحى مع اكتمال البيع', async () => {
      const { unmount } = await attach();
      await proofSaved();
      expect(await loadDraftProof(1).text()).toBe('proof-bytes');
      expect(loadDraftProof(2)).toBeNull();
      unmount();
      render(asUser(1));
      expect(await screen.findByText('proof.png')).toBeInTheDocument();
      clearPosDraft();
      expect(sessionStorage).toHaveLength(0);
    });

    it('إزالتها تزيلها من المسودة', async () => {
      await attach();
      await proofSaved();
      fireEvent.click(screen.getByRole('button', { name: 'إزالة صورة الإشعار' }));
      expect(sessionStorage).toHaveLength(1);
    });

    it('إن لم يتسع لها التخزين تبقى السلة ويُطلب إرفاقها من جديد', async () => {
      const { unmount } = await attach();
      await proofSaved();
      unmount();
      sessionStorage.removeItem('aspir:pos-draft-proof');
      render(asUser(1));
      await cartItem();
      expect(screen.getByText(/صورة الإشعار لم تُحفظ؛ أرفقها من جديد/)).toBeInTheDocument();
    });
  });

  it('سلة كاشير لا تظهر لكاشير آخر على الجهاز نفسه', async () => {
    const { unmount } = await startSale();
    unmount();
    render(asUser(2));
    expect(await screen.findByText('السلة فارغة')).toBeInTheDocument();
  });

  it('بعد اكتمال البيع لا تعود السلة', async () => {
    api.post.mockResolvedValue({ status: 201, data: INVOICE });
    const { unmount } = await startSale();
    pay();
    await screen.findByText(/فاتورة رقم #42/);
    unmount();
    render(asUser(1));
    expect(await screen.findByText('السلة فارغة')).toBeInTheDocument();
  });

  it('بيع انقطع ردّه ثم غادر الكاشير: الإعادة بالمفتاح نفسه فلا تتكرر الفاتورة', async () => {
    api.post.mockRejectedValueOnce(new Error('Network Error'));
    const { unmount } = await startSale();
    pay();
    await screen.findByRole('alert');
    unmount();

    api.post.mockResolvedValue({ status: 200, data: INVOICE });
    render(asUser(1));
    expect(await screen.findByText(/لم يصل رد الخادم/)).toBeInTheDocument();
    pay();
    await screen.findByText(/فاتورة رقم #42/);
    const [first, second] = api.post.mock.calls;
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
    expect(second[1]).toEqual(first[1]);
  });

  it('رد النجاح يمسح المسودة حتى إن وصل بعد مغادرة الشاشة', async () => {
    let respond;
    api.post.mockReturnValue(new Promise((resolve) => { respond = resolve; }));
    const { unmount } = await startSale();
    pay();
    unmount();
    expect(sessionStorage).toHaveLength(1);
    respond({ status: 201, data: INVOICE });
    await vi.waitFor(() => expect(sessionStorage).toHaveLength(0));
  });

  it('رفض صريح من الخادم لا يُعرض لاحقاً كبيع مجهول النتيجة', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { detail: 'المخزون لا يكفي.' } } });
    const { unmount } = await startSale();
    pay();
    await screen.findByText('المخزون لا يكفي.');
    unmount();
    render(asUser(1));
    expect(await screen.findByText(/استُعيدت سلة بيع لم يكتمل/)).toBeInTheDocument();
  });

  it('تحديث أسعار السلة المستعادة لا يغيّر مفتاح بيع أُرسل قبل وصوله', async () => {
    const { unmount } = await startSale();
    unmount();
    let finishRefresh;
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (
      url === 'spare-parts/7/' ? new Promise((resolve) => { finishRefresh = resolve; }) : base(url, config)
    ));
    api.post.mockRejectedValueOnce(new Error('Network Error'));
    render(asUser(1));
    await cartItem();
    pay();
    await screen.findByRole('alert');
    await act(async () => finishRefresh({ data: { ...PART, selling_price: '30.00' } }));
    api.post.mockResolvedValue({ status: 200, data: INVOICE });
    pay();
    await screen.findByText(/فاتورة رقم #42/);
    const [first, second] = api.post.mock.calls;
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
  });

  it('السلة المستعادة تأخذ السعر الحالي من الخادم', async () => {
    const { unmount } = await startSale();
    unmount();
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (
      url === 'spare-parts/7/' ? Promise.resolve({ data: { ...PART, selling_price: '30.00' } }) : base(url, config)
    ));
    api.post.mockResolvedValue({ status: 201, data: INVOICE });
    render(asUser(1));
    await screen.findAllByText(/٣٠/);
    pay();
    await screen.findByText(/فاتورة رقم #42/);
    expect(api.post.mock.calls[0][1].expected_total).toBe('30.00');
  });
});
