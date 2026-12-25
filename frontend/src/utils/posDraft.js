/**
 * مسودة بيع نقطة البيع في sessionStorage: تبقى عند الانتقال بين الشاشات وعند
 * تحديث الصفحة، وتنتهي بإغلاق التبويب أو الخروج أو اكتمال البيع.
 *
 * `checkoutKey` مفتاح طلب بيع أُرسل ولم يُعرف ردّه: يُستعاد مع المسودة لتكون
 * إعادة الإرسال تكراراً للطلب نفسه، فلا تُنشأ فاتورتان لبيع واحد.
 */
const STORAGE_KEY = 'aspir:pos-draft';

function read() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return draft && Array.isArray(draft.cart) ? draft : null;
  } catch {
    return null;
  }
}

/** مسودة هذا المستخدم فقط: جهاز المحل يتناوب عليه أكثر من كاشير. */
export function loadPosDraft(userId) {
  const draft = read();
  return draft && draft.userId === userId ? draft : null;
}

export function savePosDraft(userId, { cart, customer, payment, checkoutKey }) {
  // عميل بلا قطع لا يُحفظ: خصمه كان سيُطبَّق بصمت على زبون آخر بعد العودة.
  if (cart.length === 0) {
    clearPosDraft();
    return;
  }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, cart, customer, payment, checkoutKey }));
  } catch {
    // التخزين ممتلئ أو محجوب: البيع يعمل كالمعتاد بلا حفظ.
  }
}

export function clearPosDraft() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // لا شيء محفوظ أصلاً.
  }
}

/**
 * وصل ردّ حاسم لطلب البيع `checkoutKey`، ولو بعد مغادرة الشاشة.
 * مسودة تغيّرت بعد الإرسال (مفتاحها مختلف) لا تُمس.
 */
export function settlePosDraft(checkoutKey, { sold }) {
  const draft = read();
  if (!draft || draft.checkoutKey !== checkoutKey) return;
  if (sold) clearPosDraft();
  else savePosDraft(draft.userId, { ...draft, checkoutKey: null });
}
