/**
 * الأعداد والكميات والنسب بأرقام المبالغ نفسها (٠١٢)، فلا يجتمع في السطر الواحد
 * «٢٥٫٠٠ × 2». الأكواد تبقى لاتينية: رقم القطعة والباركود والهاتف ورقم الفاتورة.
 */
const FORMAT = new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 1 });

export function formatNumber(value) {
  return FORMAT.format(Number(value) || 0);
}
