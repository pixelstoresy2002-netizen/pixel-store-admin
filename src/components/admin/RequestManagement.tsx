'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { apiRequest, ApiError } from '@/lib/api';
import { hasRequestFilters, requestDraftPayload, requestListQuery } from '@/lib/request-history';
import { paginationState } from '@/lib/pagination';
import type { AdminCustomerRequest, CustomerRequestStatus, Language, Pagination } from '@/types/api';
import RequestHistoryDetails from './RequestHistoryDetails';

const statuses: CustomerRequestStatus[] = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
const labels: Record<CustomerRequestStatus, Record<Language, string>> = {
  NEW: { ar: 'جديد', en: 'New' }, CONTACTED: { ar: 'تم التواصل', en: 'Contacted' }, IN_PROGRESS: { ar: 'قيد المعالجة', en: 'In progress' }, COMPLETED: { ar: 'مكتمل', en: 'Completed' }, CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
};
const copy = {
  ar: { title: 'طلبات العملاء', search: 'البحث في الطلبات', filter: 'الحالة', all: 'كل الحالات', loading: 'جارٍ تحميل الطلبات…', empty: 'لا توجد طلبات مطابقة.', retry: 'إعادة المحاولة', notes: 'ملاحظات داخلية', save: 'حفظ التغييرات', saving: 'جارٍ الحفظ…', cancel: 'تجاهل التغييرات', unsaved: 'احفظ التغييرات أو تجاهلها قبل تعديل طلب آخر أو الانتقال بين الصفحات.', previous: 'الصفحة السابقة', next: 'الصفحة التالية', reload: 'تجاهل المسودة وتحديث القائمة', conflict: 'تغيّر الطلب. احتفظ بملاحظاتك ثم حدّث القائمة قبل إعادة المحاولة.', tooLong: 'الملاحظات الداخلية لا تتجاوز 2000 حرف.', forbidden: 'ليس لديك صلاحية لهذه العملية أو أن مصدر الطلب غير مسموح.', invalid: 'رفضت الواجهة البيانات. تحقق من الحالة والملاحظات.', failed: 'تعذّر تحميل الطلب أو حفظه. أعد المحاولة.', requestId: 'معرّف الطلب' },
  en: { title: 'Customer requests', search: 'Search requests', filter: 'Status', all: 'All statuses', loading: 'Loading requests…', empty: 'No requests match these filters.', retry: 'Retry', notes: 'Internal notes', save: 'Save changes', saving: 'Saving…', cancel: 'Discard changes', unsaved: 'Save or discard changes before editing another request or changing pages.', previous: 'Previous page', next: 'Next page', reload: 'Discard draft and refresh list', conflict: 'The request changed. Keep a copy of your notes, then refresh the list before retrying.', tooLong: 'Internal notes must be at most 2,000 characters.', forbidden: 'You do not have permission for this operation, or the request origin is not allowed.', invalid: 'The API rejected the fields. Check the status and notes.', failed: 'Could not load or save the request. Try again.', requestId: 'Request ID' },
} as const;

function errorText(reason: unknown, lang: Language): string {
  const t = copy[lang];
  if (reason instanceof Error && reason.message === 'NOTES_TOO_LONG') return t.tooLong;
  if (reason instanceof ApiError) {
    const message = reason.code === 'REQUEST_CONFLICT' ? t.conflict : reason.status === 403 ? t.forbidden : reason.code === 'VALIDATION_ERROR' ? t.invalid : `${t.failed} ${reason.message}`;
    return `${message}${reason.requestId ? ` · ${t.requestId}: ${reason.requestId}` : ''}`;
  }
  return t.failed;
}

function RequestCard({ item, lang, locked, onDirty, onSaved, onReload }: { item: AdminCustomerRequest; lang: Language; locked: boolean; onDirty: (dirty: boolean) => void; onSaved: (item: AdminCustomerRequest) => void; onReload: () => void }) {
  const t = copy[lang];
  const titleId = useId();
  const errorId = useId();
  const productName = item.productName?.[lang] || item.productName?.ar || '—';
  const [status, setStatus] = useState(item.status);
  const [notes, setNotes] = useState(item.adminNotes ?? '');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const dirty = status !== item.status || notes !== (item.adminNotes ?? '');
  function update(nextStatus: CustomerRequestStatus, nextNotes: string) {
    setStatus(nextStatus); setNotes(nextNotes); setError(null);
    onDirty(nextStatus !== item.status || nextNotes !== (item.adminNotes ?? ''));
  }
  async function save() {
    if (savingRef.current) return;
    try {
      const payload = requestDraftPayload(item, status, notes);
      if (!payload) return;
      savingRef.current = true; setSaving(true); setError(null);
      const response = await apiRequest<{ item: AdminCustomerRequest }>('/api/admin/customer-requests', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      onSaved(response.data.item); onDirty(false);
    } catch (reason) { setError(reason ?? new Error('Unknown')); }
    finally { savingRef.current = false; setSaving(false); }
  }
  return <article aria-labelledby={titleId} aria-busy={saving} className="rounded-xl border border-slate-200 bg-white p-5 text-start">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id={titleId} className="font-bold">{productName}</h2><p className="text-xs text-slate-500"><span dir="ltr">{item.productSku}</span> · {new Date(item.createdAt).toLocaleString(lang === 'ar' ? 'ar' : 'en-US')}</p></div>
      <label className="text-sm font-medium">{t.filter}<select aria-label={`${t.filter} — ${productName} (${item.customerName})`} aria-describedby={error ? errorId : undefined} disabled={locked || saving} value={status} onChange={(event) => update(event.target.value as CustomerRequestStatus, notes)} className="ms-2 rounded border border-slate-300 bg-white px-2 py-1">{statuses.map((value) => <option value={value} key={value}>{labels[value][lang]}</option>)}</select></label></div>
    <p className="mt-3 text-sm"><b>{item.customerName}</b> · <span dir="ltr">{item.customerPhone}</span></p>{item.note && <p className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 text-sm">{item.note}</p>}
    <label className="mt-3 block text-sm font-medium">{t.notes}<textarea aria-label={`${t.notes} — ${productName} (${item.customerName})`} aria-describedby={error ? errorId : undefined} aria-invalid={error instanceof Error && error.message === 'NOTES_TOO_LONG' ? true : undefined} disabled={locked || saving} maxLength={2000} value={notes} onChange={(event) => update(status, event.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2" rows={2} /></label>
    <RequestHistoryDetails item={item} lang={lang} />
    {Boolean(error) && <div role="alert" className="mt-3 rounded bg-rose-50 p-3 text-sm text-rose-800"><span id={errorId}>{errorText(error, lang)}</span> <button type="button" disabled={saving} onClick={onReload} className="ms-2 font-bold underline">{t.reload}</button></div>}
    <div className="mt-3 flex flex-wrap gap-2"><button type="button" aria-label={`${saving ? t.saving : t.save} — ${productName} (${item.customerName})`} disabled={!dirty || locked || saving} onClick={() => void save()} className="rounded-lg bg-[#111318] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? t.saving : t.save}</button><button type="button" aria-label={`${t.cancel} — ${productName} (${item.customerName})`} disabled={!dirty || locked || saving} onClick={() => { update(item.status, item.adminNotes ?? ''); }} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{t.cancel}</button></div>
  </article>;
}

export default function RequestManagement({ lang, onDirtyChange }: { lang: Language; onDirtyChange: (dirty: boolean) => void }) {
  const t = copy[lang];
  const [data, setData] = useState<{ items: AdminCustomerRequest[]; pagination: Pagination }>();
  const [search, setSearch] = useState(''); const [status, setStatus] = useState<CustomerRequestStatus | ''>(''); const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null); const [dirtyId, setDirtyId] = useState<string | null>(null);
  const requestRef = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++requestRef.current; setLoading(true); setError(null);
    try { const response = await apiRequest<{ items: AdminCustomerRequest[]; pagination: Pagination }>(`/api/admin/customer-requests?${requestListQuery(page, search, status)}`, {}, signal);
      if (request === requestRef.current && !signal?.aborted) setData(response.data);
    } catch (reason) { if (request === requestRef.current && !signal?.aborted) setError(reason ?? new Error('Unknown')); }
    finally { if (request === requestRef.current && !signal?.aborted) setLoading(false); }
  }, [page, search, status]);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 180); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load]);
  function changeFilter(action: () => void) { requestRef.current++; setLoading(true); setError(null); action(); }
  const pages = paginationState(page, data?.pagination.totalPages ?? 0);
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5 text-start"><div><h1 className="text-2xl font-black">{t.title}</h1>{!loading && !error && data && <p role="status" className="text-sm text-slate-500">{lang === 'ar' ? 'عدد النتائج' : 'Results'}: {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(data.pagination.total)}</p>}</div>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">{t.search}<input disabled={Boolean(dirtyId)} maxLength={120} value={search} onChange={(event) => changeFilter(() => { setPage(1); setSearch(event.target.value); })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm font-medium">{t.filter}<select disabled={Boolean(dirtyId)} value={status} onChange={(event) => changeFilter(() => { setPage(1); setStatus(event.target.value as CustomerRequestStatus | ''); })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">{t.all}</option>{statuses.map((value) => <option key={value} value={value}>{labels[value][lang]}</option>)}</select></label></div>
    <button type="button" disabled={Boolean(dirtyId) || !hasRequestFilters(search, status)} onClick={() => changeFilter(() => { setSearch(''); setStatus(''); setPage(1); })} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">{lang === 'ar' ? 'إعادة ضبط التصفية' : 'Reset filters'}</button>
    {dirtyId && <p role="note" className="text-sm text-amber-800">{t.unsaved} {lang === 'ar' ? 'التنقل داخل الإدارة متوقف حتى ذلك الحين.' : 'Dashboard navigation is disabled until then.'}</p>}
    {Boolean(error) && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{errorText(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></div>}
    {loading ? <p role="status" className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">{t.loading}</p> : !error && data && <div className="space-y-3">{data.items.map((item) => <RequestCard key={`${item.id}:${item.updatedAt}`} item={item} lang={lang} locked={Boolean(dirtyId && dirtyId !== item.id)} onDirty={(dirty) => { setDirtyId(dirty ? item.id : null); onDirtyChange(dirty); }} onSaved={() => { void load(); }} onReload={() => { setDirtyId(null); onDirtyChange(false); void load(); }} />)}{!data.items.length && <p className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">{t.empty}</p>}</div>}
    {!loading && !error && data && pages.show && <div className="flex justify-center gap-3"><button type="button" aria-label={t.previous} disabled={!pages.canPrevious || Boolean(dirtyId)} onClick={() => changeFilter(() => setPage(page - 1))} className="rounded border px-3 py-1 disabled:opacity-50">{lang === 'ar' ? '→' : '←'}</button><span dir="ltr">{page}/{pages.lastPage}</span><button type="button" aria-label={t.next} disabled={!pages.canNext || Boolean(dirtyId)} onClick={() => changeFilter(() => setPage(page + 1))} className="rounded border px-3 py-1 disabled:opacity-50">{lang === 'ar' ? '←' : '→'}</button></div>}
  </section>;
}
