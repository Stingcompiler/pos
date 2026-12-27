import { useState } from 'react';
import { Loader2, Pencil, Plus, Save, Trash2, UserCheck, UserX } from 'lucide-react';
import api from '../api/axios';
import { ErrorState } from '../components/cash/PageStates';
import ModalShell from '../components/sales/ModalShell';
import Pagination from '../components/sales/Pagination';
import { useAuth } from '../context/useAuth';
import usePagedList from '../hooks/usePagedList';
import confirmAction from '../utils/confirmAction';
import { apiErrorMessage } from '../utils/api';
import Form, { FieldError } from '../components/Form';

const PAGE_SIZE = 25;
const EMPTY_FORM = { username: '', password: '', first_name: '', last_name: '', email: '', role: 'employee' };
const INPUT_CLASS = 'w-full px-3 py-2.5 rounded-xl bg-surface-900/50 border border-white/10 text-white text-sm focus:border-primary-500 transition-colors disabled:opacity-50';
const ICON_BUTTON = 'p-2 rounded-lg text-surface-400 transition-all';

export default function Users() {
  const { user: me } = useAuth();
  const { items: users, count, page, setPage, loading, error: listError, reload: load } = usePagedList('users/', { pageSize: PAGE_SIZE });
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null); // null = مستخدم جديد
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const openModal = (target) => {
    setEditing(target);
    setForm(target
      ? { ...EMPTY_FORM, first_name: target.first_name, last_name: target.last_name, role: target.role }
      : EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        const changes = { first_name: form.first_name, last_name: form.last_name, role: form.role };
        // فارغة = بلا تغيير.
        if (form.password) changes.password = form.password;
        await api.patch(`users/${editing.id}/`, changes);
      } else {
        await api.post('users/', form);
      }
      setShowModal(false);
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر حفظ المستخدم.'));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (question, request, fallback) => {
    if (question && !(await confirmAction(question))) return;
    setPageError('');
    try {
      await request();
      load();
    } catch (err) {
      setPageError(apiErrorMessage(err, fallback));
    }
  };

  const toggleActive = (target) => runAction(
    target.is_active ? {
      title: `تعطيل حساب ${target.username}؟`,
      message: 'سيخرج من النظام فوراً ولن يستطيع الدخول. فواتيره تبقى كما هي.',
      confirmLabel: 'تعطيل الحساب',
    } : null,
    () => api.patch(`users/${target.id}/`, { is_active: !target.is_active }),
    'تعذّر تغيير حالة الحساب.',
  );

  const handleDelete = (target) => runAction(
    { title: `حذف المستخدم ${target.username} نهائياً؟`, message: 'لا يمكن التراجع عن الحذف.', confirmLabel: 'حذف المستخدم' },
    () => api.delete(`users/${target.id}/`),
    'تعذّر حذف المستخدم.',
  );

  const roleLabels = { manager:'مدير', supervisor:'مشرف', employee:'موظف' };
  const roleColors = { manager:'bg-primary-600/20 text-primary-300', supervisor:'bg-warning-500/20 text-warning-400', employee:'bg-accent-500/20 text-accent-400' };

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div><h1 className="text-xl font-bold text-white">المستخدمون</h1><p className="text-sm text-surface-400">إدارة الحسابات</p></div>
        </div>
        <button onClick={() => openModal(null)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-primary text-white font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all shadow-lg shadow-primary-600/20"><Plus className="w-4 h-4" /> إضافة مستخدم</button>
      </div>

      {pageError && <div role="alert" className="mb-4 p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm">{pageError}</div>}

      <div className="glass-card overflow-hidden"><div className="relative overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-white/5">
        <th className="px-5 py-4 text-right text-surface-400 font-medium">المستخدم</th>
        <th className="px-5 py-4 text-right text-surface-400 font-medium">الاسم</th>
        <th className="px-5 py-4 text-right text-surface-400 font-medium">الدور</th>
        <th className="px-5 py-4 text-right text-surface-400 font-medium">الحالة</th>
        <th className="px-5 py-4 text-center text-surface-400 font-medium">إجراءات</th>
      </tr></thead><tbody>
        {loading ? <tr><td colSpan="5" className="py-12 text-center"><Loader2 className="w-6 h-6 text-primary-500 animate-spin mx-auto" /></td></tr>
        : listError ? <tr><td colSpan="5"><ErrorState message={apiErrorMessage(listError, 'تعذّر تحميل المستخدمين.')} onRetry={load} /></td></tr>
        : users.length===0 ? <tr><td colSpan="5" className="py-12 text-center text-surface-400">لا يوجد مستخدمون</td></tr>
        : users.map(u=>(
          <tr key={u.id} className="border-b border-white/3 hover:bg-white/2 transition-colors">
            <td className="px-5 py-3.5 text-white font-medium">{u.username}</td>
            <td className="px-5 py-3.5 text-surface-300">{u.first_name} {u.last_name}</td>
            <td className="px-5 py-3.5"><span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${roleColors[u.role]}`}>{roleLabels[u.role]}</span></td>
            <td className="px-5 py-3.5">
              <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${u.is_active ? 'bg-success-500/10 text-success-400' : 'bg-danger-500/10 text-danger-400'}`}>
                {u.is_active ? 'نشط' : 'معطّل'}
              </span>
            </td>
            <td className="px-5 py-3.5 text-center whitespace-nowrap">
              <button type="button" onClick={() => openModal(u)} aria-label={`تعديل المستخدم ${u.username}`} title="تعديل أو تغيير كلمة المرور" className={`${ICON_BUTTON} hover:text-primary-300 hover:bg-primary-500/10`}><Pencil className="w-4 h-4" /></button>
              {u.id !== me?.id && (
                <>
                  <button type="button" onClick={() => toggleActive(u)} aria-label={`${u.is_active ? 'تعطيل' : 'تفعيل'} المستخدم ${u.username}`} title={u.is_active ? 'تعطيل الحساب' : 'تفعيل الحساب'} className={`${ICON_BUTTON} hover:text-warning-400 hover:bg-warning-500/10`}>
                    {u.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                  </button>
                  <button type="button" onClick={() => handleDelete(u)} aria-label={`حذف المستخدم ${u.username}`} title="حذف" className={`${ICON_BUTTON} hover:text-danger-400 hover:bg-danger-500/10`}><Trash2 className="w-4 h-4" /></button>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody></table></div></div>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} disabled={loading} noun="مستخدم" />
      </div>

      {showModal && (
        <ModalShell title={editing ? `تعديل ${editing.username}` : 'مستخدم جديد'} onClose={() => setShowModal(false)} busy={saving} maxWidth="max-w-md" closeOnBackdrop>
            {error && <div role="alert" className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm">{error}</div>}
            <Form onSubmit={handleSave} className="space-y-4">
              {!editing && (
                <div><label htmlFor="user-field-1" className="block text-sm text-surface-300 mb-1.5">اسم المستخدم *</label><input id="user-field-1" type="text" required value={form.username} onChange={e=>setForm({...form,username:e.target.value})} autoFocus className={INPUT_CLASS} dir="ltr" /><FieldError field="user-field-1" /></div>
              )}
              <div>
                <label htmlFor="user-field-2" className="block text-sm text-surface-300 mb-1.5">{editing ? 'كلمة مرور جديدة' : 'كلمة المرور *'}</label>
                <input id="user-field-2" type="password" autoComplete="new-password" required={!editing} minLength={8} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} aria-describedby={editing ? 'user-password-hint' : undefined} className={INPUT_CLASS} dir="ltr" />
                <FieldError field="user-field-2" />
                {editing && (
                  <p id="user-password-hint" className="mt-1 text-xs text-surface-400">
                    اتركها فارغة إن لم ترد تغييرها. تغييرها يُخرج {editing.id === me?.id ? 'حسابك' : 'المستخدم'} من كل الأجهزة.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4"><div><label htmlFor="user-field-3" className="block text-sm text-surface-300 mb-1.5">الاسم الأول</label><input id="user-field-3" type="text" value={form.first_name} onChange={e=>setForm({...form,first_name:e.target.value})} className={INPUT_CLASS} /></div><div><label htmlFor="user-field-4" className="block text-sm text-surface-300 mb-1.5">الاسم الأخير</label><input id="user-field-4" type="text" value={form.last_name} onChange={e=>setForm({...form,last_name:e.target.value})} className={INPUT_CLASS} /></div></div>
              <div><label htmlFor="user-field-5" className="block text-sm text-surface-300 mb-1.5">الدور *</label><select id="user-field-5" disabled={Boolean(editing) && editing.id === me?.id} value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className={INPUT_CLASS}><option value="employee">موظف</option><option value="supervisor">مشرف</option><option value="manager">مدير</option></select></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={()=>setShowModal(false)} className="px-4 py-2.5 rounded-xl bg-surface-800 text-surface-300 text-sm hover:bg-surface-700 transition-colors">إلغاء</button>
                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-all">{saving?<Loader2 className="w-4 h-4 animate-spin" />:<Save className="w-4 h-4" />} حفظ</button>
              </div>
            </Form>
        </ModalShell>
      )}
    </div>
  );
}
