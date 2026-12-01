import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { LogOut, Plus as PlusIcon, Moon, Sun } from 'lucide-react';
import { useTheme } from '../ThemeContext';

function DotClusterLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="5" r="2" />
      <circle cx="13.5" cy="4.5" r="1.5" />
      <circle cx="10" cy="10" r="2.2" />
      <circle cx="4.5" cy="14.5" r="1.5" />
      <circle cx="14.5" cy="14" r="2" />
    </svg>
  );
}

export default function Navbar({ user, setUser }) {
  const navigate = useNavigate();
  const { dark, setDark } = useTheme();

  const handleLogout = async () => {
    try {
      await api.post('/logout');
    } catch (e) {
      console.error(e);
    } finally {
      localStorage.removeItem('session_id');
      setUser(null);
      navigate('/login');
    }
  };

  return (
    <header className="w-full bg-paper dark:bg-zinc-950 border-b border-ink/5 dark:border-zinc-800/80 transition-colors duration-300">
      <nav className="max-w-[1200px] mx-auto h-16 px-6 sm:px-12 flex items-center justify-between">
        <Link
          to="/"
          className="text-[19px] font-medium tracking-tightest text-ink dark:text-zinc-100 flex items-center gap-2.5 lowercase hover:opacity-80 transition-opacity"
        >
          <DotClusterLogo />
          <span>expirytrack</span>
        </Link>

        <div className="flex items-center gap-3 sm:gap-5">
          <button
            onClick={() => setDark(!dark)}
            className="p-2 rounded-full text-smoke dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-100 hover:bg-bone dark:hover:bg-zinc-900 transition-colors"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-4 sm:gap-6">
              <Link
                to="/dashboard"
                className="hidden sm:inline-block text-sm font-normal text-smoke dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-100 transition-colors"
              >
                Dashboard
              </Link>
              <span className="lab-label text-[11px] text-smoke dark:text-zinc-500 hidden md:inline-block">
                {user.email}
              </span>
              <Link
                to="/upload"
                className="flex items-center gap-1.5 bg-ink dark:bg-zinc-100 text-paper dark:text-ink px-5 py-2.5 rounded-full text-sm font-medium tracking-tightest hover:opacity-90 transition-opacity"
              >
                <PlusIcon className="w-4 h-4" /> Add Document
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-sm font-medium text-smoke dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-100 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 sm:gap-4 text-sm font-medium">
              <Link
                to="/login"
                className="text-ink dark:text-zinc-200 hover:opacity-70 transition-opacity px-3 py-2"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="bg-ink dark:bg-zinc-100 text-paper dark:text-ink px-6 py-2.5 rounded-full hover:opacity-90 transition-opacity"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
