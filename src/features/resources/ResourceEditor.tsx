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
import { EditorBack } from '@/components/EditorBack';
import { RecordLoader } from '@/components/RecordLoader';
import { titles, apiFeedback, errorMessages, reloadCodes, resourceBase, resourceCopy } from './presentation';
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
      <EditorBack href={route.back} />
      <RecordLoader key={kind + (id ?? 'new')} load={load}>
        {(result) => <ResourceForm kind={kind} item={result.item} finish={route.finish} />}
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
  const directory = useProductDirectory((kind === 'offers' && !!item) || (kind === 'use-case-tags' && !!item && linkedCount(item) !== 0));
  const products = directory.result && directory.result !== 'error' ? directory.result.products : [];
  const offerProduct = products.find(product => product.id === item?.productId);
  const editorTitleId = useId();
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
      aria-labelledby={editorTitleId}
      aria-describedby={saveError ? editorErrorId : undefined}
      aria-busy={saving || uploading}
      onSubmit={submit}
      className="space-y-3 rounded-xl border bg-white p-4"
    >
      <h2 id={editorTitleId} className="font-bold">
        {editor.item ? t.edit : t.create} · {titles[kind][lang]}
      </h2>
      {kind === 'use-case-tags' && <p className="text-sm text-slate-600">{lang === 'ar'
        ? 'اختاري الفئات التي سيظهر لها هذا الاستخدام في نموذج المنتج.'
        : 'Choose the categories that should offer this use in the product form.'}</p>}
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
      {kind === 'categories' && editor.item && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={saving || uploading}
            checked={editor.draft.__clearMedia === true}
            onChange={(event) =>
              setEditor({
                ...editor,
                draft: { ...editor.draft, __clearMedia: event.target.checked, mediaId: '', __previewUrl: '' },
              })
            }
          />
          {lang === 'ar' ? 'إزالة صورة الفئة الحالية' : 'Remove current category image'}
        </label>
      )}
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
      <div className="flex gap-2">
        <button
          disabled={saving || uploading || saveError instanceof ResourceMutationUncertain}
          className="rounded bg-[#111318] px-4 py-2 font-bold text-white disabled:opacity-40"
        >
          {saving ? t.saving : t.save}
        </button>
        <button
          type="button"
          disabled={saving || uploading}
          onClick={close}
          className="rounded border px-4 py-2 disabled:opacity-40"
        >
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
