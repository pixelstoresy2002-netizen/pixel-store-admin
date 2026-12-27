'use client';

import { Children, cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { PackagePlus } from 'lucide-react';

import { apiRequest } from '@/lib/api';
import { hasProductFilters, initialProductFilters, productListQuery, type ProductListFilters } from '@/lib/product-list';
import { paginationState } from '@/lib/pagination';
import { draftFromProduct, emptyProductDraft, ProductSaveError, saveProductDraft, type ProductDraft, type VariantDraft } from '@/lib/product-editor';
import { verifyAtomicVariantCreate } from '@/lib/variant-create-contract';
import { verifyBackendMvp } from '@/lib/backend-version';
import { localizedProductError, stockLabel } from '@/lib/product-localization';
import type { AdminProduct, Language, Pagination, ProductReferences, StockStatus } from '@/types/api';
import ProductAttributesEditor from './ProductAttributesEditor';
import GalleryEditor from './GalleryEditor';
import ProductTagPicker from './ProductTagPicker';

type ProductResponse = { items: AdminProduct[]; pagination: Pagination; references?: ProductReferences };
type EditorState = { product?: AdminProduct; draft: ProductDraft };
const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#e86930] focus:ring-2 focus:ring-[#e86930]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e4deb]';
const stockStatuses: StockStatus[] = ['IN_STOCK', 'ON_REQUEST', 'OUT_OF_STOCK'];

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  const id = useId();
  const elements = Children.toArray(children);
  const control = elements[0];
  const descriptions = elements.slice(1).map((element, index) => isValidElement(element) && element.type === 'span' ? `${id}-description-${index}` : null);
  const describedBy = descriptions.filter(Boolean).join(' ') || undefined;
  return <div className={`block text-sm font-semibold text-slate-700 ${className}`}><label htmlFor={id}>{label}</label><div className="mt-1">{isValidElement(control) ? cloneElement(control as ReactElement<{ id?: string; 'aria-describedby'?: string }>, { id, 'aria-describedby': describedBy }) : control}{elements.slice(1).map((element, index) => descriptions[index] && isValidElement(element) ? cloneElement(element as ReactElement<{ id?: string }>, { id: descriptions[index]! }) : element)}</div></div>;
}

function categoryLabel(category: ProductReferences['categories'][number], all: ProductReferences['categories'], lang: Language) {
  const parent = category.parentId ? all.find((item) => item.id === category.parentId) : undefined;
  const name = lang === 'ar' ? category.nameAr : category.nameEn;
  return parent ? `${lang === 'ar' ? parent.nameAr : parent.nameEn} / ${name}` : name;
}

function ProductForm({ editor, references, lang, saving, error, onChange, onSave, onCancel, onReload }: {
  editor: EditorState; references?: ProductReferences; lang: Language; saving: boolean; error: string;
  onChange: (draft: ProductDraft) => void; onSave: (event: FormEvent) => void;
  onCancel: () => void; onReload: () => void;
}) {
  const { product, draft } = editor;
  const headingId = useId();
  const errorId = useId();
  const categories = references?.categories ?? [];
  const brands = references?.brands ?? [];
  const images = product?.images ?? [];
  const variantImages = draft.gallery ? draft.gallery.flatMap((entry) => {
    const image = images.find((candidate) => candidate.id === entry.id);
    return image ? [image] : [];
  }) : images;
  const supportsVariants = !product || Boolean(product.variants);
  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => onChange({ ...draft, [key]: value });
  const setVariant = (key: string, change: Partial<VariantDraft>) => set('variants', draft.variants.map((variant) => variant.key === key ? { ...variant, ...change } : variant));
  const moveVariant = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= draft.variants.length) return;
    const next = [...draft.variants];
    [next[index], next[target]] = [next[target], next[index]];
    set('variants', next);
  };
  return <form noValidate aria-labelledby={headingId} aria-describedby={error ? errorId : undefined} dir={lang === 'ar' ? 'rtl' : 'ltr'} onSubmit={onSave} className="space-y-5 rounded-xl border border-[#8e4deb]/30 bg-white p-5 text-start shadow-sm">
    <fieldset disabled={saving} aria-busy={saving} className="min-w-0 space-y-5 border-0 p-0">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id={headingId} className="text-lg font-black">{product ? (lang === 'ar' ? 'تعديل المنتج' : 'Edit product') : (lang === 'ar' ? 'إضافة منتج' : 'Add product')}</h2><p className="text-xs text-slate-500">{product ? <span dir="ltr">ID: {product.id} · SKU: {product.sku}</span> : (lang === 'ar' ? 'تُنشئ الواجهة SKU عند تركه فارغاً.' : 'SKU is generated by the API when left blank.')}</p></div><button type="button" onClick={onCancel} disabled={saving} className="rounded-lg border px-3 py-2 text-sm">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button></div>
    {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><span id={errorId}>{error}</span> {product && <button type="button" onClick={onReload} className="ms-2 font-bold underline">{lang === 'ar' ? 'تجاهل المسودة وإعادة التحميل' : 'Discard draft and reload'}</button>}</div>}
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={lang === 'ar' ? 'الاسم بالعربية *' : 'Arabic name *'}><input dir="rtl" required maxLength={200} value={draft.nameAr} onChange={(event) => set('nameAr', event.target.value)} className={inputClass} /></Field>
      <Field label={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English name (optional)'}><input dir="ltr" maxLength={200} value={draft.nameEn} onChange={(event) => onChange({ ...draft, nameEn: event.target.value, clearNameEn: false })} className={inputClass} />{product && <button type="button" onClick={() => onChange({ ...draft, nameEn: '', clearNameEn: true })} className="mt-1 text-xs text-[#8e4deb] underline">{lang === 'ar' ? 'مسح الاسم الإنجليزي المحفوظ' : 'Clear stored English name'}</button>}{draft.clearNameEn && <span className="ms-2 text-xs text-slate-500">{lang === 'ar' ? 'سيُمسح عند الحفظ' : 'Will clear on save'}</span>}</Field>
      <Field label="SKU"><input dir="ltr" maxLength={100} required={Boolean(product)} pattern="[A-Za-z0-9][A-Za-z0-9_-]*" value={draft.sku} onChange={(event) => set('sku', event.target.value)} className={inputClass} /><span className="text-xs font-normal text-slate-500">{lang === 'ar' ? 'أحرف وأرقام وشرطة أو شرطة سفلية فقط.' : 'Letters, numbers, hyphens and underscores only.'}</span></Field>
      <Field label={lang === 'ar' ? 'رابط المنتج (Slug) *' : 'Slug *'}><input dir="ltr" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => set('slug', event.target.value)} className={inputClass} /><span className="text-xs font-normal text-slate-500">{lang === 'ar' ? 'أحرف إنجليزية صغيرة وأرقام وشرطات فقط.' : 'Lowercase letters, numbers and single hyphens only.'}</span></Field>
      <Field label={lang === 'ar' ? `الوصف بالعربية${product ? ' *' : ''}` : `Arabic description${product ? ' *' : ''}`}><textarea dir="rtl" required={Boolean(product)} rows={3} maxLength={10000} value={draft.descriptionAr} onChange={(event) => set('descriptionAr', event.target.value)} className={inputClass} /></Field>
      <Field label={lang === 'ar' ? 'الوصف بالإنجليزية (اختياري)' : 'English description (optional)'}><textarea dir="ltr" rows={3} maxLength={10000} value={draft.descriptionEn} onChange={(event) => onChange({ ...draft, descriptionEn: event.target.value, clearDescriptionEn: false })} className={inputClass} />{product && <button type="button" onClick={() => onChange({ ...draft, descriptionEn: '', clearDescriptionEn: true })} className="mt-1 text-xs text-[#8e4deb] underline">{lang === 'ar' ? 'مسح الوصف الإنجليزي المحفوظ' : 'Clear stored English description'}</button>}{draft.clearDescriptionEn && <span className="ms-2 text-xs text-slate-500">{lang === 'ar' ? 'سيُمسح عند الحفظ' : 'Will clear on save'}</span>}</Field>
      <Field label={lang === 'ar' ? 'الفئة *' : 'Category *'}><select required disabled={!references} value={draft.categoryId} onChange={(event) => set('categoryId', event.target.value)} className={inputClass}><option value="">{lang === 'ar' ? 'اختر الفئة' : 'Select category'}</option>{product && !categories.some((item) => item.id === product.category.id) && <option disabled value={product.category.id}>{product.category.name[lang]}</option>}{categories.map((category) => <option key={category.id} disabled={category.isActive !== true} value={category.id}>{categoryLabel(category, categories, lang)}</option>)}</select></Field>
      <Field label={lang === 'ar' ? 'العلامة التجارية *' : 'Brand *'}><select required disabled={!references} value={draft.brandId} onChange={(event) => set('brandId', event.target.value)} className={inputClass}><option value="">{lang === 'ar' ? 'اختر العلامة' : 'Select brand'}</option>{product && !brands.some((item) => item.id === product.brand.id) && <option disabled value={product.brand.id}>{product.brand.name}</option>}{brands.map((brand) => <option key={brand.id} disabled={brand.isActive !== true} value={brand.id}>{brand.name}</option>)}</select></Field>
      <Field label={lang === 'ar' ? 'السعر بالدولار *' : 'Product USD price *'}><input dir="ltr" required disabled={Boolean(product && (product.variants?.enabled || draft.variantsEnabled))} inputMode="decimal" value={draft.priceUsd} onChange={(event) => set('priceUsd', event.target.value)} className={inputClass} />{product?.variants?.enabled && <span className="text-xs font-normal text-slate-500">{lang === 'ar' ? 'تُحدَّد أسعار الخيارات من قيمها.' : 'Variant prices are set on their values.'}</span>}</Field>
      <Field label={lang === 'ar' ? 'الحالة' : 'Condition'}><select value={draft.condition} onChange={(event) => set('condition', event.target.value as ProductDraft['condition'])} className={inputClass}><option value="NEW">{lang === 'ar' ? 'جديد' : 'New'}</option><option value="USED">{lang === 'ar' ? 'مستعمل' : 'Used'}</option></select></Field>
      <Field label={lang === 'ar' ? 'توفر المنتج' : 'Product stock'}><select disabled={draft.variantsEnabled} value={draft.stockStatus} onChange={(event) => set('stockStatus', event.target.value as StockStatus)} className={inputClass}>{stockStatuses.map((status) => <option key={status} value={status}>{stockLabel(status, lang)}</option>)}</select>{draft.variantsEnabled && <span className="text-xs font-normal text-slate-500">{lang === 'ar' ? 'تحدد الواجهة التوفر حسب الخيارات الفعّالة.' : 'Derived by the API from active variants.'}</span>}</Field>
      <label className="flex items-center gap-2 self-center text-sm font-semibold"><input type="checkbox" checked={draft.isActive} disabled={!product && draft.variantsEnabled} onChange={(event) => set('isActive', event.target.checked)} />{lang === 'ar' ? 'ظاهر في المتجر' : 'Visible on storefront'}</label>
    </div>
    <div className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">{lang === 'ar' ? 'محور خيارات واحد' : 'Single variant axis'}</h3><p className="text-xs text-slate-500">{lang === 'ar' ? 'لكل خيار سعر وتوفّر مستقلان. يتحقق الخادم من النشر ومن تعارض عروض المنتج.' : 'Each value has its own price and availability. The API checks publication and product-level offer conflicts.'}</p></div><label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={draft.variantsEnabled} disabled={!supportsVariants && !draft.variantsEnabled} onChange={(event) => onChange({ ...draft, variantsEnabled: event.target.checked, isActive: !product && event.target.checked ? false : draft.isActive })} />{lang === 'ar' ? 'مفعّل' : 'Enabled'}</label></div>
      {!product && <p role="note" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{lang === 'ar' ? 'يُنشأ المنتج ذو الخيارات مخفياً بعد التحقق من عقد API المتصل. تُحدد حالة المنتج من API ويمكن تعديلها لاحقاً.' : 'A variant product is created hidden after checking the configured API contract. Its condition is set by the API and can be edited later.'}</p>}
      {product && !supportsVariants && <p className="mt-2 text-sm text-amber-800">{lang === 'ar' ? 'لم تُتح بيانات الخيارات في الواجهة المتصلة؛ تعديلها غير متاح.' : 'The connected API has not released variant data. Editing variants is unavailable.'}</p>}
      {(draft.variantsEnabled || draft.variants.length > 0) && <div className="mt-4 space-y-3">
        {draft.variantsEnabled && <Field label={lang === 'ar' ? 'اسم المحور * (مثلاً السعة)' : 'Axis name * (for example, Capacity)'}><input dir="auto" required maxLength={80} value={draft.axisName} onChange={(event) => set('axisName', event.target.value)} className={inputClass} /></Field>}
        {!draft.variantsEnabled && draft.variants.some((variant) => variant.isActive) && <p className="text-sm text-amber-800">{lang === 'ar' ? 'أرشف جميع القيم الفعّالة قبل الحفظ مع تعطيل المحور.' : 'Archive every active value before saving with the axis disabled.'}</p>}
        {draft.variants.map((variant, index) => <div key={variant.key} role="group" aria-label={lang === 'ar' ? `الخيار ${index + 1}` : `Variant ${index + 1}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <Field label={`${lang === 'ar' ? 'القيمة' : 'Value'} ${index + 1}`}><input dir="auto" required maxLength={120} value={variant.value} onChange={(event) => setVariant(variant.key, { value: event.target.value })} className={inputClass} /></Field>
          <Field label={lang === 'ar' ? 'السعر بالدولار' : 'USD price'}><input dir="ltr" required inputMode="decimal" value={variant.priceUsd} onChange={(event) => setVariant(variant.key, { priceUsd: event.target.value })} className={inputClass} /></Field>
          <Field label={lang === 'ar' ? 'التوفر' : 'Stock'}><select value={variant.stockStatus} onChange={(event) => setVariant(variant.key, { stockStatus: event.target.value as StockStatus })} className={inputClass}>{stockStatuses.map((status) => <option key={status} value={status}>{stockLabel(status, lang)}</option>)}</select></Field>
          <Field label={lang === 'ar' ? 'صورة خاصة بالخيار' : 'Image override'}><select disabled={!product} value={variant.imageId} onChange={(event) => setVariant(variant.key, { imageId: event.target.value })} className={inputClass}><option value="">{lang === 'ar' ? 'استخدام صور المنتج' : 'Use product gallery'}</option>{variant.imageId && !variantImages.some((image) => image.id === variant.imageId) && <option value={variant.imageId}>{lang === 'ar' ? 'الصورة الحالية' : 'Current image'} ({variant.imageId})</option>}{variantImages.map((image, imageIndex) => <option key={image.id} value={image.id}>{lang === 'ar' ? 'الصورة' : 'Image'} {imageIndex + 1}</option>)}</select>{draft.gallery?.some((item) => item.mediaId) && <span className="text-xs text-slate-500">{lang === 'ar' ? 'احفظ المعرض أولاً لتعيين صورة جديدة للخيار.' : 'Save the gallery before assigning a new image to a variant.'}</span>}</Field>
        </div><div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><button type="button" aria-label={lang === 'ar' ? `نقل القيمة ${index + 1} للأعلى` : `Move value ${index + 1} up`} disabled={index === 0} onClick={() => moveVariant(index, -1)} className="rounded border px-2 py-1 disabled:opacity-40">↑</button><button type="button" aria-label={lang === 'ar' ? `نقل القيمة ${index + 1} للأسفل` : `Move value ${index + 1} down`} disabled={index === draft.variants.length - 1} onClick={() => moveVariant(index, 1)} className="rounded border px-2 py-1 disabled:opacity-40">↓</button>{variant.id ? <button type="button" aria-label={variant.isActive ? (lang === 'ar' ? `أرشفة الخيار ${index + 1}` : `Archive variant ${index + 1}`) : (lang === 'ar' ? `استعادة الخيار ${index + 1}` : `Restore variant ${index + 1}`)} onClick={() => setVariant(variant.key, { isActive: !variant.isActive })} className="rounded border px-2 py-1">{variant.isActive ? (lang === 'ar' ? 'أرشفة' : 'Archive') : (lang === 'ar' ? 'استعادة' : 'Restore')}</button> : <button type="button" aria-label={lang === 'ar' ? `إزالة الخيار ${index + 1} غير المحفوظ` : `Remove unsaved variant ${index + 1}`} onClick={() => set('variants', draft.variants.filter((item) => item.key !== variant.key))} className="rounded border px-2 py-1">{lang === 'ar' ? 'إزالة القيمة غير المحفوظة' : 'Remove unsaved value'}</button>}<span className="text-slate-500">{variant.id ? <span dir="ltr">ID: {variant.id}</span> : (lang === 'ar' ? 'قيمة جديدة' : 'New value')} · {variant.isActive ? (lang === 'ar' ? 'فعّالة' : 'Active') : (lang === 'ar' ? 'مؤرشفة' : 'Archived')}</span></div></div>)}
        {draft.variantsEnabled && <button type="button" disabled={draft.variants.length >= 100} onClick={() => set('variants', [...draft.variants, { key: crypto.randomUUID(), value: '', priceUsd: '', stockStatus: 'IN_STOCK', imageId: '', isActive: true }])} className="rounded-lg border border-[#8e4deb] px-3 py-2 text-sm font-bold text-[#8e4deb]">{lang === 'ar' ? 'إضافة قيمة' : 'Add value'}</button>}
      </div>}
    </div>
    <ProductAttributesEditor product={product} draft={draft} lang={lang} onChange={onChange} />
    {product && <GalleryEditor productGallery lang={lang} value={draft.gallery} originalImages={product.images ?? []} onChange={(gallery) => onChange({ ...draft, gallery })} />}
    {product && <ProductTagPicker lang={lang} value={draft.useCaseTagIds} onChange={(useCaseTagIds) => onChange({ ...draft, useCaseTagIds })} />}
    {product && draft.merchandising && <section className="space-y-3 rounded-xl border p-4"><h3 className="font-bold">{lang === 'ar' ? 'إبراز المنتج' : 'Merchandising'}</h3><div className="flex flex-wrap gap-4">{([['isFeatured', 'مميز', 'Featured'], ['isBestSeller', 'الأكثر مبيعاً', 'Best seller'], ['isNewArrival', 'وصل حديثاً', 'New arrival']] as const).map(([key, ar, en]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.merchandising![key]} onChange={(event) => onChange({ ...draft, merchandising: { ...draft.merchandising!, [key]: event.target.checked } })} />{lang === 'ar' ? ar : en}</label>)}</div><Field label={lang === 'ar' ? 'ترتيب المنتج' : 'Product sort order'}><input inputMode="numeric" value={draft.merchandising.sortOrder} onChange={(event) => onChange({ ...draft, merchandising: { ...draft.merchandising!, sortOrder: event.target.value } })} className={inputClass} /></Field></section>}
    {product && draft.laptopSpecs !== undefined && <section className="space-y-3 rounded-xl border p-4"><h3 className="font-bold">{lang === 'ar' ? 'مواصفات الحاسوب' : 'Laptop specifications'}</h3>{draft.laptopSpecs === null ? <button type="button" onClick={() => onChange({ ...draft, laptopSpecs: { processor: null, memory: null, storage: null, display: null } })} className="rounded border px-3 py-2">{lang === 'ar' ? 'إضافة مواصفات' : 'Add specifications'}</button> : <><div className="grid gap-3 sm:grid-cols-2">{([['processor', 'المعالج', 'Processor'], ['memory', 'الذاكرة', 'Memory'], ['storage', 'التخزين', 'Storage'], ['display', 'الشاشة', 'Display']] as const).map(([key, ar, en]) => <Field key={key} label={lang === 'ar' ? ar : en}><input maxLength={200} dir="auto" value={draft.laptopSpecs?.[key] ?? ''} onChange={(event) => onChange({ ...draft, laptopSpecs: { ...draft.laptopSpecs!, [key]: event.target.value || null } })} className={inputClass} /></Field>)}</div><button type="button" onClick={() => onChange({ ...draft, laptopSpecs: null })} className="rounded border px-3 py-2">{lang === 'ar' ? 'إزالة مواصفات الحاسوب' : 'Remove laptop specifications'}</button></>}</section>}
    <button disabled={saving || (!product && !references)} className="rounded-lg bg-[#111318] px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? (lang === 'ar' ? 'جارٍ الحفظ…' : 'Saving…') : product ? (lang === 'ar' ? 'حفظ التغييرات' : 'Save changes') : (lang === 'ar' ? 'إنشاء المنتج' : 'Create product')}</button>
    </fieldset>
  </form>;
}

export default function ProductManagement({ lang, onSavingChange, onEditingChange }: { lang: Language; onSavingChange: (saving: boolean) => void; onEditingChange?: (editing: boolean) => void }) {
  const [data, setData] = useState<ProductResponse>();
  const [filters, setFilters] = useState<ProductListFilters>(initialProductFilters); const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null); const [requestId, setRequestId] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null); const [editorError, setEditorError] = useState<unknown>(null); const [saving, setSaving] = useState(false);
  const editing = Boolean(editor);
  useEffect(() => { onEditingChange?.(editing); return () => onEditingChange?.(false); }, [editing, onEditingChange]);
  const savingRef = useRef(false);
  const requestRef = useRef(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++requestRef.current;
    setLoading(true); setError(null);
    try { const query = productListQuery(filters, page);
      const response = await apiRequest<ProductResponse>(`/api/admin/products?${query}`, {}, signal);
      if (request !== requestRef.current || signal?.aborted) return;
      const lastPage = Math.max(1, response.data.pagination.totalPages);
      if (page > lastPage) { requestRef.current++; setPage(lastPage); return; }
      setData(response.data); setRequestId(response.requestId || '');
    } catch (reason) { if (request === requestRef.current && !signal?.aborted && !(reason instanceof DOMException && reason.name === 'AbortError')) setError(reason ?? new Error('Unknown error')); }
    finally { if (request === requestRef.current && !signal?.aborted) setLoading(false); }
  }, [page, filters]);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 180); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load, refreshVersion]);
  function updateFilter<K extends keyof ProductListFilters>(key: K, value: ProductListFilters[K]) {
    requestRef.current++; setLoading(true); setError(null); setPage(1); setFilters((current) => ({ ...current, [key]: value }));
  }
  function changePage(next: number) { requestRef.current++; setLoading(true); setError(null); setPage(next); }
  function resetFilters() { requestRef.current++; setLoading(true); setError(null); setPage(1); setFilters({ ...initialProductFilters }); }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || savingRef.current) return;
    savingRef.current = true; setSaving(true); onSavingChange(true); setEditorError(null);
    try {
      await saveProductDraft(editor.product, editor.draft, async (method, payload) => {
        const response = await apiRequest<{ item: AdminProduct }>('/api/admin/products', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
        return response.data.item;
      }, (product, draft) => setEditor({ product, draft }), verifyAtomicVariantCreate, verifyBackendMvp);
      setEditor(null);
      requestRef.current++; setLoading(true); setRefreshVersion((version) => version + 1);
    } catch (reason) {
      if (reason instanceof ProductSaveError) {
        if (reason.product) setEditor({ product: reason.product, draft: reason.draft });
        setEditorError(reason);
      } else setEditorError(reason ?? new Error('Unknown error'));
    } finally { savingRef.current = false; setSaving(false); onSavingChange(false); }
  }

  const references = data?.references;
  const pages = paginationState(page, Math.min(10000, data?.pagination.totalPages ?? 0));
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5 text-start"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-black">{lang === 'ar' ? 'المنتجات' : 'Products'}</h1><p className="text-sm text-slate-500">{lang === 'ar' ? 'عدد النتائج' : 'Results'}: {!loading && !error && data ? new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(data.pagination.total) : '—'}</p></div><button disabled={!references || loading || Boolean(error) || Boolean(editor)} onClick={() => { setEditor({ draft: emptyProductDraft() }); setEditorError(null); }} className="inline-flex items-center gap-2 rounded-lg bg-[#e86930] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><PackagePlus className="size-4" />{lang === 'ar' ? 'إضافة منتج' : 'Add product'}</button></div>
    {Boolean(error) && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{localizedProductError(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</button></div>}{requestId && !loading && !error && <p className="text-xs text-slate-400">{lang === 'ar' ? 'معرّف الطلب' : 'Request ID'}: <span dir="ltr">{requestId}</span></p>}
    {editor && <ProductForm editor={editor} references={references} lang={lang} saving={saving} error={editorError ? localizedProductError(editorError, lang) : ''} onChange={(draft) => { if (!savingRef.current) setEditor((current) => current ? { ...current, draft } : current); }} onSave={(event) => void save(event)} onCancel={() => { if (!savingRef.current) { setEditor(null); setEditorError(null); } }} onReload={() => { if (!savingRef.current) { setEditor(null); setEditorError(null); void load(); } }} />}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label={lang === 'ar' ? 'البحث' : 'Search'}><input maxLength={120} value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} placeholder={lang === 'ar' ? 'الاسم أو SKU' : 'Name or SKU'} className={inputClass} /></Field>
      <Field label={lang === 'ar' ? 'الفئة' : 'Category'}><select className={inputClass} value={filters.categoryId} onChange={(event) => updateFilter('categoryId', event.target.value)}><option value="">{lang === 'ar' ? 'جميع الفئات' : 'All categories'}</option>{references?.categories.map((item) => <option key={item.id} value={item.id}>{categoryLabel(item, references.categories, lang)}</option>)}</select></Field>
      <Field label={lang === 'ar' ? 'العلامة' : 'Brand'}><select className={inputClass} value={filters.brandId} onChange={(event) => updateFilter('brandId', event.target.value)}><option value="">{lang === 'ar' ? 'جميع العلامات' : 'All brands'}</option>{references?.brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label={lang === 'ar' ? 'الحالة' : 'Condition'}><select className={inputClass} value={filters.condition} onChange={(event) => updateFilter('condition', event.target.value as ProductListFilters['condition'])}><option value="">{lang === 'ar' ? 'الكل' : 'All'}</option><option value="NEW">{lang === 'ar' ? 'جديد' : 'New'}</option><option value="USED">{lang === 'ar' ? 'مستعمل' : 'Used'}</option></select></Field>
      <Field label={lang === 'ar' ? 'الظهور' : 'Visibility'}><select className={inputClass} value={filters.active} onChange={(event) => updateFilter('active', event.target.value as ProductListFilters['active'])}><option value="">{lang === 'ar' ? 'الكل' : 'All'}</option><option value="true">{lang === 'ar' ? 'ظاهر' : 'Visible'}</option><option value="false">{lang === 'ar' ? 'مخفي' : 'Hidden'}</option></select></Field>
      <div className="grid grid-cols-2 gap-2"><Field label={lang === 'ar' ? 'الترتيب حسب' : 'Sort by'}><select className={inputClass} value={filters.sort} onChange={(event) => updateFilter('sort', event.target.value as ProductListFilters['sort'])}><option value="updatedAt">{lang === 'ar' ? 'آخر تحديث' : 'Updated'}</option><option value="createdAt">{lang === 'ar' ? 'تاريخ الإنشاء' : 'Created'}</option><option value="priceUsd">{lang === 'ar' ? 'السعر' : 'Price'}</option><option value="name">{lang === 'ar' ? 'الاسم' : 'Name'}</option><option value="sku">SKU</option></select></Field><Field label={lang === 'ar' ? 'الاتجاه' : 'Order'}><select className={inputClass} value={filters.order} onChange={(event) => updateFilter('order', event.target.value as ProductListFilters['order'])}><option value="desc">{lang === 'ar' ? 'تنازلي' : 'Descending'}</option><option value="asc">{lang === 'ar' ? 'تصاعدي' : 'Ascending'}</option></select></Field></div>
    </div>
    <button type="button" disabled={!hasProductFilters(filters)} onClick={resetFilters} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">{lang === 'ar' ? 'إعادة ضبط التصفية والترتيب' : 'Reset filters and sorting'}</button>
    {loading ? <p role="status" className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">{lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</p> : !error && data && <div role="region" tabIndex={0} aria-label={lang === 'ar' ? 'جدول المنتجات؛ مرر أفقياً عند الحاجة' : 'Products table; scroll horizontally if needed'} className="overflow-x-auto rounded-xl border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-offset-2"><table className="w-full min-w-[600px] text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3 text-start">SKU</th><th className="p-3 text-start">{lang === 'ar' ? 'المنتج' : 'Product'}</th><th className="p-3 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th><th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th><th className="p-3" /></tr></thead><tbody>{data.items.map((product) => <tr key={product.id} className="border-t border-slate-100"><td className="p-3 font-mono text-xs"><span dir="ltr">{product.sku}</span></td><td className="p-3"><b>{product.name[lang]}</b><p className="text-xs text-slate-500">{product.category.name[lang]} · {product.brand.name}</p></td><td className="p-3">{new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US', { style: 'currency', currency: 'USD' }).format((product.variants?.representative?.priceUsdCents ?? product.priceUsdCents) / 100)}</td><td className="p-3">{stockLabel(product.variants?.enabled ? product.variants.representative?.stockStatus ?? product.stockStatus : product.stockStatus, lang)} · {product.isActive ? (lang === 'ar' ? 'ظاهر' : 'Visible') : (lang === 'ar' ? 'مخفي' : 'Hidden')}{product.variants?.enabled ? (lang === 'ar' ? ' · خيارات' : ' · Variants') : ''}</td><td className="p-3"><button aria-label={lang === 'ar' ? `تعديل ${product.name.ar} (${product.sku})` : `Edit ${product.name.en} (${product.sku})`} disabled={Boolean(editor)} onClick={() => { setEditor({ product, draft: draftFromProduct(product) }); setEditorError(null); }} className="font-bold text-[#d75b24] underline disabled:opacity-40">{lang === 'ar' ? 'تعديل' : 'Edit'}</button></td></tr>)}</tbody></table>{!data.items.length && <p className="p-8 text-center text-sm text-slate-500">{lang === 'ar' ? 'لا توجد منتجات تطابق التصفية.' : 'No products match these filters.'}</p>}</div>}
    {!loading && !error && data && pages.show && <div className="flex justify-center gap-3"><button aria-label={lang === 'ar' ? 'الصفحة السابقة' : 'Previous page'} disabled={!pages.canPrevious} onClick={() => changePage(page - 1)} className="rounded border px-3 py-1">{lang === 'ar' ? '→' : '←'}</button><span dir="ltr">{page}/{pages.lastPage}</span><button aria-label={lang === 'ar' ? 'الصفحة التالية' : 'Next page'} disabled={!pages.canNext} onClick={() => changePage(page + 1)} className="rounded border px-3 py-1">{lang === 'ar' ? '←' : '→'}</button></div>}
  </section>;
}
