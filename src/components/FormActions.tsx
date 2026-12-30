import type { Language } from '@/types/api';

type Props = {
  lang: Language;
  saving: boolean;
  saveDisabled?: boolean;
  discardDisabled?: boolean;
  saveLabel?: string;
  pendingLabel?: string;
  discardLabel?: string;
  onSave?: () => void;
  onDiscard: () => void;
};

export function FormActions({ lang, saving, saveDisabled, discardDisabled, saveLabel, pendingLabel, discardLabel, onSave, onDiscard }: Props) {
  const ar = lang === 'ar';
  return <div className="editor-actions">
    <button type={onSave ? 'button' : 'submit'} disabled={Boolean(saving || saveDisabled)} onClick={onSave}
      className="admin-action admin-action-primary">
      {saving ? pendingLabel ?? (ar ? 'جارٍ الحفظ…' : 'Saving…') : saveLabel ?? (ar ? 'حفظ التغييرات' : 'Save changes')}
    </button>
    <button type="button" disabled={Boolean(saving || discardDisabled)} onClick={onDiscard}
      className="admin-action admin-action-secondary">{discardLabel ?? (ar ? 'تجاهل التغييرات' : 'Discard changes')}</button>
  </div>;
}
