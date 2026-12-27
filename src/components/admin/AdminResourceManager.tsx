'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { fetchResource, resourceDraft, resourceFields, ResourceMutationUncertain, ResourceValidationError, saveResource, type ResourceKind, type ResourceList, type ResourceRecord } from '@/lib/admin-resources';
import { paginationState } from '@/lib/pagination';
import type { Language } from '@/types/api';
import { GalleryValidationError, hydrateGallery, serializeGallery, type GalleryDraft } from '@/lib/gallery';
import GalleryEditor from './GalleryEditor';
import { ServiceContentError, hydrateServiceContent, serializeServiceContent, type ServiceContentRow, type ServiceContentItem } from '@/lib/service-content';
import CategoryRelationshipPicker from './CategoryRelationshipPicker';
import ServiceContentEditor from './ServiceContentEditor';
import SafeImage from './SafeImage';
import ReadyMediaPicker from './ReadyMediaPicker';
import { formatPublicOfferUsd } from '@/lib/public-offers';

const titles: Record<ResourceKind, Record<Language, string>> = { categories: { ar: 'الفئات والفئات الفرعية', en: 'Categories and subcategories' }, brands: { ar: 'العلامات التجارية', en: 'Brands' }, 'use-case-tags': { ar: 'وسوم الاستخدام', en: 'Use-case tags' }, offers: { ar: 'العروض', en: 'Offers' }, banners: { ar: 'البانرات', en: 'Banners' }, services: { ar: 'الخدمات', en: 'Services' } };
const offerStates: Record<string, Record<Language, string>> = { DISABLED: { ar: 'معطّل', en: 'Disabled' }, SCHEDULED: { ar: 'مجدول', en: 'Scheduled' }, ACTIVE: { ar: 'فعّال', en: 'Active' }, EXPIRED: { ar: 'منتهي', en: 'Expired' } };
const errorMessages: Record<string, Record<Language, string>> = {
  BANNER_LIMIT: { ar: 'الحدّ الأقصى خمسة بانرات HERO واثنان PROMO، بما فيها غير الفعّالة.', en: 'The limit is five HERO and two PROMO banners, including inactive banners.' },
  SERVICE_CONFLICT: { ar: 'راجع رابط الخدمة لاحتمال تكراره، وحدّث القائمة إذا تغيّر السجل.', en: 'Check for a duplicate service slug, or reload the list if the record changed.' },
  PRODUCT_NOT_FOUND: { ar: 'تعذّر العثور على المنتج المرتبط بالعرض. تحقّق من معرّف المنتج.', en: 'The linked product was not found. Check the product ID.' },
  ADMIN_ORIGIN_DENIED: { ar: 'رفض الخادم الحفظ من عنوان لوحة الإدارة الحالي.', en: 'The server rejected the current Admin origin.' },
  OFFER_OVERLAP: { ar: 'تتداخل فترة العرض مع عرض مفعّل آخر؛ راجع التواريخ.', en: 'The offer overlaps another enabled offer; review its dates.' },
  VARIANT_OFFER_CONFLICT: { ar: 'لا يدعم المنتج ذو الخيارات عرضاً على مستوى المنتج.', en: 'Variant products cannot use product-level offers.' },
  TAXONOMY_CONFLICT: { ar: 'تعارض الحفظ. راجع الرابط والاسم لاحتمال التكرار، أو حدّث السجل إذا تغيّر منذ فتحه.', en: 'The record conflicts with existing data. Check for a duplicate slug or name, or reload if the record has changed.' },
  TAXONOMY_NOT_FOUND: { ar: 'لم يُعثر على السجل. حدّث القائمة للتحقق من حالته.', en: 'The record could not be found. Reload the list to check its status.' },
  TAXONOMY_REFERENCED: { ar: 'السجل مرتبط ببيانات أخرى ولا يمكن أرشفته حالياً.', en: 'The record is referenced and cannot currently be archived.' },
  INVALID_MEDIA: { ar: 'اختر معرّف ملف وسائط صالحاً بحالة READY.', en: 'Choose a valid READY media ID.' },
  INVALID_GALLERY: { ar: 'تحقق من صور المعرض وملكيتها وترتيبها.', en: 'Check gallery images, ownership and order.' },
  INVALID_CATEGORY_PARENT: { ar: 'اختر فئة أب فعّالة خارج الفئة الحالية وفروعها.', en: 'Choose an active parent outside this category and its descendants.' },
  INVALID_CATEGORIES: { ar: 'تحقق من معرّفات الفئات وتأكد من أنها فعّالة.', en: 'Check that the category IDs are valid and active.' },
  INVALID_OFFER: { ar: 'تحقق من سعر العرض وتواريخه وسعر المنتج الأساسي.', en: 'Check the offer price, dates and product base price.' },
};

const reloadCodes = new Set(['TAXONOMY_CONFLICT', 'TAXONOMY_NOT_FOUND', 'OFFER_CONFLICT', 'OFFER_NOT_FOUND', 'BANNER_CONFLICT', 'BANNER_NOT_FOUND', 'SERVICE_CONFLICT', 'SERVICE_NOT_FOUND']);

function apiFeedback(error: ApiError, lang: Language, fallback: string) {
  if (error.code && errorMessages[error.code]) return errorMessages[error.code][lang];
  const ar = lang === 'ar';
  switch (error.status) {
    case 400: return ar ? 'تحقّق من القيم المدخلة وأعد المحاولة.' : 'Check the submitted values and try again.';
    case 401: return ar ? 'تحتاج إلى تسجيل الدخول مجدداً.' : 'Sign in again to continue.';
    case 403: return ar ? 'لا تملك صلاحية تنفيذ هذه العملية.' : 'You do not have permission for this operation.';
    case 404: return ar ? 'لم يُعثر على السجل. حدّث القائمة.' : 'Record not found. Reload the list.';
    case 409: return ar ? 'تعارض الحفظ. راجع أحدث نسخة من السجل.' : 'Save conflict. Review the latest record.';
    default: return fallback;
  }
}

function OfferTime({ value, lang }: { value: string; lang: Language }) {
  const formatted = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'long', timeZone: 'UTC' }).format(new Date(value));
  return <time dateTime={value}><bdi>{formatted}</bdi></time>;
}

function TaxonomyDetails({ kind, item, rows, lang }: { kind: ResourceKind; item: ResourceRecord; rows: ResourceRecord[]; lang: Language }) {
  const ar = lang === 'ar';
  const parent = kind === 'categories' && item.parentId ? rows.find((row) => row.id === item.parentId) : undefined;
  return <p className="mt-1 break-words text-xs text-slate-600">
    {ar ? 'الترتيب' : 'Sort order'} {String(item.sortOrder)}
    {kind === 'categories' && <> · {item.parentId ? <>{ar ? 'الفئة الأب' : 'Parent category'}: <bdi>{String(parent?.[ar ? 'nameAr' : 'nameEn'] ?? item.parentId)}</bdi></> : (ar ? 'فئة رئيسية' : 'Top-level category')}</>}
    {kind === 'use-case-tags' && Array.isArray(item.categoryIds) && <> · {ar ? 'الفئات المرتبطة' : 'Associated categories'}: {item.categoryIds.length}</>}
  </p>;
}

export default function AdminResourceManager({ lang, initialKind, onEditingChange }: { lang: Language; initialKind: ResourceKind; onEditingChange: (editing: boolean) => void }) {
  const editorTitleId = useId(); const editorErrorId = useId();
  const taxonomy = initialKind === 'categories';
  const [kind, setKind] = useState<ResourceKind>(initialKind); const [page, setPage] = useState(1);
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [bannerKind, setBannerKind] = useState('');
  const [list, setList] = useState<ResourceList | null>(null); const [loading, setLoading] = useState(true); const [listError, setListError] = useState<unknown>(null);
  const [editor, setEditor] = useState<{ item?: ResourceRecord; draft: Record<string, string | boolean>; gallery?: GalleryDraft[]; initialGallery?: GalleryDraft[]; highlights?: ServiceContentRow[]; initialHighlights?: ServiceContentRow[]; workflow?: ServiceContentRow[]; initialWorkflow?: ServiceContentRow[] } | null>(null);
  const [saving, setSaving] = useState(false); const [saveError, setSaveError] = useState<unknown>(null); const savingRef = useRef(false); const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current;
    setLoading(true); setListError(null);
    try {
      const result = await fetchResource(kind, page, signal, { q, status, bannerKind });
      if (request !== sequence.current || signal?.aborted) return;
      const lastPage = Math.max(1, result.pagination.totalPages);
      if (page > lastPage) { sequence.current++; setPage(lastPage); return; }
      setList(result);
    } catch (error) {
      if (request === sequence.current && !signal?.aborted) setListError(error ?? new Error('Unknown error'));
    } finally {
      if (request === sequence.current && !signal?.aborted) setLoading(false);
    }
  }, [kind, page, q, status, bannerKind]);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 180); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load]);
  const t = lang === 'ar' ? { loading: 'جارٍ التحميل…', failed: 'تعذّر تحميل البيانات.', empty: 'لا توجد سجلات.', retry: 'إعادة المحاولة', create: 'إضافة', edit: 'تعديل', save: 'حفظ', saving: 'جارٍ الحفظ…', cancel: 'إلغاء', error: 'تعذّر الحفظ. تحقق من الحقول والصلاحيات وإصدار API.', previous: 'السابق', next: 'التالي', page: 'الصفحة', active: 'فعّال', inactive: 'غير فعّال', optional: 'اختياري', noDestination: 'بدون وجهة' } : { loading: 'Loading…', failed: 'Could not load records.', empty: 'No records.', retry: 'Retry', create: 'Add', edit: 'Edit', save: 'Save', saving: 'Saving…', cancel: 'Cancel', error: 'Could not save. Check the fields, permissions and API version.', previous: 'Previous', next: 'Next', page: 'Page', active: 'Active', inactive: 'Inactive', optional: 'Optional', noDestination: 'No destination' };
  function open(item?: ResourceRecord) { if (savingRef.current) return; setSaveError(null); const images = kind === 'services' && item && Array.isArray(item.images) ? [...item.images].sort((a, b) => a.sortOrder - b.sortOrder).map((image: { id: string; altAr: string | null; altEn: string | null }) => ({ id: image.id, alt: { ar: image.altAr, en: image.altEn } })) : undefined; const gallery = hydrateGallery(images); const highlights = kind === 'services' ? hydrateServiceContent(item ? item.highlights : []) : undefined; const workflow = kind === 'services' ? hydrateServiceContent(item ? item.workflowSteps : []) : undefined; setEditor({ item, draft: resourceDraft(kind, item), gallery, initialGallery: gallery, highlights, initialHighlights: highlights, workflow, initialWorkflow: workflow }); onEditingChange(true); }
  const reloadOnClose = saveError instanceof ResourceMutationUncertain || (saveError instanceof ApiError && reloadCodes.has(saveError.code ?? ''));
  function close() {
    if (savingRef.current) return;
    setEditor(null); setSaveError(null); onEditingChange(false);
    if (reloadOnClose) void load();
  }
  async function submit(event: FormEvent) { event.preventDefault(); if (!editor || savingRef.current || saveError instanceof ResourceMutationUncertain) return; savingRef.current = true; setSaving(true); setSaveError(null); try { const changed = JSON.stringify(editor.gallery) !== JSON.stringify(editor.initialGallery); const gallery = changed && editor.gallery && editor.initialGallery ? serializeGallery(editor.initialGallery, editor.gallery) : undefined; const content: { highlights?: ServiceContentItem[]; workflowSteps?: ServiceContentItem[] } = {}; if (editor.highlights && JSON.stringify(editor.highlights) !== JSON.stringify(editor.initialHighlights)) content.highlights = serializeServiceContent(editor.highlights, false); if (editor.workflow && JSON.stringify(editor.workflow) !== JSON.stringify(editor.initialWorkflow)) content.workflowSteps = serializeServiceContent(editor.workflow, true); await saveResource(kind, editor.draft, editor.item, gallery, content); setEditor(null); onEditingChange(false); void load(); } catch (error) { setSaveError(error ?? new Error('Unknown error')); } finally { savingRef.current = false; setSaving(false); } }
  const pages = paginationState(page, Math.min(10000, list?.pagination.totalPages ?? 0));
  function changeFilter(action: () => void) { sequence.current++; setLoading(true); setPage(1); action(); }
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start"><h1 className="text-2xl font-black">{titles[kind][lang]}</h1>
    {taxonomy && <div className="flex flex-wrap gap-2">{(['categories', 'brands', 'use-case-tags'] as const).map((entry) => <button type="button" key={entry} disabled={Boolean(editor) || kind === entry} aria-pressed={kind === entry} onClick={() => changeFilter(() => { setKind(entry); setQ(''); setStatus(''); })} className="rounded border px-3 py-2 text-sm disabled:opacity-40">{titles[entry][lang]}</button>)}</div>}
    <div className="flex flex-wrap items-end gap-3">{kind !== 'banners' && <label className="text-sm font-semibold">{lang === 'ar' ? 'بحث' : 'Search'}<input disabled={Boolean(editor)} maxLength={120} value={q} onChange={(event) => changeFilter(() => setQ(event.target.value))} className="mt-1 block rounded border p-2 font-normal" /></label>}<label className="text-sm font-semibold">{lang === 'ar' ? 'الحالة' : 'Status'}<select disabled={Boolean(editor)} value={status} onChange={(event) => changeFilter(() => setStatus(event.target.value))} className="mt-1 block rounded border p-2 font-normal"><option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>{kind === 'offers' ? (['DISABLED', 'SCHEDULED', 'ACTIVE', 'EXPIRED'] as const).map((value) => <option key={value} value={value}>{offerStates[value][lang]}</option>) : <><option value="true">{t.active}</option><option value="false">{t.inactive}</option></>}</select></label>{kind === 'banners' && <label className="text-sm font-semibold">{lang === 'ar' ? 'النوع' : 'Kind'}<select disabled={Boolean(editor)} value={bannerKind} onChange={(event) => changeFilter(() => setBannerKind(event.target.value))} className="mt-1 block rounded border p-2 font-normal"><option value="">{lang === 'ar' ? 'الكل' : 'All'}</option><option value="HERO">HERO</option><option value="PROMO">PROMO</option></select></label>}<button type="button" disabled={Boolean(editor) || (!q && !status && !bannerKind)} onClick={() => changeFilter(() => { setQ(''); setStatus(''); setBannerKind(''); })} className="rounded border px-3 py-2 disabled:opacity-40">{lang === 'ar' ? 'إعادة ضبط التصفية' : 'Reset filters'}</button></div>
    <button type="button" disabled={Boolean(editor) || loading || Boolean(listError)} onClick={() => open()} className="rounded-lg bg-[#e86930] px-4 py-2 font-bold text-white disabled:opacity-40">{t.create}</button>
    {editor && <form aria-labelledby={editorTitleId} aria-describedby={saveError ? editorErrorId : undefined} aria-busy={saving} onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-4"><h2 id={editorTitleId} className="font-bold">{editor.item ? t.edit : t.create} · {titles[kind][lang]}</h2>{kind === 'offers' && <div className="space-y-1 text-sm text-slate-600">
        {editor.item && <p>{lang === 'ar' ? 'معرّف المنتج' : 'Product ID'} <bdi>{String(editor.item.productId)}</bdi></p>}
        <p>{lang === 'ar' ? 'يجب أن يكون سعر العرض أقل من السعر الأساسي للمنتج. يتحقق الخادم من تعارض الفترات ومن أهلية المنتج للعرض.' : 'The offer price must be below the product base price. The server checks overlapping windows and product eligibility.'}</p>
      </div>}{Boolean(saveError) && <p id={editorErrorId} role="alert" className="rounded bg-rose-50 p-3 text-rose-800">{saveError instanceof ResourceMutationUncertain ? (lang === 'ar' ? 'تعذّر تأكيد نتيجة الحفظ. أعد تحميل القائمة قبل المحاولة.' : 'The save result could not be confirmed. Reload the list before retrying.') : saveError instanceof ApiError ? apiFeedback(saveError, lang, t.error)
        : saveError instanceof ServiceContentError ? (lang === 'ar' ? 'أدخل عنواناً باللغتين لكل بند، ووصفاً باللغتين لكل خطوة عمل.' : 'Enter both titles for every item and both descriptions for each workflow step.')
        : saveError instanceof GalleryValidationError ? errorMessages.INVALID_GALLERY[lang] : t.error} {saveError instanceof ResourceValidationError && resourceFields[kind].some((field) => field.key === saveError.message) && <span>{resourceFields[kind].find((field) => field.key === saveError.message)?.[lang]}</span>} {(saveError instanceof ApiError || saveError instanceof ResourceMutationUncertain) && saveError.requestId && <span dir="ltr">({saveError.requestId})</span>}{reloadOnClose && <button type="button" onClick={close} className="ms-2 font-bold underline">{lang === 'ar' ? 'تجاهل المسودة وتحديث القائمة' : 'Discard draft and reload list'}</button>}</p>}
      <fieldset disabled={saving} aria-busy={saving} className="grid gap-3 border-0 p-0 sm:grid-cols-2">{resourceFields[kind].filter((field) => !(editor.item && field.createOnly)).map((field) =>
        field.key === 'parentId' || field.key === 'categoryIds' ? <CategoryRelationshipPicker key={field.key} lang={lang}
          multiple={field.key === 'categoryIds'} categoryId={field.key === 'parentId' ? editor.item?.id : undefined}
          selected={String(editor.draft[field.key] ?? '').split(',').map((id) => id.trim()).filter(Boolean)}
          onChange={(ids) => setEditor({ ...editor, draft: { ...editor.draft, [field.key]: ids.join(', ') } })} />
        : field.key === 'mediaId' ? <fieldset key={field.key} className="min-w-0 space-y-2">
          <legend className="text-sm font-semibold">{lang === 'ar' ? 'الصورة' : 'Image'}</legend>
          {editor.draft.mediaId ? <><SafeImage key={String(editor.draft.mediaId)} url={String(editor.draft.__previewUrl || '')} alt="" lang={lang} />
            <bdi className="break-all text-xs">{String(editor.draft.mediaId)}</bdi>
            <button type="button" className="ms-2 underline" onClick={() => setEditor({ ...editor, draft: { ...editor.draft, mediaId: '', __previewUrl: '' } })}>
              {lang === 'ar' ? 'تراجع عن الاختيار' : 'Undo selection'}
            </button></> : kind === 'banners' && editor.item && <SafeImage url={String(editor.item.imageUrl)} alt="" lang={lang} />}
          <ReadyMediaPicker lang={lang} selectedIds={editor.draft.mediaId ? [String(editor.draft.mediaId)] : []}
            onSelect={(media) => setEditor({ ...editor, draft: { ...editor.draft, mediaId: media.id, __previewUrl: media.url ?? '', __clearMedia: false } })} />
        </fieldset> : <label key={field.key} className="text-sm font-semibold">{field[lang]}{field.required && !editor.item ? ' *' : ''}{field.type === 'boolean' ? <input type="checkbox" checked={editor.draft[field.key] === true} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.checked } })} className="ms-2" /> : field.type === 'banner-kind' || field.type === 'destination' ? <select value={String(editor.draft[field.key])} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.value } })} className="mt-1 block w-full rounded border p-2 font-normal"><option value="">{field.type === 'banner-kind' ? (lang === 'ar' ? 'اختر النوع' : 'Select kind') : t.noDestination}</option>{(field.type === 'banner-kind' ? ['HERO', 'PROMO'] : ['/', '/catalog', '/offers', '/services', '/contact']).map((value) => <option key={value} value={value}>{value}</option>)}</select> : <input type="text" dir={field.key.endsWith('Ar') ? 'rtl' : 'ltr'} placeholder={field.type === 'date' ? '2027-01-01T12:00:00+03:00' : undefined} inputMode={field.type === 'number' ? 'numeric' : undefined} value={String(editor.draft[field.key])} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.value } })} className="mt-1 block w-full rounded border p-2 font-normal" />}</label>)}</fieldset>{kind === 'categories' && editor.item && <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={saving} checked={editor.draft.__clearMedia === true} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, __clearMedia: event.target.checked, mediaId: '', __previewUrl: '' } })} />{lang === 'ar' ? 'إزالة صورة الفئة الحالية' : 'Remove current category image'}</label>}{kind === 'services' && editor.item && <fieldset disabled={saving} className="border-0 p-0"><GalleryEditor lang={lang} value={editor.gallery} originalImages={Array.isArray(editor.item.images) ? editor.item.images : []} onChange={(gallery) => setEditor({ ...editor, gallery })} /></fieldset>}{kind === 'services' && <fieldset disabled={saving} className="space-y-3 border-0 p-0"><ServiceContentEditor lang={lang} value={editor.highlights} workflow={false} onChange={(highlights) => setEditor({ ...editor, highlights })} /><ServiceContentEditor lang={lang} value={editor.workflow} workflow onChange={(workflow) => setEditor({ ...editor, workflow })} /></fieldset>}<div className="flex gap-2"><button disabled={saving || saveError instanceof ResourceMutationUncertain} className="rounded bg-[#111318] px-4 py-2 font-bold text-white disabled:opacity-40">{saving ? t.saving : t.save}</button><button type="button" disabled={saving} onClick={close} className="rounded border px-4 py-2 disabled:opacity-40">{t.cancel}</button></div></form>}
    {loading ? <p role="status">{t.loading}</p> : listError ? <p role="alert">{listError instanceof ApiError ? apiFeedback(listError, lang, t.failed) : t.failed} {listError instanceof ApiError && listError.requestId && <span dir="ltr">({listError.requestId})</span>} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></p> : list && <>{kind === 'offers' && list.asOf && <p className="text-xs text-slate-600">{lang === 'ar' ? 'حالة العروض حسب وقت الخادم' : 'Offer states as of'} <OfferTime value={list.asOf} lang={lang} /></p>}{list.items.length ? <ul className="space-y-2">{list.items.map((item) => { const name = kind === 'brands' ? item.name : kind === 'offers' || kind === 'banners' ? item[lang === 'ar' ? 'titleAr' : 'titleEn'] : item[lang === 'ar' ? 'nameAr' : 'nameEn']; const isActive = kind === 'offers' ? item.isEnabled : item.isActive; return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3">{kind === 'banners' && <div className="w-32"><SafeImage key={String(item.imageUrl)} url={String(item.imageUrl)} alt={String(name)} lang={lang} /></div>}<div><p className="font-bold" dir="auto">{String(name)}</p><p className="break-all text-xs text-slate-500"><span dir="ltr">{item.id}</span> · {kind === 'offers' ? offerStates[String(item.state)][lang] : isActive ? t.active : t.inactive}</p>{kind === 'banners' && <p className="text-xs text-slate-600"><bdi>{String(item.kind)}</bdi> · {lang === 'ar' ? 'الترتيب' : 'Sort order'} {String(item.sortOrder)}</p>}{(kind === 'categories' || kind === 'brands' || kind === 'use-case-tags') && <TaxonomyDetails kind={kind} item={item} rows={list.items} lang={lang} />}{kind === 'offers' && <p className="mt-1 text-sm">{formatPublicOfferUsd(Number(item.priceUsdCents), lang)} · <OfferTime value={String(item.startsAt)} lang={lang} /> – <OfferTime value={String(item.endsAt)} lang={lang} /></p>}{kind === 'services' && <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm">{String(item[lang === 'ar' ? 'shortDescriptionAr' : 'shortDescriptionEn'] ?? '')}</p>}{kind === 'services' && Array.isArray(item.images) && item.images.length > 0 && <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">{[...item.images].sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 5).map((image: { id: string; url: string; altAr: string | null; altEn: string | null }) => <SafeImage key={`${image.id}:${image.url}`} url={image.url} alt={(lang === 'ar' ? image.altAr : image.altEn) ?? ''} lang={lang} />)}</div>}</div><button type="button" aria-label={`${t.edit} ${String(name)} (${item.id})`} disabled={Boolean(editor)} onClick={() => open(item)} className="font-bold text-[#d75b24] underline disabled:opacity-40">{t.edit}</button></li>; })}</ul> : <p>{t.empty}</p>}
      {pages.show && <div className="flex items-center gap-3"><button type="button" disabled={!pages.canPrevious || Boolean(editor)} onClick={() => { sequence.current++; setLoading(true); setPage(page - 1); }} className="rounded border px-3 py-1 disabled:opacity-40">{t.previous}</button><span>{t.page} {page}/{pages.lastPage}</span><button type="button" disabled={!pages.canNext || Boolean(editor)} onClick={() => { sequence.current++; setLoading(true); setPage(page + 1); }} className="rounded border px-3 py-1 disabled:opacity-40">{t.next}</button></div>}</>}
  </section>;
}
