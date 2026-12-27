/** أصناف المتجر العام المشتركة: ثيم فاتح، والفيروزي للأفعال، والأحمر للحذف والأخطاء فقط. */
const BUTTON = 'inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-sm font-bold transition-colors '
  + 'cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const STORE_PRIMARY = `${BUTTON} bg-primary-600 hover:bg-primary-700 text-white`;
export const STORE_SECONDARY = `${BUTTON} bg-white hover:bg-gray-100 text-dal-dark border border-gray-300`;
export const STORE_CARD = 'bg-white border border-gray-200 rounded-2xl';
export const STORE_BADGE = 'inline-block px-2 py-0.5 rounded-lg bg-primary-50 text-primary-700 text-xs font-semibold';
// 16px على الهاتف: أصغر منها يكبّر Safari الصفحة عند الكتابة.
export const STORE_INPUT = 'w-full h-11 px-3 rounded-xl bg-white border border-gray-300 text-dal-dark text-base md:text-sm '
  + 'placeholder-gray-500 focus:border-primary-600';
export const STORE_LABEL = 'block text-sm font-semibold text-slate-700 mb-1.5';
