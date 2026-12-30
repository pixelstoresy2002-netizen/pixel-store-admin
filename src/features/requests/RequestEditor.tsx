'use client';

import AdminSelect from '@/components/AdminSelect';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { RequestIdentity } from './RequestIdentity';
import { apiRequest, ApiError } from '@/lib/api';
import { verifyBackendMvp } from '@/lib/backend-version';
import {
  matchesSavedRequest,
  normalizeRequestList,
  requestDraftPayload,
  requestListQuery,
  requestStatuses as statuses,
} from '@/lib/request-history';

import type { AdminCustomerRequest, CustomerRequestStatus, Language, Pagination } from '@/types/api';
import RequestHistoryDetails from '@/components/admin/RequestHistoryDetails';
import { RecordLoader } from '@/components/RecordLoader';
import { PageHeader } from '@/components/PageHeader';
import { FormActions } from '@/components/FormActions';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { findRecord } from '@/lib/admin-routing';
import { copy, labels, errorText } from './presentation';
export default function RequestEditor({ id }: { id: string }) {
  const { lang, setDirty, setBusy } = useDashboard();
  const route = useManagementRoute('/requests');
  useEffect(
    () => () => {
      setBusy(false);
      setDirty(false);
    },
    [setBusy, setDirty],
  );
  const load = useCallback(
    async (signal: AbortSignal) => {
      const found = await findRecord<
        AdminCustomerRequest,
        { items: AdminCustomerRequest[]; pagination: Pagination }
      >(
        id,
        async (page, s) =>
          normalizeRequestList(
            (await apiRequest('/api/admin/customer-requests?' + requestListQuery(page, '', ''), {}, s)).data,
          ),
        signal,
      );
      return found?.item ?? null;
    },
    [id],
  );
  return (
    <>
      <PageHeader href={route.back} title={lang === 'ar' ? 'تعديل الطلب' : 'Edit request'} />
      <RecordLoader key={id} load={load}>
        {(item) => (
          <RequestCard
            item={item}
            lang={lang}
            locked={false}
            onDirty={setDirty}
            onSaved={route.finish}
            onReload={route.finish}
          />
        )}
      </RecordLoader>
    </>
  );
}
function RequestCard({
  item,
  lang,
  locked,
  onDirty,
  onSaved,
  onReload,
}: {
  item: AdminCustomerRequest;
  lang: Language;
  locked: boolean;
  onDirty: (dirty: boolean) => void;
  onSaved: () => void;
  onReload: () => void;
}) {
  const t = copy[lang];
  const { setBusy } = useDashboard();
  const titleId = useId();
  const errorId = useId();
  const productName = item.productName?.[lang] || item.productName?.ar || '—';
  const [status, setStatus] = useState(item.status);
  const [notes, setNotes] = useState(item.adminNotes ?? '');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [needsReload, setNeedsReload] = useState(false);
  const dirty = status !== item.status || notes !== (item.adminNotes ?? '');
  function update(nextStatus: CustomerRequestStatus, nextNotes: string) {
    if (savingRef.current || locked || needsReload) return;
    setStatus(nextStatus);
    setNotes(nextNotes);
    setError(null);
    onDirty(nextStatus !== item.status || nextNotes !== (item.adminNotes ?? ''));
  }
  async function save() {
    if (savingRef.current || locked || needsReload) return;
    try {
      const payload = requestDraftPayload(item, status, notes);
      if (!payload) return;
      savingRef.current = true;
      setBusy(true);
      setSaving(true);
      setError(null);
      if (!(await verifyBackendMvp())) throw new Error('UNVERIFIED_RELEASE');
      const response = await apiRequest<unknown>('/api/admin/customer-requests', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!matchesSavedRequest(response.data, item.id))
        throw new ApiError('Invalid save receipt', 200, response.requestId, 'UNCONFIRMED_SAVE');
      onSaved();
      onDirty(false);
    } catch (reason) {
      const uncertain = reason instanceof ApiError && (reason.status < 400 || reason.status >= 500);
      setNeedsReload(uncertain || (reason instanceof ApiError && [404, 409].includes(reason.status)));
      setError(
        uncertain
          ? new ApiError('Unconfirmed save', reason.status, reason.requestId, 'UNCONFIRMED_SAVE')
          : (reason ?? new Error('Unknown')),
      );
      savingRef.current = false;
      setBusy(false);
      setSaving(false);
    }
  }
  return (
    <article
      aria-labelledby={titleId}
      aria-busy={saving}
      className="management-card editor-card request-editor"
    >
      <RequestIdentity item={item} lang={lang} titleId={titleId} />
      <section className="request-editor-section">
        <h3>{lang === 'ar' ? 'بيانات العميل' : 'Customer details'}</h3>
        <dl className="request-contact">
          <div><dt>{lang === 'ar' ? 'اسم العميل' : 'Customer name'}</dt><dd><bdi>{item.customerName}</bdi></dd></div>
          <div><dt>{lang === 'ar' ? 'رقم الهاتف' : 'Phone number'}</dt><dd><bdi dir="ltr">{item.customerPhone}</bdi></dd></div>
        </dl>
        {item.note && <div className="customer-message">
          <h4>{lang === 'ar' ? 'رسالة العميل' : 'Customer message'}</h4>
          <p dir="auto" className="whitespace-pre-wrap">{item.note}</p>
        </div>}
      </section>
      <div className="request-editor-section request-edit-fields">
        <label className="editor-field">{t.filter}
          <AdminSelect lang={lang} aria-label={`${t.filter} — ${productName} (${item.customerName})`}
            aria-describedby={error ? errorId : undefined} disabled={locked || saving || needsReload}
            value={status} onChange={event => update(event.target.value as CustomerRequestStatus, notes)}>
            {statuses.map(value => <option value={value} key={value}>{labels[value][lang]}</option>)}
          </AdminSelect>
        </label>
        <label className="editor-field">{t.notes}
          <textarea aria-label={`${t.notes} — ${productName} (${item.customerName})`}
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error instanceof Error && error.message === 'NOTES_TOO_LONG' ? true : undefined}
            disabled={locked || saving || needsReload} maxLength={2000} dir="auto" rows={3} value={notes}
            onChange={event => update(status, event.target.value)} />
        </label>
      </div>
      <RequestHistoryDetails item={item} lang={lang} heading />
      {Boolean(error) && (
        <div role="alert" className="mt-3 rounded bg-rose-50 p-3 text-sm text-rose-800">
          <span id={errorId}>{errorText(error, lang)}</span>{' '}
          <button type="button" disabled={saving} onClick={onReload} className="ms-2 font-bold underline">
            {t.reload}
          </button>
        </div>
      )}
      <FormActions lang={lang} saving={saving} saveDisabled={!dirty || locked || needsReload} discardDisabled={!dirty || locked}
        onSave={() => void save()} onDiscard={() => {
          if (needsReload) onReload();
          else update(item.status, item.adminNotes ?? '');
        }} />
    </article>
  );
}
