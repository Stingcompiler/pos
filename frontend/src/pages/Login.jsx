import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Eye, EyeOff, Loader2, AlertCircle, PlayCircle } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import api from '../api/axios';
import Form, { FieldError } from '../components/Form';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const { login } = useAuth();
  const navigate = useNavigate();

  // نسخة العرض فقط: الخادم يعيد حسابات التجربة لتظهر هنا بزر دخول مباشر.
  useEffect(() => {
    let active = true;
    api.get('public/settings/')
      .then(({ data }) => { if (active) setDemoAccounts(data.demo_accounts || []); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const signIn = async (user, pass) => {
    setError('');
    setLoading(true);

    try {
      const userData = await login(user, pass);
      // Redirect based on role
      if (userData.role === 'employee') {
        navigate('/pos', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'حدث خطأ أثناء تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    signIn(username, password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-950 relative overflow-hidden">
      {/* Background Decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-1/4 w-96 h-96 rounded-full bg-primary-600/8 blur-[120px]" />
        <div className="absolute bottom-1/4 left-1/4 w-80 h-80 rounded-full bg-accent-500/6 blur-[100px]" />
        <div className="absolute top-0 left-0 w-full h-full"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Login Card */}
      <div className="w-full max-w-md mx-4 animate-scale-in relative z-10">
        <div className="glass-card p-8 sm:p-10">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <BrandMark className="w-16 h-16 mb-4 rounded-2xl ring-1 ring-white/10 shadow-lg shadow-primary-600/20" />
            <h1 className="text-2xl font-bold text-white">اسبير</h1>
            <p className="text-surface-400 mt-1">إدارة المخزون ونقطة البيع</p>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 mb-6 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-400 text-sm animate-fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <Form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-surface-300 mb-2">
                اسم المستخدم
              </label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-surface-900/50 border border-white/10 text-white
                  placeholder-surface-400 focus:border-primary-500 focus:ring-0 transition-colors duration-200"
                placeholder="أدخل اسم المستخدم"
                required
                autoFocus
                dir="ltr"
              />
              <FieldError field="login-username" />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-surface-300 mb-2">
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-xl bg-surface-900/50 border border-white/10 text-white
                    placeholder-surface-400 focus:border-primary-500 focus:ring-0 transition-colors duration-200"
                  placeholder="أدخل كلمة المرور"
                  required
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-surface-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <FieldError field="login-password" />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl gradient-primary text-white font-semibold text-base
                hover:opacity-90 active:scale-[0.98] transition-all duration-200
                disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2
                shadow-lg shadow-primary-600/30"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>جاري الدخول...</span>
                </>
              ) : (
                'تسجيل الدخول'
              )}
            </button>
          </Form>

          {demoAccounts.length > 0 && (
            <div className="mt-6 pt-6 border-t border-white/5 space-y-3">
              <p className="text-sm text-surface-300 text-center">
                نسخة تجريبية ببيانات وهمية تُعاد كل 3 ساعات — جرّب بأي دور:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((account) => (
                  <button
                    key={account.username}
                    type="button"
                    disabled={loading}
                    onClick={() => signIn(account.username, account.password)}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-surface-800 border border-white/10
                      text-white text-sm font-semibold hover:border-primary-500/50 transition disabled:opacity-50"
                  >
                    <PlayCircle className="w-4 h-4 text-primary-400" aria-hidden="true" />
                    دخول ك{account.role}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-surface-400 text-xs mt-6">
          نظام إدارة قطع غيار السيارات © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
