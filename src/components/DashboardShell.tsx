'use client';

import { useEffect, useLayoutEffect, useMemo, useState, useRef, Suspense, type ReactNode } from 'react';
import { Boxes, FileText, LayoutDashboard, LogOut, Menu, Settings, Tags, Wrench } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { useLoginTransition } from '@/providers/login-transition';
import { DashboardContext } from '@/providers/dashboard';
import { useDraftNavigation } from '@/hooks/use-draft-navigation';
import { sectionActive } from '@/lib/admin-routing';
import type { Language } from '@/types/api';

const sections = [
  ['/', 'نظرة عامة', 'Overview', LayoutDashboard],
  ['/products', 'المنتجات', 'Products', Boxes],
  ['/requests', 'طلبات العملاء', 'Customer requests', FileText],
  ['/taxonomy', 'الفئات والعلامات', 'Categories & brands', Tags],
  ['/taxonomy/use-case-tags', 'استخدامات المنتجات', 'Product Uses', Tags],
  ['/offers', 'العروض', 'Offers', Tags],
  ['/banners', 'البانرات', 'Banners', Menu],
  ['/services', 'الخدمات', 'Services', Wrench],
  ['/media', 'الوسائط', 'Media', Menu],
  ['/settings', 'الإعدادات', 'Settings', Settings],
] as const;

export default function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const transition = useLoginTransition();
  const [loginId] = useState(transition.userId);
  const [lang, setLang] = useState<Language>(() => {
    try { return loginId && localStorage.getItem('admin-language') === 'en' ? 'en' : 'ar'; }
    catch { return 'ar'; }
  });
  const [ownerId, setOwnerId] = useState(loginId);
  const clearTransition = transition.setUserId;
  const [failure, setFailure] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const sessionCheck = useRef<ReturnType<typeof authClient.getSession> | null>(null);
  const sessionChannel = useRef<BroadcastChannel | null>(null);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menuPath, setMenuPath] = useState('');
  const menuOpen = menuPath === path;
  useLayoutEffect(() => {
    const element = header.current;
    if (!element) return;
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty('--admin-header-height', element.getBoundingClientRect().height + 'px');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => { observer.disconnect(); root.style.removeProperty('--admin-header-height'); };
  }, []);
  const ar = lang === 'ar';
  const context = useMemo(() => ({ lang, ownerId, setDirty, setBusy }), [lang, ownerId]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
  }, [lang, ar]);
  useEffect(() => {
    let current = true;
    function login() {
      current = false;
      setOwnerId('');
      router.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));
    }
    async function check() {
      try {
        if (loginId) {
          clearTransition('');
          return;
        }
        const result = await (sessionCheck.current ??= authClient.getSession());
        if (!current) return;
        try {
          if (localStorage.getItem('admin-language') === 'en') setLang('en');
        } catch {
          // The interface still works when browser preferences cannot be stored.
        }
        const confirmedId = result?.data?.user?.id;
        if (result?.error) setFailure(true);
        else if (confirmedId) setOwnerId(confirmedId);
        else login();
      } catch {
        if (current) setFailure(true);
      }
    }
    void check();
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('pixel-admin-session');
    sessionChannel.current = channel;
    if (channel)
      channel.onmessage = (event) => {
        if (event.data === 'signed-out') login();
      };
    function restored(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener('pageshow', restored);
    window.addEventListener('pixel-store-admin-session-invalid', login);
    return () => {
      current = false;
      channel?.close();
      sessionChannel.current = null;
      window.removeEventListener('pageshow', restored);
      window.removeEventListener('pixel-store-admin-session-invalid', login);
    };
  }, [router, attempt, loginId, clearTransition]);
  useDraftNavigation(dirty, busy, ar);
  const activeSection = sections.filter(([href]) => sectionActive(path, href)).at(-1)?.[0];
  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="admin-shell min-h-screen bg-[#eceaf2] text-[#111318]">
      <header ref={header} className="admin-header flex items-center justify-between gap-4 border-b-4 border-[#111318] bg-white px-5 py-4">
        <div>
          <p className="font-black tracking-[.2em] text-[#8e4deb]">PIXEL STORE</p>
          <p className="text-xs font-bold text-slate-500">{ar ? 'لوحة الإدارة' : 'Store administration'}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const next = ar ? 'en' : 'ar';
              setLang(next);
              try {
                localStorage.setItem('admin-language', next);
              } catch {
                // Keep the language for this mounted dashboard.
              }
            }}
            className="rounded border px-3 py-2 text-sm font-bold"
          >
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button
            disabled={!ownerId || dirty || busy || signingOut}
            onClick={async () => {
              setSigningOut(true);
              setLogoutFailed(false);
              try {
                const result = await authClient.signOut();
                if (result.error) throw new Error('Sign-out failed');
                setOwnerId('');
                sessionChannel.current?.postMessage('signed-out');
                window.location.replace('/login');
              } catch {
                setLogoutFailed(true);
              } finally {
                setSigningOut(false);
              }
            }}
            className="inline-flex items-center gap-2 rounded bg-[#111318] px-3 py-2 text-sm font-bold text-white"
          >
            <LogOut className="size-4" />
            {ar ? 'تسجيل الخروج' : 'Sign out'}
          </button>
        </div>
      </header>
      <div className="admin-columns grid lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="admin-sidebar bg-[#111318] px-3 text-white" onKeyDown={event => {
          if (event.key === 'Escape' && menuOpen) { setMenuPath(''); menuButton.current?.focus(); }
        }}>
          {ownerId && <button ref={menuButton} type="button" className="flex items-center gap-2 font-bold lg:hidden"
            aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => setMenuPath(menuOpen ? '' : path)}>
            <Menu aria-hidden="true" className="size-5" />{ar ? 'القائمة' : 'Menu'}
          </button>}
          {ownerId && <nav id="admin-navigation" className={`admin-navigation ${menuOpen ? 'grid' : 'hidden'} gap-1 lg:grid`}>
            {sections.map(([href, arabic, english, Icon]) => (
              <Link
                key={href}
                onClick={() => setMenuPath('')}
                href={href}
                prefetch={false}
                aria-current={activeSection === href ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm font-bold ${activeSection === href ? 'bg-[#8e4deb]' : 'hover:bg-white/10'}`}
              >
                <Icon className="size-4" />
                {ar ? arabic : english}
              </Link>
            ))}
          </nav>}
        </aside>
        <main className="m-3 min-w-0 self-start rounded-2xl lg:m-5 bg-[#f8f7fa] p-4 shadow-sm sm:p-7">
          {logoutFailed && (
            <p role="alert" className="p-3 text-rose-800">
              {ar ? 'تعذّر تسجيل الخروج. أعد المحاولة.' : 'Could not sign out. Try again.'}
            </p>
          )}
          {!ownerId ? failure ? (
            <div role="alert">{ar ? 'تعذّر التحقق من الجلسة.' : 'Could not verify session.'}{' '}
              <button className="underline" onClick={() => { sessionCheck.current = null; setFailure(false); setAttempt(x => x + 1); }}>
                {ar ? 'إعادة المحاولة' : 'Retry'}
              </button>
            </div>
          ) : <p role="status" className="text-sm text-slate-500">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p> : <DashboardContext.Provider value={context}>
            <Suspense fallback={<p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>}>
              {children}
            </Suspense>
          </DashboardContext.Provider>}
        </main>
      </div>
    </div>
  );
}
