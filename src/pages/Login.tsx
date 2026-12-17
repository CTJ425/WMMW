import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { useTheme } from '../lib/theme';
import { Icon } from '../components/Icon';

export const Login: React.FC = () => {
  const { session, loading, isUnauthorized } = useAuth();
  const { preference, setPreference, systemTheme } = useTheme();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const effectiveTheme = preference === 'auto' ? systemTheme : preference;
  const toggleTheme = () => {
    setPreference(effectiveTheme === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    if (!loading && session) {
      let target = '/';
      try {
        const saved = sessionStorage.getItem('post_login_redirect');
        if (saved) {
          sessionStorage.removeItem('post_login_redirect');
          if (saved.startsWith('/') && !saved.startsWith('//')) {
            target = saved;
          }
        }
      } catch {
        // Ignore storage errors
      }
      navigate(target, { replace: true });
    }
  }, [session, loading, navigate]);

  useEffect(() => {
    if (isUnauthorized) {
      setErrorMsg('此 Google 帳號未被授權使用，請聯絡管理員');
    }
  }, [isUnauthorized]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashString = window.location.hash.startsWith('#')
      ? window.location.hash.substring(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashString);

    const error = searchParams.get('error') || hashParams.get('error');
    const errorDesc =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error_code') ||
      hashParams.get('error_code');

    if (error || errorDesc) {
      const descLower = (errorDesc || '').toLowerCase();
      if (
        descLower.includes('whitelist') ||
        descLower.includes('not in the allowed emails') ||
        descLower.includes('database error saving new user') ||
        descLower.includes('not allowed') ||
        descLower.includes('unauthorized')
      ) {
        setErrorMsg('此 Google 帳號未被授權使用，請聯絡管理員');
      } else if (descLower.includes('access_denied') || descLower.includes('user cancelled')) {
        setErrorMsg('已取消 Google 登入程序');
      } else if (errorDesc) {
        setErrorMsg(errorDesc.replace(/\+/g, ' '));
      } else {
        setErrorMsg('登入發生錯誤，請稍後再試');
      }

      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {
        // Ignore history errors
      }
    }
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setErrorMsg(null);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + '/login',
        },
      });
      if (error) {
        setErrorMsg(error.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '登入發生錯誤');
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <main className="login">
      <div className="login-top">
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={effectiveTheme === 'dark' ? '切換為淺色外觀' : '切換為深色外觀'}
          title={effectiveTheme === 'dark' ? '切換為淺色外觀' : '切換為深色外觀'}
        >
          <Icon name={effectiveTheme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
      </div>

      <div className="login-card">
        <div className="login-brand">
          <img src="/icon.svg" alt="" className="login-mark" width={40} height={40} />
          <div className="login-pills" aria-hidden="true">
            <span className="login-pill login-pill-personal">
              <span className="login-dot" />
              個人帳本
            </span>
            <span className="login-pill login-pill-family">
              <span className="login-dot" />
              家庭共用
            </span>
          </div>
        </div>

        <h1 className="login-title">個人記帳</h1>
        <p className="login-tagline">家裡的收支，一人一本，也能一起記。</p>

        <div className="login-divider" aria-hidden="true" />

        <button
          type="button"
          className="login-btn"
          onClick={handleGoogleSignIn}
          disabled={loading || isSigningIn}
        >
          <Icon name="key" size={18} />
          <span>{isSigningIn ? '連線中...' : '使用 Google 帳號登入'}</span>
        </button>

        {errorMsg && (
          <p className="login-error" role="alert">
            {errorMsg}
          </p>
        )}

        <small className="login-note">只有白名單內的帳號可以登入。需要加入請找管理員。</small>
      </div>
    </main>
  );
};

export default Login;
