/**
 * The CLI Doctor row's configuration page on the Plugins page (CONTRACT.md
 * §v2.18).
 *
 * The Plugins page declares `plugins.row.config` (keyed, `key` =
 * `<package name>#<row id>`), gives the row a **Configure** control and renders
 * the entry twice: `view: 'summary'` for the one-liner (used when the row has no
 * description of its own) and `view: 'page'` for the form with its own save
 * control. Values and writes ride the platform's `configForms` service
 * (`ctx.configForms.get('cli-doctor')` → `getSnapshot`/`subscribe`/`mutate`);
 * the optional owner `form` prop is used as a fallback source when the service
 * is not reachable.
 *
 * Constraints this module honours: it requires **no** Harness Client package
 * (its controls are plain React + inline styles, colours come from
 * `--dsw-alias-*` tokens only), it never throws when the Host exposes no Config
 * schema (read-only explanation instead of a form), and it never writes anything
 * until the user presses save.
 *
 * @module dsh-cli-doctor/client/config-page
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslate } from './use-translate.js';

/** Seat this page occupies on the Plugins page. */
export const CONFIG_SEAT = 'plugins.row.config';
/** Cell key the Plugins page dispatches: `<package name>#<row id>`. */
export const CONFIG_KEY = 'dsh-cli-doctor#cli-doctor';
/** Host plugin entry id whose configuration this page edits. */
export const CONFIG_ENTRY_ID = 'cli-doctor';

/**
 * The configuration keys the Host schema declares (CONTRACT.md §v2.18), in
 * display order. Only implemented keys appear — nothing here may suggest a
 * setting the Host does not honour.
 */
export const CONFIG_FIELDS = [
  { key: 'autoCheck', type: 'boolean', fallback: true },
  { key: 'staleAfterHours', type: 'number', fallback: 12, min: 0 },
  { key: 'keepHistory', type: 'number', fallback: 20, min: 0 },
  { key: 'checkTimeoutMs', type: 'number', fallback: 900000, min: 0 },
  { key: 'pypiIndex', type: 'string', fallback: '' },
  { key: 'pipTimeoutMs', type: 'number', fallback: 90000, min: 0 },
];

/* ------------------------------------------------------------- form seam -- */

let activeForm = null;
const formListeners = new Set();

/** Notify every form subscriber; a broken one must not strand the rest. */
function notifyForm() {
  for (const listener of [...formListeners]) {
    try {
      listener();
    } catch {
      /* ignore */
    }
  }
}

/**
 * Install the form this page reads and writes (set by `apply`, cleared on
 * dispose).
 *
 * @param form - a `ConfigForm`-shaped object (`getSnapshot`, `subscribe`,
 *   `mutate`/`set`), or null to remove it.
 * @returns the form now in effect.
 */
export function setConfigForm(form) {
  activeForm = form && typeof form === 'object' && typeof form.getSnapshot === 'function' ? form : null;
  notifyForm();
  return activeForm;
}

/** The form currently installed, or null. */
export function getConfigForm() {
  return activeForm;
}

/** Remove the installed form (the plugin disposer calls this). */
export function resetConfigForm() {
  return setConfigForm(null);
}

/**
 * Subscribe to form swaps (a plugin reload installs a new form).
 *
 * @param listener - called after every swap.
 * @returns the unsubscribe function.
 */
export function subscribeConfigForm(listener) {
  if (typeof listener !== 'function') return () => {};
  formListeners.add(listener);
  return () => formListeners.delete(listener);
}

/**
 * Resolve the platform form for this row from a client context.
 *
 * @param ctx - client root context.
 * @returns the `ConfigForm` for `cli-doctor`, or null when the runtime has no
 *   `configForms` service or the call fails.
 */
export function resolveConfigForm(ctx) {
  if (!ctx || typeof ctx.get !== 'function') return null;
  let forms = null;
  try {
    forms = ctx.get('configForms');
  } catch {
    return null;
  }
  if (!forms || typeof forms.get !== 'function') return null;
  try {
    const form = forms.get(CONFIG_ENTRY_ID);
    return form && typeof form.getSnapshot === 'function' ? form : null;
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------- pure helpers -- */

/** Plain-object view of a possibly missing record. */
function asRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

/**
 * Normalize whatever form-like object we hold into the state the page renders.
 *
 * @param form - a `ConfigForm`, an owner `ConfigPageForm` (`{state, mutate}`),
 *   or null.
 * @param snapshotOverride - the snapshot the component already subscribed to
 *   (avoids a second read and keeps the reference stable).
 * @returns `{form, snapshot, status, value, writable, revision, reason}` where
 *   `reason` is `null` when the form is usable and otherwise names the
 *   read-only explanation to show.
 */
export function readConfigState(form, snapshotOverride) {
  const record = asRecord(form);
  if (!record) {
    return { form: null, snapshot: null, status: 'unavailable', value: null, writable: false, revision: undefined, reason: 'noForm' };
  }
  const snapshot = asRecord(snapshotOverride)
    || asRecord(typeof record.getSnapshot === 'function' ? record.getSnapshot() : record.state)
    || {};
  const status = typeof snapshot.status === 'string' ? snapshot.status : 'loading';
  const value = asRecord(snapshot.value);
  const writable = snapshot.writable !== false;
  const revision = typeof snapshot.revision === 'number' && Number.isFinite(snapshot.revision) ? snapshot.revision : undefined;
  let reason = null;
  if (status === 'loading') reason = 'loading';
  else if (status === 'unavailable' || !value) reason = 'unavailable';
  else if (!writable) reason = 'notWritable';
  return { form: record, snapshot, status, value, writable, revision, reason };
}

/**
 * The editable value of one field, as the control type expects it.
 *
 * @param value - the accepted Host section (anything).
 * @param field - one {@link CONFIG_FIELDS} entry.
 * @returns a boolean, a number or a string; the field fallback for missing input.
 */
export function fieldValue(value, field) {
  const record = asRecord(value);
  const raw = record ? record[field.key] : undefined;
  if (field.type === 'boolean') return typeof raw === 'boolean' ? raw : field.fallback;
  if (field.type === 'number') {
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? numeric : field.fallback;
  }
  return typeof raw === 'string' ? raw : field.fallback;
}

/**
 * Parse one control's raw input into a writable value.
 *
 * @param field - one {@link CONFIG_FIELDS} entry.
 * @param raw - the control's raw value (string for inputs, boolean for a switch).
 * @returns `{ok:true, value}` or `{ok:false}` when the input cannot be written.
 */
export function parseFieldInput(field, raw) {
  if (field.type === 'boolean') return { ok: true, value: raw === true || raw === 'true' };
  if (field.type === 'number') {
    const text = typeof raw === 'number' ? String(raw) : String(raw ?? '').trim();
    if (!text) return { ok: false };
    const numeric = Number(text);
    if (!Number.isFinite(numeric)) return { ok: false };
    if (typeof field.min === 'number' && numeric < field.min) return { ok: false };
    return { ok: true, value: numeric };
  }
  return { ok: true, value: typeof raw === 'string' ? raw : String(raw ?? '') };
}

/**
 * The write operations that turn the staged edits into one atomic mutation.
 *
 * @param edits - `{[key]: rawInput}` as staged by the controls.
 * @returns `{ok:true, ops}` or `{ok:false, invalid}` (`invalid` lists the keys
 *   whose value cannot be written).
 */
export function buildConfigOps(edits) {
  const record = asRecord(edits) || {};
  const ops = [];
  const invalid = [];
  for (const field of CONFIG_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(record, field.key)) continue;
    const parsed = parseFieldInput(field, record[field.key]);
    if (!parsed.ok) {
      invalid.push(field.key);
      continue;
    }
    ops.push({ op: 'set', path: [field.key], value: parsed.value });
  }
  return invalid.length ? { ok: false, ops: [], invalid } : { ok: true, ops, invalid: [] };
}

/**
 * Write the staged operations through the form.
 *
 * `mutate(ops, revision)` is preferred (one atomic namespace mutation fenced by
 * the revision the editor read); an owner form that only exposes `set` is
 * written field by field.
 *
 * @param form - the form to write through.
 * @param ops - operations from {@link buildConfigOps}.
 * @param revision - the revision read when the edits were staged.
 * @returns whether the Host accepted the write.
 */
export async function saveConfigOps(form, ops, revision) {
  const record = asRecord(form);
  if (!record || !Array.isArray(ops) || !ops.length) return true;
  try {
    if (typeof record.mutate === 'function') {
      return (await record.mutate(ops, revision)) === true;
    }
    if (typeof record.set === 'function') {
      let accepted = true;
      for (const op of ops) {
        const result = await record.set(op.path[0], op.value);
        if (result !== true) accepted = false;
      }
      return accepted;
    }
    return false;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------- styles -- */

const HAIRLINE = '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.28))';
const MUTED = 'var(--dsw-alias-label-secondary, rgba(127,127,127,0.9))';
const DANGER = 'var(--dsw-alias-state-error-primary, #b91c1c)';
const SUCCESS = 'var(--dsw-alias-state-success-primary, #047857)';

const S = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    fontSize: '13px',
    lineHeight: 1.55,
    fontFamily: 'inherit',
    color: 'var(--dsw-alias-label-primary, inherit)',
  },
  title: { margin: 0, fontSize: '14px', fontWeight: 600 },
  summary: { margin: 0, color: MUTED, fontSize: '12px' },
  note: { margin: 0, color: MUTED, fontSize: '12px' },
  warn: { margin: 0, color: DANGER, fontSize: '12px' },
  ok: { margin: 0, color: SUCCESS, fontSize: '12px' },
  rows: { display: 'flex', flexDirection: 'column', gap: '10px' },
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', border: HAIRLINE, borderRadius: '6px', padding: '8px 10px' },
  rowText: { display: 'flex', flexDirection: 'column', gap: '2px', flex: '1 1 220px', minWidth: 0 },
  label: { fontSize: '13px', fontWeight: 600 },
  description: { margin: 0, color: MUTED, fontSize: '12px' },
  input: {
    padding: '5px 8px',
    borderRadius: '6px',
    border: HAIRLINE,
    background: 'transparent',
    color: 'inherit',
    fontSize: '12px',
    fontFamily: 'inherit',
    minWidth: '120px',
  },
  checkbox: { width: '16px', height: '16px', cursor: 'pointer' },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' },
  button: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: HAIRLINE,
    background: 'transparent',
    color: 'inherit',
    fontSize: '13px',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  primary: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: '1px solid var(--dsw-alias-brand-primary, #2563eb)',
    background: 'transparent',
    color: 'var(--dsw-alias-brand-primary, #2563eb)',
    fontSize: '13px',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  disabled: { cursor: 'progress', opacity: 0.65 },
};

/* ----------------------------------------------------------- components -- */

/** Subscribe a component to the installed form's snapshot. */
function useFormSnapshot(form) {
  const pair = useMemo(() => ({
    subscribe: (listener) => {
      if (!form || typeof form.subscribe !== 'function') return () => {};
      try {
        return form.subscribe(listener) || (() => {});
      } catch {
        return () => {};
      }
    },
    getSnapshot: () => {
      if (!form) return null;
      if (typeof form.getSnapshot === 'function') {
        try {
          return form.getSnapshot();
        } catch {
          return null;
        }
      }
      return form.state || null;
    },
  }), [form]);
  if (typeof useSyncExternalStore === 'function') {
    return useSyncExternalStore(pair.subscribe, pair.getSnapshot, pair.getSnapshot);
  }
  const [snapshot, setSnapshot] = useState(pair.getSnapshot);
  useEffect(() => pair.subscribe(() => setSnapshot(pair.getSnapshot())), [pair]);
  return snapshot;
}

/** The one control for one field; the label and description stay ours. */
function FieldRow({ field, value, onChange, t, disabled }) {
  const id = `cli-doctor-config-${field.key}`;
  const label = t(`config.field.${field.key}`);
  const description = t(`config.field.${field.key}.desc`);
  return (
    <div style={S.row} data-dsh-cli-doctor-config-field={field.key}>
      <div style={S.rowText}>
        <label style={S.label} htmlFor={id}>{label}</label>
        <p style={S.description}>{description}</p>
      </div>
      {field.type === 'boolean' ? (
        <input
          id={id}
          type="checkbox"
          style={S.checkbox}
          checked={value === true}
          disabled={disabled}
          onChange={(event) => onChange(field.key, event.target.checked)}
        />
      ) : (
        <input
          id={id}
          type={field.type === 'number' ? 'number' : 'text'}
          style={S.input}
          value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
          disabled={disabled}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      )}
    </div>
  );
}

/**
 * The row's configuration entry.
 *
 * @param props - the Plugins page's owner props: `view` (`'summary'` or
 *   `'page'`) and the optional owner `form`.
 * @returns the one-liner for `view: 'summary'`, otherwise the form with its own
 *   save control — or a read-only explanation when no schema is available.
 */
export function CliDoctorConfigPage(props) {
  const t = useTranslate();
  const ownerProps = props && typeof props === 'object' ? props : {};
  const view = ownerProps.view === 'summary' ? 'summary' : 'page';
  const [installed, setInstalled] = useState(getConfigForm);
  const form = installed || (ownerProps.form && typeof ownerProps.form === 'object' ? ownerProps.form : null);
  const snapshot = useFormSnapshot(form);
  const state = readConfigState(form, snapshot);
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => subscribeConfigForm(() => {
    setInstalled(getConfigForm());
    setEdits({});
    setResult(null);
  }), []);

  if (view === 'summary') return t('config.summary');

  const reason = state.reason;
  if (reason) {
    const message = reason === 'loading'
      ? t('config.loading')
      : reason === 'notWritable'
        ? t('config.notWritable')
        : reason === 'noForm'
          ? t('config.noForm')
          : t('config.unavailable');
    return (
      <div style={S.page} data-dsh-cli-doctor-config="" data-dsh-cli-doctor-config-readonly={reason}>
        <h3 style={S.title}>{t('config.title')}</h3>
        <p style={S.summary}>{t('config.summary')}</p>
        <p style={S.note} role="status">{message}</p>
        {reason === 'unavailable' ? <p style={S.note}>{t('config.noSchema')}</p> : null}
        <p style={S.note}>{t('config.readOnlyHint')}</p>
      </div>
    );
  }

  const baseValue = state.value;
  const revision = state.revision;
  const staged = Object.keys(edits).length > 0;
  const plan = buildConfigOps(edits);
  const invalid = !plan.ok;
  const onChange = (key, raw) => {
    setResult(null);
    setEdits((previous) => ({ ...previous, [key]: raw }));
  };
  const onDiscard = () => {
    setEdits({});
    setResult(null);
  };
  const onSave = async () => {
    if (invalid || saving) return;
    setSaving(true);
    setResult(null);
    const accepted = await saveConfigOps(form, plan.ops, revision);
    setSaving(false);
    setResult(accepted ? 'saved' : 'failed');
    if (accepted) setEdits({});
  };

  return (
    <div style={S.page} data-dsh-cli-doctor-config="">
      <h3 style={S.title}>{t('config.title')}</h3>
      <p style={S.summary}>{t('config.summary')}</p>
      <div style={S.rows}>
        {CONFIG_FIELDS.map((field) => (
          <FieldRow
            key={field.key}
            field={field}
            t={t}
            disabled={saving}
            value={Object.prototype.hasOwnProperty.call(edits, field.key)
              ? edits[field.key]
              : fieldValue(baseValue, field)}
            onChange={onChange}
          />
        ))}
      </div>
      <div style={S.actions}>
        <button
          type="button"
          style={saving ? { ...S.primary, ...S.disabled } : S.primary}
          onClick={() => void onSave()}
          disabled={saving || invalid || !staged}
          data-dsh-cli-doctor-config-save=""
        >
          {saving ? t('config.saving') : t('config.save')}
        </button>
        <button
          type="button"
          style={S.button}
          onClick={onDiscard}
          disabled={saving || !staged}
          data-dsh-cli-doctor-config-discard=""
        >
          {t('config.discard')}
        </button>
        {invalid ? <span style={S.warn} role="status">{t('config.invalid')}</span> : null}
        {result === 'saved' ? <span style={S.ok} role="status">{t('config.saved')}</span> : null}
        {result === 'failed' ? <span style={S.warn} role="status">{t('config.saveFailed')}</span> : null}
      </div>
    </div>
  );
}
