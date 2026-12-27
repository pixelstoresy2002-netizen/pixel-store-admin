'use client';

import { useEffect, useState } from 'react';
import { Boxes, FileText, LayoutDashboard, LogOut, Menu, Settings, ShieldAlert, Tags, Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { authClient } from '@/lib/auth-client';
import ProductManagement from './ProductManagement';
import RequestManagement from './RequestManagement';
import AdminSettingsView from './AdminSettingsView';
import AdminResourceManager from './AdminResourceManager';
import MediaManagement from './MediaManagement';
import DashboardOverview from './DashboardOverview';
import type { Language } from '@/types/api';

type Tab = 'overview' | 'products' | 'requests' | 'categories' | 'offers' | 'banners' | 'services' | 'media' | 'settings';

const copy = {
  en: { overview: 'Overview', products: 'Products', requests: 'Customer requests', categories: 'Categories & brands', offers: 'Offers', banners: 'Banners', services: 'Services', media: 'Media', settings: 'Settings', signOut: 'Sign out', loading: 'Checking session…', unauthorized: 'Your session is unavailable or no longer authorized.', live: 'Live API', unavailable: 'This screen is preserved, but its persistence API has not been implemented yet.', retry: 'Retry', create: 'Add product', save: 'Save', cancel: 'Cancel', search: 'Search products or SKU', noProducts: 'No products match these filters.', noRequests: 'No customer requests.', saving: 'Saving…', price: 'Price', status: 'Status', notes: 'Internal notes', requestId: 'Request ID' },
  ar: { overview: 'نظرة عامة', products: 'المنتجات', requests: 'طلبات العملاء', categories: 'الفئات والعلامات', offers: 'العروض', banners: 'البانرات', services: 'الخدمات', media: 'الوسائط', settings: 'الإعدادات', signOut: 'تسجيل الخروج', loading: 'جارٍ التحقق من الجلسة…', unauthorized: 'الجلسة غير متاحة أو لم تعد مخوّلة.', live: 'واجهة API مباشرة', unavailable: 'تم الحفاظ على هذه الشاشة، لكن واجهة الحفظ الخاصة بها لم تُنفذ بعد.', retry: 'إعادة المحاولة', create: 'إضافة منتج', save: 'حفظ', cancel: 'إلغاء', search: 'البحث بالاسم أو SKU', noProducts: 'لا توجد منتجات مطابقة.', noRequests: 'لا توجد طلبات عملاء.', saving: 'جارٍ الحفظ…', price: 'السعر', status: 'الحالة', notes: 'ملاحظات داخلية', requestId: 'معرّف الطلب' },
} as const;

export default function AdminDashboardClient() {
  const router = useRouter(); const [lang, setLang] = useState<Language>('ar'); const [tab, setTab] = useState<Tab>('overview'); const [checking, setChecking] = useState(true); const [authorized, setAuthorized] = useState(false); const [requestDirty, setRequestDirty] = useState(false); const [productSaving, setProductSaving] = useState(false); const [productEditing, setProductEditing] = useState(false); const [settingsDirty, setSettingsDirty] = useState(false); const [resourceEditing, setResourceEditing] = useState(false);
  const [mediaOwnerId, setMediaOwnerId] = useState('');
  const t = copy[lang];
  useEffect(() => { let current = true; void authClient.getSession().then((result) => { if (!current) return; setMediaOwnerId(result.data?.user?.id ?? ''); setAuthorized(Boolean(result.data?.user)); setChecking(false); }).catch(() => { if (current) { setAuthorized(false); setChecking(false); } }); return () => { current = false; }; }, []);
  useEffect(() => {
    const onSessionInvalid = () => { setAuthorized(false); router.replace('/login'); };
    window.addEventListener('pixel-store-admin-session-invalid', onSessionInvalid);
    return () => window.removeEventListener('pixel-store-admin-session-invalid', onSessionInvalid);
  }, [router]);
  const nav: Array<[Tab, string, React.ComponentType<{ className?: string }>]> = [['overview', t.overview, LayoutDashboard], ['products', t.products, Boxes], ['requests', t.requests, FileText], ['categories', t.categories, Tags], ['offers', t.offers, Tags], ['banners', t.banners, Menu], ['services', t.services, Wrench], ['media', t.media, Menu], ['settings', t.settings, Settings]];
  if (checking) return <main className="grid min-h-screen place-items-center pixel-grid">{t.loading}</main>;
  if (!authorized) return <main className="grid min-h-screen place-items-center p-6 pixel-grid"><div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-xl"><ShieldAlert className="mx-auto size-10 text-[#ef875d]" /><h1 className="mt-4 text-xl font-black">{t.unauthorized}</h1><button onClick={() => router.replace('/login')} className="mt-5 rounded-lg bg-[#111318] px-4 py-2 font-bold text-white">{lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</button></div></main>;
  return <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#eceaf2] text-[#111318]"><header className="flex items-center justify-between gap-4 border-b-4 border-[#111318] bg-white px-5 py-4"><div><p className="font-black tracking-[.2em] text-[#8e4deb]">PIXEL STORE</p><p className="text-xs font-bold text-slate-500">ADMIN · {t.live}</p></div><div className="flex items-center gap-2"><button onClick={() => setLang((current) => current === 'ar' ? 'en' : 'ar')} className="rounded border px-3 py-2 text-sm font-bold">{lang === 'ar' ? 'EN' : 'ع'}</button><button disabled={requestDirty || productSaving || productEditing || settingsDirty || resourceEditing} onClick={() => void authClient.signOut().finally(() => router.replace('/login'))} className="inline-flex items-center gap-2 rounded bg-[#111318] px-3 py-2 text-sm font-bold text-white"><LogOut className="size-4" />{t.signOut}</button></div></header><div className="mx-auto grid max-w-7xl gap-5 p-5 lg:grid-cols-[220px_1fr]"><aside className="rounded-xl bg-[#111318] p-3 text-white"><nav className="grid gap-1">{nav.map(([id, label, Icon]) => <button key={id} disabled={(requestDirty && id !== 'requests') || ((productSaving || productEditing) && id !== 'products') || (settingsDirty && id !== 'settings') || (resourceEditing && id !== tab)} onClick={() => setTab(id)} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm font-bold disabled:opacity-40 ${tab === id ? 'bg-[#8e4deb]' : 'hover:bg-white/10'}`}><Icon className="size-4" />{label}</button>)}</nav></aside><main className="min-w-0 rounded-2xl bg-[#f8f7fa] p-4 shadow-sm sm:p-7">{tab === 'overview' && <DashboardOverview lang={lang} onNavigate={setTab} />}{tab === 'products' && <ProductManagement lang={lang} onSavingChange={setProductSaving} onEditingChange={setProductEditing} />}{tab === 'requests' && <RequestManagement lang={lang} onDirtyChange={setRequestDirty} />}{tab === 'media' && <MediaManagement ownerId={mediaOwnerId} lang={lang} onEditingChange={setResourceEditing} />}{tab === 'settings' && <AdminSettingsView lang={lang} onDirtyChange={setSettingsDirty} />}{(['categories', 'offers', 'banners', 'services'] as Tab[]).includes(tab) && <AdminResourceManager key={tab} lang={lang} initialKind={tab as 'categories' | 'offers' | 'banners' | 'services'} onEditingChange={setResourceEditing} />}</main></div></div>;
}
