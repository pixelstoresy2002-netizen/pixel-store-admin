'use client';
import ProductPicker from '@/features/products/ProductPicker';
import AdminSelect from '@/components/AdminSelect';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { scheduleInstant, scheduleLocalValue } from '@/lib/syria-time';
import { ApiError } from '@/lib/api';
import {
  fetchResource,
  resourceDraft,
  resourceFields,
  ResourceMutationUncertain,
  ResourceValidationError,
  saveResource,
  type ResourceKind,
  type ResourceRecord,
} from '@/lib/admin-resources';

import { GalleryValidationError, hydrateGallery, serializeGallery } from '@/lib/gallery';
import GalleryEditor from '@/components/admin/GalleryEditor';
import {
  ServiceContentError,
  hydrateServiceContent,
  serializeServiceContent,
  type ServiceContentItem,
} from '@/lib/service-content';
import CategoryRelationshipPicker from '@/components/admin/CategoryRelationshipPicker';
import ServiceContentEditor from '@/components/admin/ServiceContentEditor';
import SafeImage from '@/components/admin/SafeImage';
import ReadyMediaPicker from '@/components/admin/ReadyMediaPicker';
import { findRecord } from '@/lib/admin-routing';
import { PageHeader, pageTitleId } from '@/components/PageHeader';
import { FormActions } from '@/components/FormActions';
import { RecordLoader } from '@/components/RecordLoader';
import { isTaxonomy, taxonomyEditNamesAr, resourceNames, apiFeedback, errorMessages, reloadCodes, resourceBase, resourceCopy } from './presentation';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { linkedCount, LinkedProducts, productLabel, ReferenceStatus, useProductDirectory } from '@/features/products/ProductReferences';

function initialEditor(kind: ResourceKind, item?: ResourceRecord) {
  const images =
    kind === 'services' && item && Array.isArray(item.images)
      ? [...item.images]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((image: { id: string; altAr: string | null; altEn: string | null }) => ({
            id: image.id,
            alt: { ar: image.altAr, en: image.altEn },
          }))
      : undefined;
  const gallery = hydrateGallery(images);
  const highlights = kind === 'services' ? hydrateServiceContent(item ? item.highlights : []) : undefined;
  const workflow = kind === 'services' ? hydrateServiceContent(item ? item.workflowSteps : []) : undefined;
  return {
    item,
    draft: resourceDraft(kind, item),
    gallery,
    initialGallery: gallery,
    highlights,
    initialHighlights: highlights,
    workflow,
    initialWorkflow: workflow,
  };
}
export default function ResourceEditor({ kind, id }: { kind: ResourceKind; id?: string }) {
  const { lang } = useDashboard();
  const t = resourceCopy(lang);
  const route = useManagementRoute(resourceBase(kind));
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!id) {
        await fetchResource(kind, 1, signal);
        return { item: undefined };
      }
      return findRecord<ResourceRecord, Awaited<ReturnType<typeof fetchResource>>>(
        id,
        (page, s) => fetchResource(kind, page, s, undefined, 50),
        signal,
      );
    },
    [kind, id],
  );
  return (
    <>
      <PageHeader href={route.back} title={`${id ? t.edit : t.create} ${id && lang === 'ar' && isTaxonomy(kind)
        ? taxonomyEditNamesAr[kind]
        : resourceNames[kind][lang]}`} />
      <RecordLoader key={kind + (id ?? 'new')} load={load}>
        {({ item }) => <>
          {item && isTaxonomy(kind) && <p className="text-sm text-slate-600"><bdi>{String(
            kind === 'brands' ? item.name : item[lang === 'ar' ? 'nameAr' : 'nameEn'] || item.nameAr || item.nameEn
          )}</bdi></p>}
          <ResourceForm kind={kind} item={item} finish={route.finish} />
        </>}
      </RecordLoader>
    </>
  );
}
function ResourceForm({
  kind,
  item,
  finish,
}: {
  kind: ResourceKind;
  item?: ResourceRecord;
  finish: () => void;
}) {
  const { lang, ownerId, setDirty, setBusy } = useDashboard();
  const route = useManagementRoute(resourceBase(kind));
  const directory = useProductDirectory((kind === 'offers' && !!item) || (kind === 'use-case-tags' && !!item && linkedCount(item) !== 0), kind === 'use-case-tags');
  const products = directory.result && directory.result !== 'error' ? directory.result.products : [];
  const offerProduct = products.find(product => product.id === item?.productId);
  const editorErrorId = useId();
  const [editor, updateEditor] = useState(() => initialEditor(kind, item));
  function setEditor(next: typeof editor) {
    if (!savingRef.current) {
      setDirty(true);
      updateEditor(next);
    }
  }
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const savingRef = useRef(false);
  const uploadRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  useEffect(
    () => () => {
      setDirty(false);
      setBusy(false);
    },
    [setDirty, setBusy],
  );
  const t = resourceCopy(lang);
  const reloadOnClose =
    saveError instanceof ResourceMutationUncertain ||
    (saveError instanceof ApiError && reloadCodes.has(saveError.code ?? ''));
  const savedImage = typeof item?.imageUrl === 'string' ? item.imageUrl : '';
  const hasSavedImage = Boolean(savedImage || item?.imagePublicId);
  const preview = String(editor.draft.__previewUrl || (editor.draft.__clearMedia ? '' : savedImage));
  const hasImage = Boolean(preview || (!editor.draft.__clearMedia && hasSavedImage));
  function close() {
    if (!savingRef.current && !uploadRef.current) finish();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!editor || savingRef.current || uploadRef.current || saveError instanceof ResourceMutationUncertain) return;
    savingRef.current = true;
    setBusy(true);
    setSaving(true);
    setSaveError(null);
    try {
      const changed = JSON.stringify(editor.gallery) !== JSON.stringify(editor.initialGallery);
      const gallery =
        changed && editor.gallery && editor.initialGallery
          ? serializeGallery(editor.initialGallery, editor.gallery)
          : undefined;
      const content: { highlights?: ServiceContentItem[]; workflowSteps?: ServiceContentItem[] } = {};
      if (editor.highlights && JSON.stringify(editor.highlights) !== JSON.stringify(editor.initialHighlights))
        content.highlights = serializeServiceContent(editor.highlights, false);
      if (editor.workflow && JSON.stringify(editor.workflow) !== JSON.stringify(editor.initialWorkflow))
        content.workflowSteps = serializeServiceContent(editor.workflow, true);
      await saveResource(kind, editor.draft, editor.item, gallery, content);
      setDirty(false);
      finish();
    } catch (error) {
      setSaveError(error ?? new Error('Unknown error'));
      savingRef.current = false;
      setBusy(false);
      setSaving(false);
    }
  }
  return (
    <form
      onChangeCapture={() => setDirty(true)}
      aria-labelledby={pageTitleId}
      aria-describedby={saveError ? editorErrorId : undefined}
      aria-busy={saving || uploading}
      onSubmit={submit}
      className="management-card editor-card space-y-3"
    >
      {kind === 'use-case-tags' && <p className="text-sm text-slate-600">{lang === 'ar'
        ? 'اختاري الفئات الرئيسية لهذا الاستخدام. سيشمل فروعها بعد تفعيل التوريث في الخادم. تُدار روابط المنتجات من نموذج المنتج.'
        : 'Choose the main categories for this use. Their subcategories will be included when the server supports inheritance. Manage product assignments in the product editor.'}</p>}
      {kind === 'use-case-tags' && item && <LinkedProducts directory={directory} lang={lang} item={item}
        from={resourceBase(kind) + '/' + item.id + '/edit' + (route.params.size ? '?' + route.params.toString() : '')} />}
      {kind === 'offers' && (
        <div className="space-y-1 text-sm text-slate-600">
          {editor.item && <ReferenceStatus directory={directory} lang={lang} />}
          {editor.item && directory.result && directory.result !== 'error' && (
            <p>
              {lang === 'ar' ? 'المنتج' : 'Product'}: <bdi>{offerProduct ? productLabel(offerProduct, lang) : lang === 'ar' ? 'غير متاح' : 'Unavailable'}</bdi>
            </p>
          )}
          <p>
            {lang === 'ar'
              ? 'يجب أن يكون سعر العرض أقل من السعر الأساسي للمنتج. يتحقق الخادم من تعارض الفترات ومن أهلية المنتج للعرض.'
              : 'The offer price must be below the product base price. The server checks overlapping windows and product eligibility.'}
          </p>
        </div>
      )}
      {Boolean(saveError) && (
        <p id={editorErrorId} role="alert" className="rounded bg-rose-50 p-3 text-rose-800">
          {saveError instanceof ResourceMutationUncertain
            ? lang === 'ar'
              ? 'تعذّر تأكيد نتيجة الحفظ. أعد تحميل القائمة قبل المحاولة.'
              : 'The save result could not be confirmed. Reload the list before retrying.'
            : saveError instanceof ApiError
              ? apiFeedback(saveError, lang, t.error)
              : saveError instanceof ServiceContentError
                ? lang === 'ar'
                  ? 'أدخل عنواناً باللغتين لكل بند، ووصفاً باللغتين لكل خطوة عمل.'
                  : 'Enter both titles for every item and both descriptions for each workflow step.'
                : saveError instanceof GalleryValidationError
                  ? errorMessages.INVALID_GALLERY[lang]
                  : t.error}{' '}
          {saveError instanceof ResourceValidationError &&
            resourceFields[kind].some((field) => field.key === saveError.message) && (
              <span>{resourceFields[kind].find((field) => field.key === saveError.message)?.[lang]}</span>
            )}{' '}
          {(saveError instanceof ApiError || saveError instanceof ResourceMutationUncertain) &&
            saveError.requestId && <span dir="ltr">({saveError.requestId})</span>}
          {reloadOnClose && (
            <button type="button" onClick={close} className="ms-2 font-bold underline">
              {lang === 'ar' ? 'تجاهل المسودة وتحديث القائمة' : 'Discard draft and reload list'}
            </button>
          )}
        </p>
      )}
      <fieldset disabled={saving || uploading} aria-busy={saving || uploading} className="grid gap-3 border-0 p-0 sm:grid-cols-2">
        {resourceFields[kind]
          .filter((field) => field.key !== 'slug' && !(editor.item && field.createOnly))
          .map((field) =>
            field.key === 'productId' ? <ProductPicker key={field.key} lang={lang} value={String(editor.draft.productId)}
              onChange={productId => setEditor({ ...editor, draft: { ...editor.draft, productId } })} /> : field.key === 'parentId' || field.key === 'categoryIds' ? (
              <CategoryRelationshipPicker
                key={field.key}
                lang={lang}
                multiple={field.key === 'categoryIds'}
                categoryId={field.key === 'parentId' ? editor.item?.id : undefined}
                selected={String(editor.draft[field.key] ?? '')
                  .split(',')
                  .map((id) => id.trim())
                  .filter(Boolean)}
                onChange={(ids) =>
                  setEditor({ ...editor, draft: { ...editor.draft, [field.key]: ids.join(', ') } })
                }
              />
            ) : field.key === 'mediaId' && kind === 'categories' ? (
              <fieldset key={field.key} className="min-w-0 space-y-2">
                <legend className="text-sm font-semibold">{lang === 'ar' ? 'صورة الفئة' : 'Category image'}</legend>
                {editor.draft.parentId && <p className="text-xs text-slate-600">{lang === 'ar'
                  ? 'تظهر الصورة في اختصار الفئة الفرعية ضمن الكتالوج.'
                  : 'Shown on this subcategory’s quick-browse tile in the catalog.'}</p>}
                {hasImage && <div className="w-28"><SafeImage key={preview} url={preview}
                  alt={lang === 'ar' ? 'صورة الفئة المختارة' : 'Selected category image'} lang={lang} /></div>}
                <ReadyMediaPicker lang={lang} singleImageLabel={hasImage ? (lang === 'ar' ? 'تغيير الصورة' : 'Change image') : (lang === 'ar' ? 'اختيار صورة' : 'Choose image')}
                  selectedIds={editor.draft.mediaId ? [String(editor.draft.mediaId)] : []} selectedUrls={preview ? [preview] : []}
                  onSelect={media => setEditor({ ...editor, draft: { ...editor.draft, mediaId: media.id, __previewUrl: media.url ?? '', __clearMedia: false } })} />
                {hasImage && <button type="button" className="admin-action admin-action-secondary"
                  onClick={() => setEditor({ ...editor, draft: { ...editor.draft, mediaId: '', __previewUrl: '', __clearMedia: hasSavedImage } })}>
                  {lang === 'ar' ? 'إزالة الصورة' : 'Remove image'}
                </button>}
                {hasSavedImage && (editor.draft.__clearMedia || editor.draft.mediaId) && <button type="button" className="underline"
                  onClick={() => setEditor({ ...editor, draft: { ...editor.draft, mediaId: '', __previewUrl: '', __clearMedia: false } })}>
                  {lang === 'ar' ? 'استعادة الصورة الأصلية' : 'Restore original image'}
                </button>}
              </fieldset>
            ) : field.key === 'mediaId' ? (
              <fieldset key={field.key} className="min-w-0 space-y-2">
                <legend className="text-sm font-semibold">{lang === 'ar' ? 'الصورة' : 'Image'}</legend>
                {editor.draft.mediaId ? (
                  <>
                    <SafeImage
                      key={String(editor.draft.mediaId)}
                      url={String(editor.draft.__previewUrl || '')}
                      alt=""
                      lang={lang}
                    />
                    <button
                      type="button"
                      className="ms-2 underline"
                      onClick={() =>
                        setEditor({ ...editor, draft: { ...editor.draft, mediaId: '', __previewUrl: '' } })
                      }
                    >
                      {lang === 'ar' ? 'تراجع عن الاختيار' : 'Undo selection'}
                    </button>
                  </>
                ) : (
                  kind === 'banners' &&
                  editor.item && <SafeImage url={String(editor.item.imageUrl)} alt="" lang={lang} />
                )}
                <ReadyMediaPicker
                  lang={lang}
                  selectedIds={editor.draft.mediaId ? [String(editor.draft.mediaId)] : []}
                  onSelect={(media) =>
                    setEditor({
                      ...editor,
                      draft: {
                        ...editor.draft,
                        mediaId: media.id,
                        __previewUrl: media.url ?? '',
                        __clearMedia: false,
                      },
                    })
                  }
                />
              </fieldset>
            ) : (
              <label key={field.key} className="text-sm font-semibold">
                {field[lang]}
                {field.required && !editor.item ? ' *' : ''}
                {field.type === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={editor.draft[field.key] === true}
                    onChange={(event) =>
                      setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.checked } })
                    }
                    className="ms-2"
                  />
                ) : field.type === 'date' ? (
                  <input type="datetime-local" step="any" lang={lang === 'ar' ? 'ar-SY' : 'en-GB'}
                    value={scheduleLocalValue(String(editor.draft[field.key])) || String(editor.draft[field.key] ?? '')}
                    onChange={event => {
                      const wall = event.target.value;
                      const value = scheduleInstant(wall, String(editor.item?.[field.key] ?? '')) ?? wall;
                      setEditor({ ...editor, draft: { ...editor.draft, [field.key]: value } });
                    }} className="mt-1 block w-full rounded border p-2 font-normal" />
                ) : field.type === 'banner-kind' || field.type === 'destination' ? (
                  <AdminSelect lang={lang}
                    value={String(editor.draft[field.key])}
                    onChange={(event) =>
                      setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.value } })
                    }
                    className="mt-1 block w-full rounded border p-2 font-normal"
                  >
                    <option value="">
                      {field.type === 'banner-kind'
                        ? lang === 'ar'
                          ? 'اختر النوع'
                          : 'Select kind'
                        : t.noDestination}
                    </option>
                    {(field.type === 'banner-kind'
                      ? ['HERO', 'PROMO']
                      : ['/', '/catalog', '/offers', '/services', '/contact']
                    ).map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </AdminSelect>
                ) : (
                  <input
                    type="text"
                    dir={field.key.endsWith('Ar') ? 'rtl' : 'ltr'}
                    inputMode={field.type === 'number' ? 'numeric' : undefined}
                    value={String(editor.draft[field.key])}
                    onChange={(event) =>
                      setEditor({ ...editor, draft: { ...editor.draft, [field.key]: event.target.value } })
                    }
                    className="mt-1 block w-full rounded border p-2 font-normal"
                  />
                )}
              </label>
            ),
          )}
      </fieldset>
      {kind === 'services' && (
        <fieldset disabled={saving || uploading} className="border-0 p-0">
          <GalleryEditor creating={!editor.item} ownerId={saveError instanceof ResourceMutationUncertain ? undefined : ownerId}
            onUploadBusy={busy => { uploadRef.current = busy; setUploading(busy); setBusy(busy); }}
            lang={lang}
            value={editor.gallery}
            originalImages={Array.isArray(editor.item?.images) ? editor.item.images : []}
            onChange={(gallery) => setEditor({ ...editor, gallery })}
          />
        </fieldset>
      )}
      {kind === 'services' && (
        <fieldset disabled={saving || uploading} className="space-y-3 border-0 p-0">
          <ServiceContentEditor
            lang={lang}
            value={editor.highlights}
            workflow={false}
            onChange={(highlights) => setEditor({ ...editor, highlights })}
          />
          <ServiceContentEditor
            lang={lang}
            value={editor.workflow}
            workflow
            onChange={(workflow) => setEditor({ ...editor, workflow })}
          />
        </fieldset>
      )}
      <FormActions lang={lang} saving={saving} saveDisabled={uploading || saveError instanceof ResourceMutationUncertain}
        discardDisabled={uploading} onDiscard={close} />
    </form>
  );
}
