import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, ArrowRight, Check, ChevronDown, Download, ExternalLink,
  FileText, Loader2, Search, ShieldCheck, Syringe, Wallet, X,
} from 'lucide-react';
import { api } from '../../api';

export interface NationalityOption {
  code: string;
  name: string;
  flag: string;
  continent?: string;
  groups: string[];
}

export interface TravelGroupInfo {
  code: string;
  label: string;
  description: string;
}

export interface TravelOptionSet {
  nationalities: NationalityOption[];
  destinations: Array<{ code: string; name: string; flag: string }>;
  groups: TravelGroupInfo[];
  alsoCarry: string[];
  disclaimer: string;
  yellowFeverAdvice: string;
  lastReviewedAt: string;
}

interface RequirementRule {
  passport: string;
  visaNeeded: 'No' | 'Yes' | 'Free';
  payOnArrival?: boolean;
  howToGet: string;
  amount: string;
  feeUsd?: number | null;
  yellowFever: 'Required' | 'Recommended';
  officialUrl: string;
  notes?: string;
  verify: boolean;
  alsoCarry?: string[];
}

interface DestinationGroupRule {
  group: string;
  label: string;
  description: string;
  requirement: RequirementRule;
  isOverridden?: boolean;
}

interface DestinationExceptionRule {
  nationalityCodes: string[];
  nationalityNames: string;
  requirement: RequirementRule;
}

interface DestinationRequirements {
  destination: { code: string; name: string; flag: string; officialUrl: string };
  groups: DestinationGroupRule[];
  exceptions: DestinationExceptionRule[];
  alsoCarry: string[];
  disclaimer: string;
  yellowFeverAdvice: string;
  lastReviewedAt: string;
  reviewNote: string;
}

let optionsCache: TravelOptionSet | null = null;
let optionsPromise: Promise<TravelOptionSet> | null = null;

export async function loadTravelOptions(force = false): Promise<TravelOptionSet> {
  if (!force && optionsCache) return optionsCache;
  if (!force && optionsPromise) return optionsPromise;
  optionsPromise = api.getTravelRequirementOptions()
    .then((res: any) => {
      const data = res?.data ?? res;
      optionsCache = data as TravelOptionSet;
      return optionsCache;
    })
    .finally(() => { optionsPromise = null; });
  return optionsPromise!;
}

/* -------------------------------------------------------------------------- */
/* Searchable nationality picker with flags (kept for when the step returns)  */
/* -------------------------------------------------------------------------- */

export function NationalityPicker({
  value,
  onChange,
  error,
  label = 'Nationality',
  placeholder = 'Select your nationality',
}: {
  value: { code: string; name: string; flag: string } | null;
  onChange: (value: { code: string; name: string; flag: string }) => void;
  error?: string;
  label?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<TravelOptionSet | null>(optionsCache);
  const [loading, setLoading] = useState(!optionsCache);
  const [loadError, setLoadError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const fetchOptions = useCallback((force = false) => {
    setLoading(true);
    setLoadError('');
    loadTravelOptions(force)
      .then((data) => setOptions(data))
      .catch((err: any) => setLoadError(err?.message || 'Could not load nationalities'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!options) fetchOptions();
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, [open, options, fetchOptions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const filtered = useMemo(() => {
    const list = options?.nationalities || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (n) => n.name.toLowerCase().includes(q) || n.code.toLowerCase().includes(q),
    );
  }, [options, query]);

  const pick = (n: NationalityOption) => {
    onChange({ code: n.code, name: n.name, flag: n.flag });
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="min-w-0">
      <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-sub)] block mb-2">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group w-full h-[54px] rounded-lg border-[1.5px] bg-white pl-3 pr-3.5 text-left text-base outline-none cursor-pointer transition-all duration-200 flex items-center justify-between gap-2.5 ${
          value ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
        } border-[var(--blue)] hover:border-[var(--blue-dark)] focus-visible:border-[var(--blue-dark)] focus-visible:ring-4 focus-visible:ring-[var(--blue-bg)] hover:shadow-[0_3px_12px_-5px_rgba(8,84,174,0.45)]`}
      >
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="w-9 h-9 rounded-lg bg-[var(--blue-bg)] text-[var(--blue-dark)] flex items-center justify-center shrink-0 text-xl leading-none overflow-hidden">
            {value ? value.flag : '🌍'}
          </span>
          <span className={`truncate ${value ? 'font-semibold' : ''}`}>
            {value ? value.name : placeholder}
          </span>
        </span>
        <ChevronDown size={16} className="shrink-0 text-[var(--text-muted)]" />
      </button>
      {error && (
        <p className="flex items-center gap-1.5 text-sm text-red-500 mt-1.5">
          <AlertTriangle size={12} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[150] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[85vh] sm:max-h-[70vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 sm:px-6 pt-5 pb-3 shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text)]">What&apos;s your nationality?</h2>
                    <p className="text-[13px] text-[var(--text-sub)] mt-0.5">
                      Search by country name. This helps us show the documents you need.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors cursor-pointer border-none shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="relative mt-4">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search nationality or country code..."
                    className="w-full h-12 rounded-lg border border-[#E5E7EB] bg-white pl-10 pr-4 text-base outline-none transition-all focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue-bg)]"
                  />
                </div>
              </div>
              <div className="min-h-0 overflow-y-auto px-3 sm:px-4 pb-4">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--text-sub)]">
                    <Loader2 size={18} className="animate-spin text-[var(--blue)]" /> Loading nationalities...
                  </div>
                ) : loadError ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-red-600 mb-3">{loadError}</p>
                    <button
                      type="button"
                      onClick={() => fetchOptions(true)}
                      className="h-9 px-4 rounded-lg bg-[var(--blue)] text-white text-sm font-semibold border-none cursor-pointer"
                    >
                      Try again
                    </button>
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[var(--text-sub)]">
                    No nationality matches &ldquo;{query}&rdquo;.
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {filtered.map((n) => {
                      const selected = value?.code === n.code;
                      return (
                        <button
                          key={n.code}
                          type="button"
                          onClick={() => pick(n)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer border-none ${
                            selected ? 'bg-[var(--blue-bg)]' : 'bg-transparent hover:bg-[#F9FAFB]'
                          }`}
                        >
                          <span className="text-2xl leading-none w-8 text-center shrink-0" aria-hidden="true">
                            {n.flag}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[15px] font-medium text-[var(--text)] truncate">{n.name}</span>
                            <span className="block text-xs text-[var(--text-muted)]">{n.code}</span>
                          </span>
                          {selected && <Check size={16} className="text-[var(--blue)] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Travel requirements modal — all nationality groups for a destination       */
/* -------------------------------------------------------------------------- */

const visaPillStyle = (visa: string) => {
  if (visa === 'No') return 'bg-green-50 text-green-700';
  if (visa === 'Free') return 'bg-emerald-50 text-emerald-700';
  return 'bg-amber-50 text-amber-800';
};

function visaLabel(visaNeeded: string, payOnArrival?: boolean): string {
  if (visaNeeded === 'No') return 'No';
  if (visaNeeded === 'Free') return 'Free';
  return payOnArrival ? 'Yes — pay on arrival' : 'Yes — apply before travel';
}

interface RequirementValueGroup {
  value: string;
  labels: string[];
}

function groupByRequirement(
  groups: DestinationGroupRule[],
  pick: (rule: RequirementRule) => string,
): RequirementValueGroup[] {
  const map = new Map<string, string[]>();
  for (const g of groups) {
    const value = (pick(g.requirement) || '').trim();
    if (!value) continue;
    const existing = map.get(value) || [];
    existing.push(g.label);
    map.set(value, existing);
  }
  return Array.from(map.entries()).map(([value, labels]) => ({ value, labels }));
}

function AppliesTo({ labels }: { labels: string[] }) {
  return (
    <p className="text-[11px] font-medium text-[var(--text-sub)] mt-1 leading-relaxed">
      <span className="text-[var(--text-muted)]">Applies to:</span> {labels.join(' · ')}
    </p>
  );
}

function RequirementBlock({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-[var(--surface)] p-4">
      <div className="flex items-center gap-2.5">
        <span className="w-6 h-6 rounded-full bg-[var(--blue)] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
          {number}
        </span>
        <h3 className="text-[13px] font-bold uppercase tracking-wider text-[var(--text)]">{title}</h3>
      </div>
      <div className="mt-3 space-y-2.5">{children}</div>
    </div>
  );
}

function RequirementItems({ rule }: { rule: RequirementRule }) {
  return (
    <div className="mt-3 space-y-3">
      {/* 1. Passport */}
      <div className="flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[var(--blue)] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Passport</div>
          <div className="text-[13px] font-medium text-[var(--text)] mt-0.5 leading-relaxed">{rule.passport}</div>
        </div>
      </div>

      {/* 2. Visa needed */}
      <div className="flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[var(--blue)] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Visa needed?</div>
          <div className="mt-1">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${visaPillStyle(rule.visaNeeded)}`}>
              {rule.visaNeeded === 'No' && <Check size={12} />}
              {visaLabel(rule.visaNeeded, rule.payOnArrival)}
            </span>
          </div>
          {rule.visaNeeded === 'Yes' && rule.payOnArrival && (
            <p className="text-[11px] text-[var(--text-sub)] mt-1.5 leading-relaxed">
              You can pay for the visa when you arrive — check the amount and conditions below.
            </p>
          )}
        </div>
      </div>

      {/* 3. How to get it */}
      <div className="flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[var(--blue)] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">How to get it</div>
          <div className="text-[13px] font-medium text-[var(--text)] mt-0.5 leading-relaxed">{rule.howToGet}</div>
        </div>
      </div>

      {/* 4. Amount */}
      <div className="flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[var(--blue)] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">4</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Wallet size={10} /> Amount (USD unless stated)
          </div>
          <div className="text-[13px] font-medium text-[var(--text)] mt-0.5 leading-relaxed">{rule.amount}</div>
        </div>
      </div>

      {/* 5. Yellow fever */}
      <div className="flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[var(--blue)] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">5</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Syringe size={10} /> Yellow fever certificate
          </div>
          <div className="mt-1">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
              rule.yellowFever === 'Required'
                ? 'bg-red-50 text-red-700'
                : 'bg-blue-50 text-blue-700'
            }`}>
              {rule.yellowFever === 'Required' ? 'Required' : 'Recommended'}
            </span>
          </div>
        </div>
      </div>

      {rule.notes && (
        <p className="text-[11px] text-[var(--text-sub)] leading-relaxed pt-1">{rule.notes}</p>
      )}
    </div>
  );
}

export function TravelRequirementsModal({
  open,
  onClose,
  destinationCode,
}: {
  open: boolean;
  onClose: () => void;
  destinationCode?: string | null;
}) {
  const [data, setData] = useState<DestinationRequirements | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const load = useCallback(() => {
    if (!destinationCode) return;
    setLoading(true);
    setError('');
    api.getDestinationTravelRequirements(destinationCode)
      .then((res: any) => setData((res?.data ?? res) as DestinationRequirements))
      .catch((err: any) => setError(err?.message || 'Could not load the travel requirements'))
      .finally(() => setLoading(false));
  }, [destinationCode]);

  useEffect(() => {
    if (!open) return;
    setData(null);
    setDownloadError('');
    load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const download = async () => {
    if (!destinationCode) return;
    setDownloading(true);
    setDownloadError('');
    try {
      await api.downloadTravelRequirements({ destination: destinationCode });
    } catch (err: any) {
      setDownloadError(err?.message || 'Could not download the PDF');
    } finally {
      setDownloading(false);
    }
  };

  const anyVerify = !!data?.groups.some((g) => g.requirement.verify);
  const groups = data?.groups ?? [];
  const passportRows = groupByRequirement(groups, (r) => r.passport);
  const howRows = groupByRequirement(groups, (r) => r.howToGet);
  const amountRows = groupByRequirement(groups, (r) => r.amount);
  const noteRows = groupByRequirement(groups, (r) => r.notes || '');
  const labelsMatching = (pred: (r: RequirementRule) => boolean) =>
    groups.filter((g) => pred(g.requirement)).map((g) => g.label);
  const visaBuckets = data
    ? [
        {
          key: 'no',
          title: 'No visa required',
          labels: labelsMatching((r) => r.visaNeeded === 'No'),
          tone: 'bg-green-50 text-green-700',
        },
        {
          key: 'free',
          title: 'Free visa / free entry',
          labels: labelsMatching((r) => r.visaNeeded === 'Free'),
          tone: 'bg-emerald-50 text-emerald-700',
        },
        {
          key: 'arrival',
          title: 'Visa required — pay on arrival',
          labels: labelsMatching((r) => r.visaNeeded === 'Yes' && !!r.payOnArrival),
          tone: 'bg-amber-50 text-amber-800',
        },
        {
          key: 'before',
          title: 'Visa required — apply before travel',
          labels: labelsMatching((r) => r.visaNeeded === 'Yes' && !r.payOnArrival),
          tone: 'bg-amber-50 text-amber-800',
        },
      ].filter((b) => b.labels.length > 0)
    : [];
  const yfBuckets = [
    {
      title: 'Required',
      labels: labelsMatching((r) => r.yellowFever === 'Required'),
      tone: 'bg-red-50 text-red-700',
    },
    {
      title: 'Recommended',
      labels: labelsMatching((r) => r.yellowFever === 'Recommended'),
      tone: 'bg-blue-50 text-blue-700',
    },
  ].filter((b) => b.labels.length > 0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[200] bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4 sm:pt-14"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl h-[85vh] max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 pt-5 pb-3 shrink-0 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--blue)]">
                  <FileText size={14} className="shrink-0" /> Travel requirements
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text)] mt-1 leading-snug break-words">
                  {data
                    ? `${data.destination.flag} ${data.destination.name}`
                    : 'Travel requirements'}
                </h2>
                {data && (
                  <p className="text-xs text-[var(--text-sub)] mt-1 leading-relaxed">
                    Applies to all travellers · Rules reviewed {data.lastReviewedAt}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors cursor-pointer border-none shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto px-5 sm:px-6 py-4">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-14 text-sm text-[var(--text-sub)] gap-2">
                  <Loader2 size={24} className="animate-spin text-[var(--blue)]" />
                  Loading travel requirements...
                </div>
              ) : error ? (
                <div className="py-12 text-center">
                  <AlertTriangle size={32} className="mx-auto text-amber-500 mb-3" />
                  <p className="text-sm text-[var(--text-sub)] mb-4">{error}</p>
                  <button
                    type="button"
                    onClick={load}
                    className="h-10 px-5 rounded-lg bg-[var(--blue)] text-white text-sm font-semibold border-none cursor-pointer hover:bg-[var(--blue-dark)]"
                  >
                    Try again
                  </button>
                </div>
              ) : data ? (
                <div className="space-y-4">
                  {anyVerify && (
                    <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Rules marked <strong>[VERIFY]</strong> had conflicting or incomplete sources. Confirm on the official website before you travel.
                      </span>
                    </div>
                  )}

                  <RequirementBlock number={1} title="Passport">
                    {passportRows.map((row) => (
                      <div key={row.value}>
                        <p className="text-[13px] font-medium text-[var(--text)] leading-relaxed">{row.value}</p>
                        {passportRows.length > 1 && <AppliesTo labels={row.labels} />}
                      </div>
                    ))}
                  </RequirementBlock>

                  <RequirementBlock number={2} title="Visa needed?">
                    {visaBuckets.map((bucket) => (
                      <div key={bucket.key}>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${bucket.tone}`}>
                          {bucket.key === 'no' && <Check size={12} />}
                          {bucket.title}
                        </span>
                        <AppliesTo labels={bucket.labels} />
                        {bucket.key === 'arrival' && (
                          <p className="text-[11px] text-[var(--text-sub)] mt-1 leading-relaxed">
                            You can pay for the visa when you arrive — check the amount below.
                          </p>
                        )}
                      </div>
                    ))}
                  </RequirementBlock>

                  <RequirementBlock number={3} title="How to get it">
                    {howRows.map((row) => (
                      <div key={row.value}>
                        <p className="text-[13px] font-medium text-[var(--text)] leading-relaxed">{row.value}</p>
                        {howRows.length > 1 && <AppliesTo labels={row.labels} />}
                      </div>
                    ))}
                  </RequirementBlock>

                  <RequirementBlock number={4} title="Amount (USD unless stated)">
                    {amountRows.map((row) => (
                      <div key={row.value}>
                        <p className="text-[13px] font-medium text-[var(--text)] leading-relaxed">{row.value}</p>
                        {amountRows.length > 1 && <AppliesTo labels={row.labels} />}
                      </div>
                    ))}
                  </RequirementBlock>

                  <RequirementBlock number={5} title="Yellow fever certificate">
                    {yfBuckets.map((bucket) => (
                      <div key={bucket.title}>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${bucket.tone}`}>
                          {bucket.title}
                        </span>
                        <AppliesTo labels={bucket.labels} />
                      </div>
                    ))}
                  </RequirementBlock>

                  {noteRows.length > 0 && (
                    <div className="rounded-xl bg-[var(--surface)] p-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Notes</div>
                      <div className="space-y-2.5">
                        {noteRows.map((row) => (
                          <div key={row.value}>
                            <p className="text-[12px] text-[var(--text-sub)] leading-relaxed">{row.value}</p>
                            {noteRows.length > 1 && <AppliesTo labels={row.labels} />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.exceptions.length > 0 && (
                    <div className="rounded-xl bg-[var(--surface)] p-4">
                      <div className="flex items-start gap-2">
                        <ShieldCheck size={16} className="shrink-0 mt-0.5 text-[var(--blue)]" />
                        <div>
                          <h3 className="text-[15px] font-bold text-[var(--text)]">Nationality-specific exceptions</h3>
                          <p className="text-xs text-[var(--text-sub)] mt-0.5 leading-relaxed">
                            These apply to specific nationalities instead of the group rules above.
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 space-y-3">
                        {data.exceptions.map((ex, i) => (
                          <div key={`${ex.nationalityCodes.join('-')}-${i}`} className="rounded-lg bg-white p-3">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-[13px] font-bold text-[var(--text)]">{ex.nationalityNames}</h4>
                              {ex.requirement.verify && (
                                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">VERIFY</span>
                              )}
                            </div>
                            <RequirementItems rule={ex.requirement} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-[var(--surface)] p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Also carry</div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                      {data.alsoCarry.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[13px] text-[var(--text)]">
                          <Check size={14} className="text-[var(--blue)] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {data.yellowFeverAdvice && (
                    <p className="text-xs text-[var(--text-sub)] leading-relaxed flex items-start gap-2">
                      <ShieldCheck size={14} className="shrink-0 mt-0.5 text-[var(--blue)]" />
                      <span>{data.yellowFeverAdvice}</span>
                    </p>
                  )}

                  {data.destination.officialUrl && (
                    <a
                      href={data.destination.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl bg-[var(--blue-bg)] px-4 py-3 text-sm font-semibold text-[var(--blue-dark)] no-underline hover:bg-blue-100 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ExternalLink size={15} className="shrink-0" />
                        <span className="truncate">Official website: {data.destination.officialUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                      </span>
                      <ArrowRight size={15} className="shrink-0" />
                    </a>
                  )}

                  <div className="rounded-xl bg-orange-50 px-4 py-3">
                    <p className="text-[13px] font-semibold text-orange-900 leading-relaxed">{data.disclaimer}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="px-5 sm:px-6 py-4 bg-white shrink-0">
              {downloadError && (
                <p className="text-xs text-red-600 mb-2 flex items-center gap-1.5">
                  <AlertTriangle size={12} /> {downloadError}
                </p>
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={download}
                  disabled={!data || downloading}
                  className="flex-1 h-11 rounded-lg bg-[var(--blue)] text-white text-sm font-semibold flex items-center justify-center gap-2 border-none cursor-pointer hover:bg-[var(--blue-dark)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                  {downloading ? 'Preparing PDF...' : 'Download requirements (PDF)'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 px-5 rounded-lg border-2 border-[var(--border)] text-[var(--text)] text-sm font-semibold bg-white cursor-pointer hover:bg-[#F9FAFB] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
