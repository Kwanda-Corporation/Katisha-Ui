import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, Check, Globe2, Info, Loader2, RefreshCw, RotateCcw, Save, ShieldCheck,
} from 'lucide-react';
import { api } from '../../api';
import { PageHeader, Button, EmptyState } from '../../components/ui';

type GroupCode = 'R' | 'EAC' | 'SADC' | 'AF' | 'INT';

interface RuleFormData {
  passport: string;
  visaNeeded: 'No' | 'Yes' | 'Free';
  howToGet: string;
  amount: string;
  feeUsd: string;
  yellowFever: 'Required' | 'Recommended';
  officialUrl: string;
  notes: string;
  verify: boolean;
  alsoCarry: string;
}

interface AdminRuleCell {
  group: GroupCode;
  defaultRule: RuleFormData & { alsoCarry: string[] };
  override: (Partial<RuleFormData> & { alsoCarry?: string[]; updatedAt?: string }) | null;
  effective: RuleFormData & { alsoCarry: string[] };
  isOverridden: boolean;
}

interface AdminDestination {
  code: string;
  name: string;
  flag: string;
  officialUrl: string;
  groups: AdminRuleCell[];
}

interface AdminGroup {
  code: GroupCode;
  label: string;
  description: string;
}

interface AdminException {
  destinationCode: string;
  destinationName: string;
  nationalityCodes: string[];
  nationalityNames: string;
  visaNeeded: string;
  howToGet: string;
  amount: string;
  yellowFever: string;
  notes?: string;
  verify?: boolean;
}

interface AdminMatrix {
  destinations: AdminDestination[];
  groups: AdminGroup[];
  alsoCarry: string[];
  disclaimer: string;
  yellowFeverAdvice: string;
  lastReviewedAt: string;
  exceptions: AdminException[];
}

const EMPTY_FORM: RuleFormData = {
  passport: '',
  visaNeeded: 'Yes',
  howToGet: '',
  amount: '',
  feeUsd: '',
  yellowFever: 'Recommended',
  officialUrl: '',
  notes: '',
  verify: false,
  alsoCarry: '',
};

function cellToForm(cell: AdminRuleCell): RuleFormData {
  const r = cell.effective;
  return {
    passport: r.passport || '',
    visaNeeded: r.visaNeeded,
    howToGet: r.howToGet || '',
    amount: r.amount || '',
    feeUsd: r.feeUsd === null || r.feeUsd === undefined ? '' : String(r.feeUsd),
    yellowFever: r.yellowFever,
    officialUrl: r.officialUrl || '',
    notes: r.notes || '',
    verify: !!r.verify,
    alsoCarry: Array.isArray(r.alsoCarry) ? r.alsoCarry.join('\n') : '',
  };
}

const inputClass =
  'w-full rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-sm text-[var(--studio-text)] outline-none focus:border-[var(--studio-accent)]';
const labelClass = 'block text-xs font-semibold uppercase tracking-wide text-[var(--studio-text-muted)] mb-1.5';

export default function TravelRequirementsPage() {
  const [matrix, setMatrix] = useState<AdminMatrix | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [destinationCode, setDestinationCode] = useState('RW');
  const [groupCode, setGroupCode] = useState<GroupCode>('EAC');
  const [form, setForm] = useState<RuleFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  const load = useCallback(async (keepMessage = false) => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.getAdminTravelRequirements();
      const data = (res?.data ?? res) as AdminMatrix;
      setMatrix(data);
      if (data.destinations.length && !data.destinations.some((d) => d.code === destinationCode)) {
        setDestinationCode(data.destinations[0].code);
      }
      if (!keepMessage) setSavedMessage('');
    } catch (err: any) {
      setLoadError(err?.message || 'Could not load travel requirements');
    } finally {
      setLoading(false);
    }
  }, [destinationCode]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const destination = useMemo(
    () => matrix?.destinations.find((d) => d.code === destinationCode) || null,
    [matrix, destinationCode],
  );
  const cell = useMemo(
    () => destination?.groups.find((g) => g.group === groupCode) || null,
    [destination, groupCode],
  );
  const groupInfo = useMemo(
    () => matrix?.groups.find((g) => g.code === groupCode) || null,
    [matrix, groupCode],
  );

  useEffect(() => {
    if (!cell) return;
    setForm(cellToForm(cell));
    setError('');
  }, [cell]);

  const setField = <K extends keyof RuleFormData>(key: K, value: RuleFormData[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (error) setError('');
    if (savedMessage) setSavedMessage('');
  };

  const save = async () => {
    if (!destination || !groupCode) return;
    if (!form.passport.trim() || !form.howToGet.trim() || !form.amount.trim()) {
      setError('Passport, how to get it and amount are required.');
      return;
    }
    if (form.officialUrl.trim() && !/^https?:\/\//i.test(form.officialUrl.trim())) {
      setError('Official website must start with http:// or https://');
      return;
    }
    setSaving(true);
    setError('');
    setSavedMessage('');
    try {
      await api.saveTravelRequirement({
        destinationCode: destination.code,
        group: groupCode,
        passport: form.passport.trim(),
        visaNeeded: form.visaNeeded,
        howToGet: form.howToGet.trim(),
        amount: form.amount.trim(),
        feeUsd: form.feeUsd.trim() === '' ? null : Number(form.feeUsd),
        yellowFever: form.yellowFever,
        officialUrl: form.officialUrl.trim(),
        notes: form.notes.trim(),
        verify: form.verify,
        alsoCarry: form.alsoCarry.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      await load(true);
      setSavedMessage(`Saved ${destination.name} · ${groupCode} requirements.`);
    } catch (err: any) {
      setError(err?.message || 'Could not save the travel requirement');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!destination || !groupCode) return;
    if (!window.confirm(`Reset ${destination.name} · ${groupCode} to the built-in default?`)) return;
    setResetting(true);
    setError('');
    setSavedMessage('');
    try {
      await api.resetTravelRequirement(destination.code, groupCode);
      await load(true);
      setSavedMessage(`Reset ${destination.name} · ${groupCode} to the default.`);
    } catch (err: any) {
      setError(err?.message || 'Could not reset the travel requirement');
    } finally {
      setResetting(false);
    }
  };

  const isOverridden = !!cell?.isOverridden;
  const cellChanged = cell ? JSON.stringify(cellToForm(cell)) !== JSON.stringify(form) : false;

  return (
    <div className="space-y-5 font-[var(--font-body)]">
      <PageHeader
        title="Travel requirements"
        subtitle="Default entry rules by destination and nationality group. Changes saved here appear in the all-nationalities travel requirements shown to travellers."
        actions={
          <button
            onClick={() => load()}
            className="p-2 rounded-md border border-[var(--studio-border)] hover:bg-[var(--studio-muted-fill)] text-[var(--studio-text-muted)] transition-colors"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        }
      />

      {matrix && (
        <div className="rounded-md border border-blue-200 bg-blue-50 px-3.5 py-3 text-xs text-blue-900 flex items-start gap-2.5">
          <ShieldCheck size={15} className="shrink-0 mt-0.5 text-blue-700" />
          <div className="leading-relaxed">
            <p className="font-semibold">{matrix.disclaimer}</p>
            <p className="mt-1 text-blue-800/80">
              Defaults reviewed {matrix.lastReviewedAt} · Review at least every 3 months and whenever a country announces a change. Items marked [VERIFY] had conflicting or incomplete sources.
            </p>
          </div>
        </div>
      )}

      {loading && !matrix ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={22} className="animate-spin text-[var(--studio-accent)]" />
        </div>
      ) : loadError ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="mb-3">{loadError}</p>
          <Button variant="secondary" size="sm" onClick={() => load()}>Try again</Button>
        </div>
      ) : !matrix ? (
        <EmptyState icon={Globe2} title="No travel requirements found" svgAlt="No travel requirements" />
      ) : (
        <>
          {/* Destination selector */}
          <div>
            <div className={labelClass}>Destination country</div>
            <div className="flex flex-wrap gap-2">
              {matrix.destinations.map((d) => {
                const active = d.code === destinationCode;
                const editedCount = d.groups.filter((g) => g.isOverridden).length;
                return (
                  <button
                    key={d.code}
                    type="button"
                    onClick={() => setDestinationCode(d.code)}
                    className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors"
                    style={active
                      ? { background: 'var(--studio-accent)', color: 'white', borderColor: 'var(--studio-accent)' }
                      : { background: 'var(--studio-surface)', color: 'var(--studio-text)', borderColor: 'var(--studio-border)' }}
                  >
                    <span className="text-base leading-none">{d.flag}</span>
                    {d.name}
                    {editedCount > 0 && (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                        style={active ? { background: 'rgba(255,255,255,0.22)', color: 'white' } : { background: 'rgba(245,158,11,0.16)', color: '#B45309' }}
                      >
                        {editedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Group selector */}
          <div>
            <div className={labelClass}>Nationality group</div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {matrix.groups.map((g) => {
                const active = g.code === groupCode;
                const dCell = destination?.groups.find((x) => x.group === g.code);
                return (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => setGroupCode(g.code)}
                    className="text-left rounded-md border px-3 py-2.5 transition-colors"
                    style={active
                      ? { background: 'var(--studio-accent)', color: 'white', borderColor: 'var(--studio-accent)' }
                      : { background: 'var(--studio-surface)', color: 'var(--studio-text)', borderColor: 'var(--studio-border)' }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold">{g.label}</span>
                      {dCell?.isOverridden && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                          style={active ? { background: 'rgba(255,255,255,0.22)', color: 'white' } : { background: 'rgba(245,158,11,0.16)', color: '#B45309' }}
                        >
                          Edited
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug" style={{ opacity: active ? 0.85 : 0.65 }}>
                      {dCell?.effective.visaNeeded === 'No'
                        ? 'No visa'
                        : dCell?.effective.visaNeeded === 'Free'
                          ? 'Free visa'
                          : 'Visa required'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {destination && cell && (
            <motion.div
              key={`${destination.code}-${groupCode}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--studio-text)]">
                    <span className="text-lg leading-none">{destination.flag}</span>
                    {destination.name}
                    <span className="text-[var(--studio-text-muted)]">·</span>
                    <span>{groupInfo?.label || groupCode}</span>
                    {isOverridden ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <Check size={10} /> Custom override
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">Default</span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--studio-text-muted)] mt-1 max-w-2xl leading-relaxed">
                    {groupInfo?.description}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isOverridden && (
                    <Button variant="secondary" size="sm" onClick={reset} disabled={resetting || saving}>
                      {resetting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                      Reset to default
                    </Button>
                  )}
                  <Button variant="primary" size="sm" onClick={save} disabled={saving || resetting || !cellChanged}>
                    {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    Save changes
                  </Button>
                </div>
              </div>

              {cell.isOverridden && !cellChanged && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
                  <Info size={14} className="shrink-0 mt-0.5" />
                  This cell currently uses a custom override saved from the dashboard. Reset to return to the built-in default.
                </div>
              )}

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {error}
                </div>
              )}
              {savedMessage && (
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800 flex items-start gap-2">
                  <Check size={14} className="shrink-0 mt-0.5" /> {savedMessage}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>1 · Passport</label>
                    <textarea
                      rows={2}
                      className={inputClass}
                      value={form.passport}
                      onChange={(e) => setField('passport', e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>2 · Visa needed?</label>
                      <select
                        className={inputClass}
                        value={form.visaNeeded}
                        onChange={(e) => setField('visaNeeded', e.target.value as RuleFormData['visaNeeded'])}
                      >
                        <option value="No">No</option>
                        <option value="Free">Free</option>
                        <option value="Yes">Yes</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>5 · Yellow fever</label>
                      <select
                        className={inputClass}
                        value={form.yellowFever}
                        onChange={(e) => setField('yellowFever', e.target.value as RuleFormData['yellowFever'])}
                      >
                        <option value="Recommended">Recommended</option>
                        <option value="Required">Required</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>3 · How to get it</label>
                    <input
                      className={inputClass}
                      value={form.howToGet}
                      onChange={(e) => setField('howToGet', e.target.value)}
                      placeholder="Apply ONLINE before travel / Pay ON ARRIVAL / No application needed"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>4 · Amount (USD unless stated)</label>
                    <input
                      className={inputClass}
                      value={form.amount}
                      onChange={(e) => setField('amount', e.target.value)}
                      placeholder="e.g. Single entry $50 · Multiple entry $70"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className={labelClass}>Official website</label>
                      <input
                        className={inputClass}
                        value={form.officialUrl}
                        onChange={(e) => setField('officialUrl', e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Fee (USD)</label>
                      <input
                        type="number"
                        min={0}
                        className={inputClass}
                        value={form.feeUsd}
                        onChange={(e) => setField('feeUsd', e.target.value)}
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Country notes / exceptions</label>
                    <textarea
                      rows={5}
                      className={inputClass}
                      value={form.notes}
                      onChange={(e) => setField('notes', e.target.value)}
                      placeholder="Notes shown under the five items"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Also carry (one per line)</label>
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={form.alsoCarry}
                      onChange={(e) => setField('alsoCarry', e.target.value)}
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-[var(--studio-text-sub)] cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={form.verify}
                      onChange={(e) => setField('verify', e.target.checked)}
                    />
                    <span>
                      Mark as <strong>[VERIFY]</strong> — shows a warning that sources conflicted or rules may change.
                    </span>
                  </label>
                </div>
              </div>
            </motion.div>
          )}

          {/* Built-in nationality-specific exceptions */}
          {matrix.exceptions.length > 0 && (
            <div className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[var(--studio-text)]">Nationality-specific exceptions</h2>
              <p className="text-xs text-[var(--studio-text-muted)] mt-1 mb-3 leading-relaxed">
                These built-in rules override the group rule for specific nationalities (for example Kenya&apos;s eTA requirement for Libya and Somalia). They always take precedence over the group rules above.
              </p>
              <div className="space-y-2">
                {matrix.exceptions.map((ex, i) => (
                  <div key={`${ex.destinationCode}-${i}`} className="rounded-md border border-[var(--studio-border)] px-3 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--studio-text)]">
                      <span>{ex.destinationName}</span>
                      <span className="text-[var(--studio-text-muted)]">·</span>
                      <span>{ex.nationalityNames}</span>
                      {ex.verify && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">VERIFY</span>
                      )}
                    </div>
                    <div className="mt-1 text-[var(--studio-text-sub)] leading-relaxed">
                      Visa: <strong>{ex.visaNeeded}</strong> · How: {ex.howToGet} · Amount: {ex.amount} · Yellow fever: <strong>{ex.yellowFever}</strong>
                    </div>
                    {ex.notes && <div className="mt-1 text-[var(--studio-text-muted)] leading-relaxed">{ex.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
