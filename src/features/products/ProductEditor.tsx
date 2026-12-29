'use client';
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import AdminSelect from '@/components/AdminSelect';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { EditorBack } from '@/components/EditorBack';
import { RecordLoader } from '@/components/RecordLoader';
import { productEditorData } from './data';
import { recordId } from '@/lib/admin-routing';
import { Field, inputClass, stockStatuses, categoryLabel } from './fields';
import { ApiError, apiRequest } from '@/lib/api';
import {
  draftFromProduct,
  emptyProductDraft,
  ProductSaveError,
  saveProductDraft,
  type ProductDraft,
  type VariantDraft,
} from '@/lib/product-editor';
import { verifyAtomicVariantCreate } from '@/lib/variant-create-contract';
import { verifyBackendMvp } from '@/lib/backend-version';
import { localizedProductError, stockLabel } from '@/lib/product-localization';
import type { AdminProduct, Language, ProductReferences, StockStatus } from '@/types/api';
import ProductAttributesEditor from '@/components/admin/ProductAttributesEditor';
import GalleryEditor from '@/components/admin/GalleryEditor';
import ProductTagPicker from '@/components/admin/ProductTagPicker';
type EditorState = { product?: AdminProduct; draft: ProductDraft };
function ProductForm({
  editor,
  references,
  lang,
  saving,
  unconfirmed,
  error,
  onChange,
  onSave,
  onCancel,
  onReload,
}: {
  editor: EditorState;
  references?: ProductReferences;
  lang: Language;
  saving: boolean;
  unconfirmed: boolean;
  error: string;
  onChange: (draft: ProductDraft) => void;
  onSave: (event: FormEvent) => void;
  onCancel: () => void;
  onReload: () => void;
}) {
  const { product, draft } = editor;
  const headingId = useId();
  const errorId = useId();
  const categories = references?.categories ?? [];
  const brands = references?.brands ?? [];
  const images = product?.images ?? [];
  const variantImages = draft.gallery
    ? draft.gallery.flatMap((entry) => {
        const image = images.find((candidate) => candidate.id === entry.id);
        return image ? [image] : [];
      })
    : images;
  const supportsVariants = !product || Boolean(product.variants);
  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) =>
    onChange({ ...draft, [key]: value });
  const setVariant = (key: string, change: Partial<VariantDraft>) =>
    set(
      'variants',
      draft.variants.map((variant) => (variant.key === key ? { ...variant, ...change } : variant)),
    );
  const moveVariant = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= draft.variants.length) return;
    const next = [...draft.variants];
    [next[index], next[target]] = [next[target], next[index]];
    set('variants', next);
  };
  return (
    <form
      noValidate
      aria-labelledby={headingId}
      aria-describedby={error ? errorId : undefined}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onSubmit={onSave}
      className="space-y-5 rounded-xl border border-[#8e4deb]/30 bg-white p-5 text-start shadow-sm"
    >
      <fieldset disabled={saving} aria-busy={saving} className="min-w-0 space-y-5 border-0 p-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id={headingId} className="text-lg font-black">
              {product
                ? lang === 'ar'
                  ? 'تعديل المنتج'
                  : 'Edit product'
                : lang === 'ar'
                  ? 'إضافة منتج'
                  : 'Add product'}
            </h2>
            {product && <p dir="auto" className="text-sm text-slate-600">{product.name[lang] || product.name.ar}</p>}
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <span id={errorId}>{error}</span>{' '}
            {product && (
              <button type="button" onClick={onReload} className="ms-2 font-bold underline">
                {lang === 'ar' ? 'تجاهل المسودة وإعادة التحميل' : 'Discard draft and reload'}
              </button>
            )}
          </div>
        )}
        <h3 className="font-bold">{lang === 'ar' ? 'معلومات المنتج' : 'Basic information'}</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={lang === 'ar' ? 'الاسم بالعربية *' : 'Arabic name *'}>
            <input
              dir="rtl"
              required
              maxLength={200}
              value={draft.nameAr}
              onChange={(event) => set('nameAr', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English name (optional)'}>
            <input
              dir="ltr"
              maxLength={200}
              value={draft.nameEn}
              onChange={(event) => set('nameEn', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field
            label={
              lang === 'ar'
                ? `الوصف بالعربية${product ? ' *' : ''}`
                : `Arabic description${product ? ' *' : ''}`
            }
          >
            <textarea
              dir="rtl"
              required={Boolean(product)}
              rows={3}
              maxLength={10000}
              value={draft.descriptionAr}
              onChange={(event) => set('descriptionAr', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الوصف بالإنجليزية (اختياري)' : 'English description (optional)'}>
            <textarea
              dir="ltr"
              rows={3}
              maxLength={10000}
              value={draft.descriptionEn}
              onChange={(event) => set('descriptionEn', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الفئة *' : 'Category *'}>
            <AdminSelect lang={lang}
              required
              disabled={!references}
              value={draft.categoryId}
              onChange={(event) => set('categoryId', event.target.value)}
              className={inputClass}
            >
              <option value="">{lang === 'ar' ? 'اختر الفئة' : 'Select category'}</option>
              {product && !categories.some((item) => item.id === product.category.id) && (
                <option disabled value={product.category.id}>
                  {product.category.name[lang]}
                </option>
              )}
              {categories.map((category) => (
                <option key={category.id} disabled={category.isActive !== true} value={category.id}>
                  {categoryLabel(category, categories, lang)}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label={lang === 'ar' ? 'العلامة التجارية *' : 'Brand *'}>
            <AdminSelect lang={lang}
              required
              disabled={!references}
              value={draft.brandId}
              onChange={(event) => set('brandId', event.target.value)}
              className={inputClass}
            >
              <option value="">{lang === 'ar' ? 'اختر العلامة' : 'Select brand'}</option>
              {product && !brands.some((item) => item.id === product.brand.id) && (
                <option disabled value={product.brand.id}>
                  {product.brand.name}
                </option>
              )}
              {brands.map((brand) => (
                <option key={brand.id} disabled={brand.isActive !== true} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label={lang === 'ar' ? 'السعر بالدولار *' : 'Product USD price *'}>
            <input
              dir="ltr"
              required
              disabled={Boolean(product && (product.variants?.enabled || draft.variantsEnabled))}
              inputMode="decimal"
              value={draft.priceUsd}
              onChange={(event) => set('priceUsd', event.target.value)}
              className={inputClass}
            />
            {product?.variants?.enabled && (
              <span className="text-xs font-normal text-slate-500">
                {lang === 'ar'
                  ? 'تُحدَّد أسعار الخيارات من قيمها.'
                  : 'Variant prices are set on their values.'}
              </span>
            )}
          </Field>
          {product && <>
            <Field label={lang === 'ar' ? 'الحالة' : 'Condition'}>
              <AdminSelect lang={lang}
                value={draft.condition}
                onChange={(event) => set('condition', event.target.value as ProductDraft['condition'])}
                className={inputClass}
              >
                <option value="NEW">{lang === 'ar' ? 'جديد' : 'New'}</option>
                <option value="USED">{lang === 'ar' ? 'مستعمل' : 'Used'}</option>
              </AdminSelect>
            </Field>
            <div className="grid items-center gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 md:col-span-2">
              <Field label={lang === 'ar' ? 'توفر المنتج' : 'Product stock'}>
                <AdminSelect lang={lang}
                  disabled={draft.variantsEnabled}
                  value={draft.stockStatus}
                  onChange={(event) => set('stockStatus', event.target.value as StockStatus)}
                  className={inputClass}
                >
                  {stockStatuses.map((status) => (
                    <option key={status} value={status}>
                      {stockLabel(status, lang)}
                    </option>
                  ))}
                </AdminSelect>
                {draft.variantsEnabled && (
                  <span className="text-xs font-normal text-slate-500">
                    {lang === 'ar'
                      ? 'يتحدد التوفّر من الخيارات الفعّالة.'
                      : 'Availability follows the active options.'}
                  </span>
                )}
              </Field>
              <label className="flex items-center gap-2 self-center text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(event) => set('isActive', event.target.checked)}
                />
                {lang === 'ar' ? 'ظاهر في المتجر' : 'Visible on storefront'}
              </label>
            </div>
          </>}
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold">{lang === 'ar' ? 'خيارات المنتج' : 'Product options'}</h3>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'مثلاً: سعات مختلفة، لكل سعة سعر وتوفّر خاصان.'
                  : 'For example, offer different storage capacities, each with its own price and availability.'}
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={draft.variantsEnabled}
                disabled={!supportsVariants && !draft.variantsEnabled}
                onChange={(event) =>
                  onChange({
                    ...draft,
                    variantsEnabled: event.target.checked,
                    isActive: product ? draft.isActive : !event.target.checked,
                  })
                }
              />
              {lang === 'ar' ? 'مفعّل' : 'Enabled'}
            </label>
          </div>
          {!product && (
            <p
              role="note"
              className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            >
              {lang === 'ar'
                ? 'المنتج ذو الخيارات يبدأ مخفياً. للمنتج البسيط يمكن تعديل الظهور والحالة والتوفّر بعد الإنشاء.'
                : 'Products with options start hidden. For simple products, you can change visibility, condition and availability after creation.'}
            </p>
          )}
          {product && !supportsVariants && (
            <p className="mt-2 text-sm text-amber-800">
              {lang === 'ar'
                ? 'تعذّر تحميل الخيارات للتعديل.'
                : 'Product options could not be loaded for editing.'}
            </p>
          )}
          {(draft.variantsEnabled || draft.variants.length > 0) && (
            <div className="mt-4 space-y-3">
              {draft.variantsEnabled && (
                <Field
                  label={lang === 'ar' ? 'اسم الخيار * (مثلاً السعة)' : 'Option name * (for example, Capacity)'}
                >
                  <input
                    dir="auto"
                    required
                    maxLength={80}
                    value={draft.axisName}
                    onChange={(event) => set('axisName', event.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
              {!draft.variantsEnabled && draft.variants.some((variant) => variant.isActive) && (
                <p className="text-sm text-amber-800">
                  {lang === 'ar'
                    ? 'أرشف الخيارات الفعّالة قبل إيقاف خيارات المنتج.'
                    : 'Archive the active options before turning off product options.'}
                </p>
              )}
              {draft.variants.map((variant, index) => (
                <div
                  key={variant.key}
                  role="group"
                  aria-label={lang === 'ar' ? `الخيار ${index + 1}` : `Variant ${index + 1}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <Field label={`${lang === 'ar' ? 'القيمة' : 'Value'} ${index + 1}`}>
                      <input
                        dir="auto"
                        required
                        maxLength={120}
                        value={variant.value}
                        onChange={(event) => setVariant(variant.key, { value: event.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label={lang === 'ar' ? 'السعر بالدولار' : 'USD price'}>
                      <input
                        dir="ltr"
                        required
                        inputMode="decimal"
                        value={variant.priceUsd}
                        onChange={(event) => setVariant(variant.key, { priceUsd: event.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label={lang === 'ar' ? 'التوفر' : 'Stock'}>
                      <AdminSelect lang={lang}
                        value={variant.stockStatus}
                        onChange={(event) =>
                          setVariant(variant.key, { stockStatus: event.target.value as StockStatus })
                        }
                        className={inputClass}
                      >
                        {stockStatuses.map((status) => (
                          <option key={status} value={status}>
                            {stockLabel(status, lang)}
                          </option>
                        ))}
                      </AdminSelect>
                    </Field>
                    {product && <Field label={lang === 'ar' ? 'صورة خاصة بالخيار' : 'Image override'}>
                      <AdminSelect lang={lang}
                        value={variant.imageId}
                        onChange={(event) => setVariant(variant.key, { imageId: event.target.value })}
                        className={inputClass}
                      >
                        <option value="">
                          {lang === 'ar' ? 'استخدام صور المنتج' : 'Use product gallery'}
                        </option>
                        {variant.imageId && !variantImages.some((image) => image.id === variant.imageId) && (
                          <option value={variant.imageId}>
                            {lang === 'ar' ? 'الصورة الحالية' : 'Current image'}
                          </option>
                        )}
                        {variantImages.map((image, imageIndex) => (
                          <option key={image.id} value={image.id}>
                            {lang === 'ar' ? 'الصورة' : 'Image'} {imageIndex + 1}
                          </option>
                        ))}
                      </AdminSelect>
                      {draft.gallery?.some((item) => item.mediaId) && (
                        <span className="text-xs text-slate-500">
                          {lang === 'ar'
                            ? 'احفظ المعرض أولاً لتعيين صورة جديدة للخيار.'
                            : 'Save the gallery before assigning a new image to a variant.'}
                        </span>
                      )}
                    </Field>}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    {!variant.id && <label className="flex items-center gap-2">
                      <input type="checkbox" checked={variant.isActive}
                        onChange={event => setVariant(variant.key, { isActive: event.target.checked })} />
                      {lang === 'ar' ? 'خيار فعّال' : 'Active variant'}
                    </label>}
                    <button
                      type="button"
                      aria-label={
                        lang === 'ar' ? `نقل القيمة ${index + 1} للأعلى` : `Move value ${index + 1} up`
                      }
                      disabled={index === 0}
                      onClick={() => moveVariant(index, -1)}
                      className="rounded border px-2 py-1 disabled:opacity-40"
                    ><ChevronUp size={16} aria-hidden="true" /></button>
                    <button
                      type="button"
                      aria-label={
                        lang === 'ar' ? `نقل القيمة ${index + 1} للأسفل` : `Move value ${index + 1} down`
                      }
                      disabled={index === draft.variants.length - 1}
                      onClick={() => moveVariant(index, 1)}
                      className="rounded border px-2 py-1 disabled:opacity-40"
                    ><ChevronDown size={16} aria-hidden="true" /></button>
                    {variant.id ? (
                      <button
                        type="button"
                        aria-label={
                          variant.isActive
                            ? lang === 'ar'
                              ? `أرشفة الخيار ${index + 1}`
                              : `Archive variant ${index + 1}`
                            : lang === 'ar'
                              ? `استعادة الخيار ${index + 1}`
                              : `Restore variant ${index + 1}`
                        }
                        onClick={() => setVariant(variant.key, { isActive: !variant.isActive })}
                        className="rounded border px-2 py-1"
                      >
                        {variant.isActive
                          ? lang === 'ar'
                            ? 'أرشفة'
                            : 'Archive'
                          : lang === 'ar'
                            ? 'استعادة'
                            : 'Restore'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={
                          lang === 'ar'
                            ? `إزالة الخيار ${index + 1}`
                            : `Remove option ${index + 1}`
                        }
                        onClick={() =>
                          set(
                            'variants',
                            draft.variants.filter((item) => item.key !== variant.key),
                          )
                        }
                        className="rounded border px-2 py-1"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}

                  </div>
                </div>
              ))}
              {draft.variantsEnabled && (
                <button
                  type="button"
                  disabled={draft.variants.length >= 100}
                  onClick={() =>
                    set('variants', [
                      ...draft.variants,
                      {
                        key: crypto.randomUUID(),
                        value: '',
                        priceUsd: '',
                        stockStatus: 'IN_STOCK',
                        imageId: '',
                        isActive: true,
                      },
                    ])
                  }
                  className="rounded-lg border border-[#8e4deb] px-3 py-2 text-sm font-bold text-[#8e4deb]"
                >
                  {lang === 'ar' ? 'إضافة خيار' : 'Add option'}
                </button>
              )}
            </div>
          )}
        </div>
        <ProductAttributesEditor product={product} draft={draft} lang={lang} onChange={onChange} />
        {product && (
          <GalleryEditor
            productGallery
            lang={lang}
            value={draft.gallery}
            originalImages={product.images ?? []}
            onChange={(gallery) => onChange({ ...draft, gallery })}
          />
        )}
        {product && (
          <ProductTagPicker
            initialTags={product.useCaseTags}
            lang={lang}
            value={draft.useCaseTagIds}
            onChange={(useCaseTagIds) => onChange({ ...draft, useCaseTagIds })}
          />
        )}
        {product && draft.merchandising && (
          <section className="space-y-3 rounded-xl border p-4">
            <h3 className="font-bold">{lang === 'ar' ? 'إبراز المنتج' : 'Merchandising'}</h3>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ['isFeatured', 'مميز', 'Featured'],
                  ['isBestSeller', 'الأكثر مبيعاً', 'Best seller'],
                  ['isNewArrival', 'وصل حديثاً', 'New arrival'],
                ] as const
              ).map(([key, ar, en]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.merchandising![key]}
                    onChange={(event) =>
                      onChange({
                        ...draft,
                        merchandising: { ...draft.merchandising!, [key]: event.target.checked },
                      })
                    }
                  />
                  {lang === 'ar' ? ar : en}
                </label>
              ))}
            </div>
          </section>
        )}
        <button
          disabled={saving || unconfirmed || (!product && !references)}
          className="rounded-lg bg-[#111318] px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving
            ? lang === 'ar'
              ? 'جارٍ الحفظ…'
              : 'Saving…'
            : product
              ? lang === 'ar'
                ? 'حفظ التغييرات'
                : 'Save changes'
              : lang === 'ar'
                ? 'إنشاء المنتج'
                : 'Create product'}
        </button>
      </fieldset>
    </form>
  );
}

export default function ProductEditor({ id }: { id?: string }) {
  const load = useCallback((signal: AbortSignal) => productEditorData(id, signal), [id]);
  const route = useManagementRoute('/products');
  return (
    <>
      <EditorBack href={route.back} />
      <RecordLoader key={id ?? 'new'} load={load}>
        {(data) => <EditProduct product={data.product} references={data.references} finish={route.finish} />}
      </RecordLoader>
    </>
  );
}
function EditProduct({
  product,
  references,
  finish,
}: {
  product?: AdminProduct;
  references: ProductReferences;
  finish: () => void;
}) {
  const { lang, setBusy: onSavingChange, setDirty } = useDashboard();
  const [editor, setEditor] = useState<EditorState>(() => ({
    product,
    draft: product ? draftFromProduct(product) : emptyProductDraft(),
  }));
  const [editorError, setEditorError] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const savingRef = useRef(false);
  useEffect(
    () => () => {
      setDirty(false);
      if (savingRef.current) onSavingChange(false);
    },
    [setDirty, onSavingChange],
  );
  async function save(event: FormEvent) {
    event.preventDefault();
    if (unconfirmed || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    onSavingChange(true);
    setEditorError(null);
    try {
      await saveProductDraft(
        editor.product,
        editor.draft,
        async (method, payload) => {
          const response = await apiRequest<{ item: AdminProduct }>('/api/admin/products', {
            method,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const saved = response.data?.item;
          if (
            !saved ||
            !recordId.test(saved.id) ||
            !Number.isFinite(Date.parse(saved.updatedAt)) ||
            typeof saved.name?.ar !== 'string' ||
            typeof saved.description?.ar !== 'string' ||
            !saved.category?.id ||
            !saved.brand?.id ||
            !Number.isSafeInteger(saved.priceUsdCents) ||
            (method === 'PATCH' && 'id' in payload && saved.id !== payload.id)
          ) {
            throw new ApiError(
              'Could not confirm the product save. Review the list before retrying.',
              200,
              response.requestId,
              'UNCONFIRMED_SAVE',
            );
          }
          return saved;
        },
        (product, draft) => setEditor({ product, draft }),
        verifyAtomicVariantCreate,
        verifyBackendMvp,
      );
      setDirty(false);
      finish();
    } catch (reason) {
      if (reason instanceof ProductSaveError) {
        const failure = reason.reason;
        if (
          failure instanceof ApiError &&
          (failure.code === 'UNCONFIRMED_SAVE' ||
            (!editor.product && !reason.product && (failure.status < 400 || failure.status >= 500)))
        ) {
          setUnconfirmed(true);
        }
        if (reason.product) setEditor({ product: reason.product, draft: reason.draft });
        setEditorError(reason);
      } else setEditorError(reason ?? new Error('Unknown error'));
      savingRef.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  }
  return (
    <ProductForm
      editor={editor}
      references={references}
      lang={lang}
      saving={saving}
      unconfirmed={unconfirmed}
      error={
        unconfirmed
          ? (lang === 'ar'
              ? 'تعذّر تأكيد الحفظ. راجع قائمة المنتجات قبل إعادة المحاولة.'
              : 'Could not confirm the save. Review the product list before retrying.') +
            ' ' +
            localizedProductError(editorError, lang)
          : editorError
            ? localizedProductError(editorError, lang)
            : ''
      }
      onChange={(draft) => {
        if (!savingRef.current) {
          setDirty(true);
          setEditor({ ...editor, draft });
        }
      }}
      onSave={save}
      onCancel={() => {
        if (!savingRef.current) finish();
      }}
      onReload={() => {
        if (!savingRef.current) finish();
      }}
    />
  );
}
