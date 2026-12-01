import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api';
import { Loader2, ArrowRight } from 'lucide-react';

export default function Signup({ setUser }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const res = await api.post('/signup', { email: trimmedEmail, password });

      const token = res.data?.session_id;
      if (token) {
        localStorage.setItem('session_id', token);
      }

      if (res.data?.user) {
        setUser(res.data.user);
      } else if (res.data?.id) {
        setUser(res.data);
      } else {
        const meRes = await api.get('/me');
        setUser(meRes.data);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-bone dark:bg-zinc-950 py-14 sm:py-20 px-4 transition-colors duration-300">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-10">
          <p className="lab-label text-[11px] text-smoke dark:text-zinc-500 mb-3">
            ExpiryTrack · New Account
          </p>
          <h1 className="text-4xl sm:text-[48px] font-medium tracking-tightest text-ink dark:text-zinc-100 leading-[1.11] mb-3">
            Start <span className="text-gradient-iris">tracking.</span>
          </h1>
          <p className="text-smoke dark:text-zinc-400 text-base sm:text-lg font-normal">
            Never miss a validity date again.
          </p>
        </div>

        <div className="bg-paper dark:bg-zinc-900 p-8 rounded-2xl border border-ink/5 dark:border-zinc-800 transition-colors duration-300">
          {error && (
            <div className="mb-6 p-4 bg-blush dark:bg-red-950/60 border border-ink/5 dark:border-red-800 text-ink dark:text-red-300 rounded-xl text-sm font-normal flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0"></span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-bone dark:bg-zinc-800 border border-ink/10 dark:border-zinc-700 focus:border-ink dark:focus:border-zinc-400 focus:bg-paper dark:focus:bg-zinc-900 rounded-lg outline-none transition-colors text-ink dark:text-zinc-100 placeholder-smoke/60 dark:placeholder-zinc-600"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-bone dark:bg-zinc-800 border border-ink/10 dark:border-zinc-700 focus:border-ink dark:focus:border-zinc-400 focus:bg-paper dark:focus:bg-zinc-900 rounded-lg outline-none transition-colors text-ink dark:text-zinc-100 placeholder-smoke/60 dark:placeholder-zinc-600"
                placeholder="Min 8 chars, upper, lower & number"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-ink dark:bg-zinc-100 text-paper dark:text-ink font-medium py-3.5 px-6 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 text-sm tracking-tightest"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Creating Account...</>
              ) : (
                <>Create Account <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>
        </div>

        <p className="mt-8 text-center text-smoke dark:text-zinc-500 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-ink dark:text-zinc-200 font-medium hover:underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
