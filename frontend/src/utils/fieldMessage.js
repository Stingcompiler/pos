/** رسالة عربية لحقل رفضه تحقق المتصفح؛ رسائل المتصفح نفسها تظهر بلغة الجهاز. */
export default function fieldMessage(field) {
  const { validity } = field;
  if (validity.badInput) return 'اكتب رقماً صحيحاً';
  if (validity.valueMissing) return field.tagName === 'SELECT' ? 'اختر من القائمة' : 'هذا الحقل مطلوب';
  if (validity.typeMismatch) {
    return field.type === 'email' ? 'اكتب بريداً صحيحاً مثل name@example.com' : 'الصيغة غير صحيحة';
  }
  if (validity.rangeUnderflow) return Number(field.min) === 0 ? 'لا يُقبل رقم سالب' : `أقل قيمة مقبولة ${field.min}`;
  if (validity.rangeOverflow) return `أعلى قيمة مقبولة ${field.max}`;
  if (validity.stepMismatch) {
    const decimals = (field.step.split('.')[1] || '').length;
    return decimals ? `أقصى عدد للخانات العشرية ${decimals}` : 'اكتب رقماً بلا كسور';
  }
  if (validity.tooShort) return `اكتب ${field.minLength} أحرف على الأقل`;
  return 'القيمة غير صحيحة';
}
