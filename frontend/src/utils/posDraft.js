import { prepareProofImage } from '../components/pos/proofImage';

/**
 * مسودة بيع نقطة البيع في sessionStorage: تبقى عند الانتقال بين الشاشات وعند
 * تحديث الصفحة، وتنتهي بإغلاق التبويب أو الخروج أو اكتمال البيع.
 *
 * `checkoutKey` مفتاح طلب بيع أُرسل ولم يُعرف ردّه: يُستعاد مع المسودة لتكون
 * إعادة الإرسال تكراراً للطلب نفسه، فلا تُنشأ فاتورتان لبيع واحد.
 *
 * صورة إشعار التحويل في مفتاح مستقل: إن لم يتسع لها التخزين تضيع وحدها، ويبقى
 * `proofName` في المسودة ليُطلب إرفاقها من جديد بدل أن تُنسى.
 */
const STORAGE_KEY = 'aspir:pos-draft';
const PROOF_KEY = 'aspir:pos-draft-proof';
// حصة التخزين نحو 5 ميغابايت، وترميز base64 يزيد الثلث؛ الأكبر يُصغَّر قبل الحفظ.
const MAX_DRAFT_PROOF_BYTES = 2 * 1024 * 1024;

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

export function savePosDraft(userId, { cart, customer, payment, checkoutKey, tendered, proofName }) {
  // عميل بلا قطع لا يُحفظ: خصمه كان سيُطبَّق بصمت على زبون آخر بعد العودة.
  if (cart.length === 0) {
    clearPosDraft();
    return;
  }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
      userId, cart, customer, payment, checkoutKey, tendered, proofName,
    }));
  } catch {
    // التخزين ممتلئ أو محجوب: البيع يعمل كالمعتاد بلا حفظ.
  }
}

// حفظ الصورة غير متزامن: رقم آخر طلب يمنع كتابة صورة أُزيلت أو بيع انتهى.
let proofSeq = 0;

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dropProof() {
  proofSeq += 1;
  sessionStorage.removeItem(PROOF_KEY);
}

/** يحفظ صورة الإشعار مع المسودة، أو يزيلها إن كانت `file` فارغة. */
export async function saveDraftProof(userId, file) {
  try {
    dropProof();
    if (!file) return;
    const seq = proofSeq;
    const small = await prepareProofImage(file, MAX_DRAFT_PROOF_BYTES);
    // متصفح لا يصغّر الصور: لا نملأ التخزين على حساب السلة نفسها.
    if (small.size > MAX_DRAFT_PROOF_BYTES) return;
    const dataUrl = await toDataUrl(small);
    if (seq !== proofSeq) return;
    sessionStorage.setItem(PROOF_KEY, JSON.stringify({ userId, name: small.name, dataUrl }));
  } catch {
    // لا متسع أو الصورة تالفة: تبقى مع البيع الحالي، ولا تُستعاد بعد تحديث الصفحة.
  }
}

/** صورة الإشعار المحفوظة مع مسودة هذا المستخدم، أو null. */
export function loadDraftProof(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PROOF_KEY));
    if (!saved || saved.userId !== userId) return null;
    const [, type, base64] = saved.dataUrl.match(/^data:([^;,]+);base64,(.+)$/);
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return new File([bytes], saved.name, { type });
  } catch {
    return null;
  }
}

export function clearPosDraft() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
    dropProof();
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
