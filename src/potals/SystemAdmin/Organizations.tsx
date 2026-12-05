import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bus, Plus, Search, X, Check,
  AlertCircle, MoreHorizontal, Eye, Power, Phone, Mail,
  MapPin, ChevronDown, Users, Clock, Loader2,
  Hash, Star, BadgeAlert, Pencil, Crown,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Input, PageHeader, Modal, StatCard } from '../../components/ui';
import { AGENCY_AMENITIES } from '../../config/agencyAmenities';

// ── Types ──────────────────────────────────────────────────────────────────────
interface Agency {
  id: string;
  name: string;
  contactPerson?: string;
  contactPhone: string;
  contactEmail?: string;
  address?: string;
  provinces?: string[];
  accountNumber?: string;
  accountType?: 'mom' | 'airtel' | 'mpesa';
  accountName?: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  isActive: boolean;
  featured?: boolean;
  rating: number;
  reviewCount?: number;
  priceNote?: string;
  amenities?: string[];
  highlighted?: boolean;
  complianceScore: number;
  vehiclesCount: number;
  driversCount: number;
  completedTrips: number;
  districtCoverage?: string[];
  createdAt?: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface AgencyFormState {
  name: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  licenseNumber: string;
  licenseExpiry: string;
}

/** Raw agency record as returned by the API (snake/camel variants accepted). */
type RawAgency = Partial<Agency> & { _id?: string; phone?: string; email?: string; status?: string };

/** Normalises an API agency record into the shape used by this page. */
function mapAgency(a: RawAgency): Agency {
  return {
    id: a._id ?? a.id ?? '',
    name: a.name ?? '',
    contactPerson: a.contactPerson,
    contactPhone: a.phone ?? a.contactPhone ?? '',
    contactEmail: a.email ?? a.contactEmail,
    address: a.address,
    provinces: a.provinces ?? a.districtCoverage,
    accountNumber: a.accountNumber,
    accountType: a.accountType,
    accountName: a.accountName,
    licenseNumber: a.licenseNumber,
    licenseExpiry: a.licenseExpiry,
    isActive: a.isActive ?? a.status === 'active',
    featured: a.featured ?? false,
    rating: Number(a.rating) || 0,
    reviewCount: Number(a.reviewCount) || 0,
    priceNote: a.priceNote ?? '',
    amenities: a.amenities ?? [],
    highlighted: a.highlighted ?? false,
    complianceScore: a.complianceScore ?? 100,
    vehiclesCount: a.vehiclesCount ?? 0,
    driversCount: a.driversCount ?? 0,
    completedTrips: a.completedTrips ?? 0,
    districtCoverage: a.districtCoverage ?? a.provinces,
    createdAt: a.createdAt,
  };
}

// ── Shared Components ──────────────────────────────────────────────────────────
function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md ${active ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]' : 'bg-[var(--fill-subtle)] text-[var(--studio-text-sub)]'}`}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: active ? 'var(--tone-info-dot)' : 'var(--tone-neutral-dot)' }} />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function RowMenu({ isActive, onView, onToggle, extras = [] }: {
  isActive: boolean; onView: () => void; onToggle: () => void;
  extras?: Array<{ icon: React.ReactNode; label: string; color?: string; action: () => void }>;
}) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleOpen = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setOpenUpward(window.innerHeight - rect.bottom < 160);
    }
    setOpen(v => !v);
  };

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button ref={triggerRef} onClick={handleOpen}
        className="p-1.5 rounded-md hover:bg-[var(--fill-hover)] text-[var(--studio-text-muted)] transition-colors">
        <MoreHorizontal size={15} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.11 }}
            className="absolute right-0 z-[200] bg-white border border-[var(--studio-border)] rounded-md py-1 w-48"
            style={{ [openUpward ? 'bottom' : 'top']: '2.25rem' }}
          >
            <button onClick={() => { onView(); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[var(--studio-text-sub)] hover:bg-[var(--fill-hover)] transition-colors">
              <Eye size={13} /> View details
            </button>
            {extras.map((ex, i) => (
              <button key={i} onClick={() => { ex.action(); setOpen(false); }}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-[var(--fill-hover)] transition-colors"
                style={{ color: ex.color ?? 'var(--studio-text)' }}>
                {ex.icon} {ex.label}
              </button>
            ))}
            <div className="border-t border-[var(--studio-border)] my-1" />
            <button onClick={() => { onToggle(); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-[var(--fill-hover)] transition-colors"
              style={{ color: isActive ? 'var(--solid-warning)' : 'var(--studio-accent)' }}>
              <Power size={13} /> {isActive ? 'Deactivate' : 'Activate'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}



// ── Add Agency Modal ───────────────────────────────────────────────────────────
function AddAgencyModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: () => void }) {
  const { authFetch } = useAuth();
  const [form, setForm] = useState<AgencyFormState>({
    name: '', contactPerson: '', contactPhone: '',
    contactEmail: '', licenseNumber: '', licenseExpiry: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!form.name || !form.contactPhone) { setError('Agency name and contact phone are required.'); return; }
    setSaving(true); setError('');
    const res = await authFetch('/agencies', { method: 'POST', body: JSON.stringify(form) });
    setSaving(false);
    if (!res) { setError('Failed to save.'); return; }
    setSuccess(true);
    setTimeout(() => { onSave(); onClose(); }, 1500);
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Transport Agency" maxWidth={500}>
      <AnimatePresence mode="wait">
        {success ? (
          <motion.div key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-[var(--studio-accent-soft)] flex items-center justify-center mx-auto mb-4">
              <Check size={28} className="text-[var(--studio-accent)]" />
            </div>
            <p className="font-[var(--font-body)] text-lg font-semibold text-[var(--studio-text)]">Agency Added!</p>
            <p className="font-[var(--font-body)] text-sm text-[var(--studio-text-sub)] mt-1">{form.name} has been registered.</p>
          </motion.div>
        ) : (
          <motion.div key="form" className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 text-sm text-[var(--studio-text-sub)] bg-[var(--fill-subtle)] px-3 py-2.5 rounded-md border border-[var(--studio-border)]">
                <AlertCircle size={14} className="flex-shrink-0" /> {error}
              </div>
            )}
            <Input label="Agency Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Kigali Transport Ltd" />
            <Input label="Contact Person" value={form.contactPerson} onChange={e => setForm(f => ({ ...f, contactPerson: e.target.value }))} placeholder="Full name" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Phone" type="tel" value={form.contactPhone} onChange={e => setForm(f => ({ ...f, contactPhone: e.target.value }))} placeholder="+250 7XX XXX XXX" />
              <Input label="Email" type="email" value={form.contactEmail} onChange={e => setForm(f => ({ ...f, contactEmail: e.target.value }))} placeholder="agency@example.rw" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="License Number" value={form.licenseNumber} onChange={e => setForm(f => ({ ...f, licenseNumber: e.target.value }))} placeholder="e.g. LIC-2024-0001" />
              <Input label="License Expiry" type="date" value={form.licenseExpiry} onChange={e => setForm(f => ({ ...f, licenseExpiry: e.target.value }))} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!success && (
        <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[var(--studio-border)]">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} loading={saving} disabled={saving || !form.name || !form.contactPhone}>Add Agency</Button>
        </div>
      )}
    </Modal>
  );
}



// ── Edit Agency Modal ──────────────────────────────────────────────────────────
function EditAgencyModal({ agency, onClose, onSaved }: {
  agency: Agency;
  onClose: () => void;
  onSaved: (updated: Agency) => void;
}) {
  const { authFetch } = useAuth();
  const [form, setForm] = useState({
    name: agency.name,
    contactPhone: agency.contactPhone ?? '',
    contactEmail: agency.contactEmail ?? '',
    address: agency.address ?? '',
    provincesText: (agency.provinces ?? []).join(', '),
    accountType: (agency.accountType ?? 'mom') as 'mom' | 'airtel' | 'mpesa',
    accountNumber: agency.accountNumber ?? '',
    accountName: agency.accountName ?? '',
    rating: String(Number(agency.rating) || 0),
    reviewCount: String(Number(agency.reviewCount) || 0),
    priceNote: agency.priceNote ?? '',
    highlighted: agency.highlighted ?? false,
    amenities: agency.amenities ?? [] as string[],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleAmenity = (key: string) => {
    setForm(f => ({
      ...f,
      amenities: f.amenities.includes(key)
        ? f.amenities.filter(a => a !== key)
        : [...f.amenities, key],
    }));
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.contactPhone.trim() || !form.contactEmail.trim()) {
      setError('Name, email and phone are required.');
      return;
    }
    const rating = Math.min(5, Math.max(0, Number(form.rating) || 0));
    const reviewCount = Math.max(0, Math.round(Number(form.reviewCount) || 0));
    setSaving(true); setError('');
    const res = await authFetch(`/agencies/${agency.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: form.name.trim(),
        phone: form.contactPhone.trim(),
        email: form.contactEmail.trim(),
        address: form.address.trim(),
        provinces: form.provincesText.split(',').map(p => p.trim()).filter(Boolean),
        accountType: form.accountType,
        accountNumber: form.accountNumber.trim(),
        accountName: form.accountName.trim(),
        rating,
        reviewCount,
        priceNote: form.priceNote.trim(),
        highlighted: form.highlighted,
        amenities: form.amenities,
      }),
    });
    setSaving(false);
    if (!res) { setError('Failed to save changes.'); return; }
    const updated = (res as { data?: { agency?: unknown } })?.data?.agency;
    if (updated) onSaved(mapAgency(updated as RawAgency));
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Edit Agency Details" maxWidth={560}>
      <div className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 text-sm text-[var(--studio-text-sub)] bg-[var(--fill-subtle)] px-3 py-2.5 rounded-md border border-[var(--studio-border)]">
            <AlertCircle size={14} className="flex-shrink-0" /> {error}
          </div>
        )}
        <Input label="Agency Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Kigali Transport Ltd" />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Phone" type="tel" value={form.contactPhone} onChange={e => setForm(f => ({ ...f, contactPhone: e.target.value }))} placeholder="+250 7XX XXX XXX" />
          <Input label="Email" type="email" value={form.contactEmail} onChange={e => setForm(f => ({ ...f, contactEmail: e.target.value }))} placeholder="agency@example.rw" />
        </div>
        <Input label="Address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="e.g. Nyabugogo Bus Terminal, Kigali" />
        <Input label="Provinces / Districts" value={form.provincesText} onChange={e => setForm(f => ({ ...f, provincesText: e.target.value }))} placeholder="Comma separated, e.g. Kigali, Northern" helper="Separate multiple areas with commas." />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="agency-account-type" className="font-[var(--font-body)] text-sm font-medium text-[var(--text)]">Payment Account Type</label>
            <select
              id="agency-account-type"
              value={form.accountType}
              onChange={e => setForm(f => ({ ...f, accountType: e.target.value as 'mom' | 'airtel' | 'mpesa' }))}
              className="h-12 px-4 rounded-md border border-[var(--border)] bg-white font-[var(--font-body)] text-base text-[var(--text)] outline-none focus:border-[var(--blue)] cursor-pointer"
            >
              <option value="mom">MTN MoMo</option>
              <option value="airtel">Airtel Money</option>
              <option value="mpesa">M-Pesa</option>
            </select>
          </div>
          <Input label="Account Number" value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))} placeholder="e.g. 250788000020" />
        </div>
        <Input label="Account Name" value={form.accountName} onChange={e => setForm(f => ({ ...f, accountName: e.target.value }))} placeholder="Registered account name" />

        <div className="pt-1 mt-1 border-t border-[var(--studio-border)]">
          <p className="mt-3 mb-2 font-[var(--font-body)] text-sm font-semibold text-[var(--studio-text)]">Reputation & visibility</p>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Rating (0–5)"
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={form.rating}
              onChange={e => setForm(f => ({ ...f, rating: e.target.value }))}
              placeholder="e.g. 4.6"
            />
            <Input
              label="Review count"
              type="number"
              min={0}
              step={1}
              value={form.reviewCount}
              onChange={e => setForm(f => ({ ...f, reviewCount: e.target.value }))}
              placeholder="e.g. 128"
            />
          </div>

          <div className="mt-3">
            <Input
              label="Price note"
              value={form.priceNote}
              maxLength={120}
              onChange={e => setForm(f => ({ ...f, priceNote: e.target.value }))}
              placeholder="e.g. Direct bus · Free water"
              helper="Custom words shown under the price when customers pick this agency."
            />
          </div>

          <label className="mt-3 flex items-start gap-3 rounded-md border border-[var(--studio-border)] bg-[var(--fill-subtle)] px-3 py-2.5 cursor-pointer">
            <span className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${form.highlighted ? 'bg-[var(--gold)]' : 'bg-[var(--studio-border)]'}`}>
              <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${form.highlighted ? 'translate-x-4' : 'translate-x-0.5'}`} />
            </span>
            <input
              type="checkbox"
              className="sr-only"
              checked={form.highlighted}
              onChange={e => setForm(f => ({ ...f, highlighted: e.target.checked }))}
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-[var(--font-body)] text-sm font-medium text-[var(--studio-text)]">
                <Crown size={13} className="text-[var(--gold-dark)]" /> Golden border
              </span>
              <span className="block font-[var(--font-body)] text-xs text-[var(--studio-text-sub)]">
                Highlight this agency with a golden border on the website. Turn off to hide it.
              </span>
            </span>
          </label>
        </div>

        <div className="pt-1 mt-1 border-t border-[var(--studio-border)]">
          <p className="mt-3 mb-2 font-[var(--font-body)] text-sm font-semibold text-[var(--studio-text)]">Amenities & comfort</p>
          <div className="grid grid-cols-2 gap-2">
            {AGENCY_AMENITIES.map(amenity => {
              const Icon = amenity.icon;
              const checked = form.amenities.includes(amenity.key);
              return (
                <label
                  key={amenity.key}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-2 cursor-pointer text-sm transition-colors ${
                    checked
                      ? 'border-[var(--info)] bg-[var(--studio-accent-soft)] text-[var(--studio-text)]'
                      : 'border-[var(--studio-border)] bg-white text-[var(--studio-text-sub)] hover:bg-[var(--fill-subtle)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => toggleAmenity(amenity.key)}
                  />
                  <span className={`flex h-5 w-5 items-center justify-center rounded border ${checked ? 'border-[var(--info)] bg-[var(--info)] text-white' : 'border-[var(--studio-border)] bg-white text-transparent'}`}>
                    <Check size={12} />
                  </span>
                  <Icon size={14} className={checked ? 'text-[var(--info)]' : 'text-[var(--studio-text-muted)]'} />
                  <span className="min-w-0 truncate">{amenity.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[var(--studio-border)]">
        <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={handleSubmit} loading={saving} disabled={saving || !form.name.trim() || !form.contactPhone.trim() || !form.contactEmail.trim()}>Save changes</Button>
      </div>
    </Modal>
  );
}

// ── Agency Detail Drawer ───────────────────────────────────────────────────────
function AgencyDrawer({ agency, onClose, onToggle, onEdit }: { agency: Agency; onClose: () => void; onToggle: (agency: Agency) => Promise<void>; onEdit: () => void }) {
  const [toggling, setToggling] = useState(false);

  return (
    <Modal open onClose={onClose} title="Agency Details" maxWidth={560}>
      <div className="space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: 'var(--studio-accent-soft)' }}>
              <Bus size={22} color="var(--info)" />
            </div>
            <div className="min-w-0">
              <p className="font-[var(--font-body)] font-semibold text-base leading-tight text-[var(--studio-text)]">{agency.name}</p>
              {agency.contactPerson && <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)] mt-0.5">{agency.contactPerson}</p>}
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                <ActiveBadge active={agency.isActive} />
                {agency.featured && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--tone-warning-fill)] text-[var(--tone-warning-ink)] border border-[var(--tone-warning-line)]">
                    <Star size={10} fill="currentColor" /> Featured
                  </span>
                )}
                {agency.highlighted && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--gold-soft)] text-[var(--gold-dark)] border border-[var(--gold)]">
                    <Crown size={10} /> Highlighted
                  </span>
                )}
                {agency.rating > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]">
                    <Star size={10} fill="currentColor" /> {Number(agency.rating).toFixed(1)}
                    {(agency.reviewCount ?? 0) > 0 && <span className="font-normal opacity-70">({agency.reviewCount})</span>}
                  </span>
                )}
              </div>
            </div>
          </div>

          

          <div className="grid grid-cols-3 gap-2">
            {([
              { label: 'Buses',   value: agency.vehiclesCount,  color: 'var(--tone-info-ink)' },
              { label: 'Drivers', value: agency.driversCount,   color: 'var(--studio-accent)' },
              { label: 'Trips',   value: agency.completedTrips, color: 'var(--tone-accent-ink)' },
            ]).map(({ label, value, color }) => (
              <div key={label} className="rounded-md p-3 border text-center bg-white border-[var(--studio-border)]">
                <p className="font-[var(--font-body)] text-xl font-bold" style={{ color }}>{value}</p>
                <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)] mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {agency.complianceScore > 0 && (
            <div className="rounded-md p-3 bg-[var(--fill-subtle)] border border-[var(--studio-border)]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-[var(--font-body)] text-xs font-semibold text-[var(--studio-text-sub)]">Compliance Score</span>
                <span className="font-[var(--font-body)] text-sm font-bold text-[var(--studio-text)]">{agency.complianceScore}%</span>
              </div>
              <div className="h-1.5 bg-[var(--fill-subtle)] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${agency.complianceScore}%`, background: agency.complianceScore >= 80 ? 'var(--tone-info-dot)' : agency.complianceScore >= 60 ? 'var(--tone-warning-dot)' : 'var(--solid-danger)' }} />
              </div>
            </div>
          )}

          {agency.priceNote && (
            <div className="rounded-md border border-[var(--gold)] bg-[var(--gold-soft)] px-3 py-2.5">
              <p className="font-[var(--font-body)] text-xs font-semibold text-[var(--gold-dark)] mb-0.5">Price note</p>
              <p className="font-[var(--font-body)] text-sm text-[var(--studio-text)]">{agency.priceNote}</p>
            </div>
          )}

          <div>
            <p className="font-[var(--font-body)] text-xs font-semibold text-[var(--studio-text-sub)] mb-2">Amenities & comfort</p>
            {(agency.amenities?.length ?? 0) > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {AGENCY_AMENITIES.filter(a => agency.amenities!.includes(a.key)).map(a => {
                  const Icon = a.icon;
                  return (
                    <span key={a.key} className="inline-flex items-center gap-1 rounded-md border border-[var(--studio-border)] bg-white px-2 py-1 text-xs text-[var(--studio-text)]">
                      <Icon size={11} className="text-[var(--info)]" /> {a.label}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-muted)]">No amenities set yet.</p>
            )}
          </div>

          <div className="rounded-md p-4 space-y-3.5 bg-[var(--fill-subtle)] border border-[var(--studio-border)]">
            {[
              { icon: <Phone size={14} />, label: 'Phone', value: agency.contactPhone },
              { icon: <Mail size={14} />, label: 'Email', value: agency.contactEmail },
              { icon: <MapPin size={14} />, label: 'Address', value: agency.address },
              { icon: <BadgeAlert size={14} />, label: 'License', value: agency.licenseNumber },
              { icon: <Clock size={14} />, label: 'License Expiry', value: agency.licenseExpiry ? new Date(agency.licenseExpiry).toLocaleDateString() : null },
            ].filter(s => s.value).map(s => (
              <div key={s.label} className="flex items-start gap-3">
                <span className="text-[var(--studio-text-muted)] mt-0.5 flex-shrink-0">{s.icon}</span>
                <div className="min-w-0">
                  <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)] mb-0.5">{s.label}</p>
                  <div className="font-[var(--font-body)] text-sm text-[var(--studio-text)]">{s.value}</div>
                </div>
              </div>
            ))}
            {(agency.districtCoverage?.length ?? 0) > 0 && (
              <div className="flex items-start gap-3">
                <span className="text-[var(--studio-text-muted)] mt-0.5 flex-shrink-0"><MapPin size={14} /></span>
                <div className="min-w-0">
                  <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)] mb-0.5">Districts</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {agency.districtCoverage!.map(d => (
                      <span key={d} className="font-[var(--font-body)] text-xs bg-white border border-[var(--studio-border)] text-[var(--studio-text)] px-1.5 py-0.5 rounded">{d}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-start gap-3">
              <span className="text-[var(--studio-text-muted)] mt-0.5 flex-shrink-0"><Hash size={14} /></span>
              <div className="min-w-0">
                <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)] mb-0.5">ID</p>
                <span className="font-[var(--font-body)] text-xs bg-white border border-[var(--studio-border)] px-1.5 py-0.5 rounded break-all">{agency.id}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button onClick={onEdit}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border transition-colors bg-[var(--tone-neutral-fill)] text-[var(--studio-accent)] border-[var(--studio-border)] hover:bg-[var(--fill-hover)]">
              <Pencil size={14} />
              Edit details
            </button>
            <button onClick={async () => { setToggling(true); await onToggle(agency); setToggling(false); onClose(); }}
              disabled={toggling}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border"
              style={agency.isActive ? { background: 'var(--tone-danger-fill)', color: 'var(--tone-danger-ink)', borderColor: 'var(--tone-danger-line)' } : { background: 'var(--tone-neutral-fill)', color: 'var(--studio-accent)', borderColor: 'var(--studio-border)' }}>
              {toggling ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
              {agency.isActive ? 'Deactivate' : 'Activate'}
            </button>
          </div>
      </div>
    </Modal>
  );
}

// ── Agencies Tab ───────────────────────────────────────────────────────────────
function AgenciesTab() {
  const { authFetch } = useAuth();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Agency | null>(null);
  const [editing, setEditing] = useState<Agency | null>(null);
  const [page, setPage] = useState(1);

  const fetchAgencies = async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '20', ...(statusFilter ? { status: statusFilter } : {}) });
    const data = await authFetch(`/agencies?${params}`);
    if (data) {
      const raw = data as { agencies?: any[]; data?: { agencies?: any[]; pagination?: Pagination }; pagination?: Pagination };
      const list: any[] = raw.data?.agencies ?? raw.agencies ?? (Array.isArray(data) ? (data as any[]) : []);
      const mapped: Agency[] = list.map(mapAgency);
      const pag = raw.pagination ?? raw.data?.pagination;
      setAgencies(search ? mapped.filter(a => a.name.toLowerCase().includes(search.toLowerCase())) : mapped);
      if (pag) setPagination(pag);
    }
    setLoading(false);
  };

  useEffect(() => { fetchAgencies(); }, [page, statusFilter]);
  useEffect(() => { const t = setTimeout(fetchAgencies, 350); return () => clearTimeout(t); }, [search]);

  const toggleAgency = async (agency: Agency) => {
    await authFetch(`/agencies/${agency.id}`, { method: 'PATCH', body: JSON.stringify({ status: agency.isActive ? 'inactive' : 'active' }) });
    fetchAgencies();
  };

  const toggleFeatured = async (agency: Agency) => {
    await authFetch(`/agencies/${agency.id}`, { method: 'PATCH', body: JSON.stringify({ featured: !agency.featured }) });
    fetchAgencies();
  };

  const toggleHighlight = async (agency: Agency) => {
    await authFetch(`/agencies/${agency.id}`, { method: 'PATCH', body: JSON.stringify({ highlighted: !agency.highlighted }) });
    fetchAgencies();
  };

  return (
    <>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--studio-text-muted)]" />
          <input className="w-full pl-9 pr-4 py-2.5 text-sm border border-[var(--studio-border)] rounded-md focus:outline-none focus:border-[var(--info)] bg-white placeholder:text-[var(--studio-text-muted)]"
            placeholder="Search agencies…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="relative">
          <select className="appearance-none bg-white border border-[var(--studio-border)] rounded-md pl-3 pr-8 py-2.5 text-sm text-[var(--studio-text)] focus:outline-none focus:border-[var(--info)] cursor-pointer"
            value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--studio-text-muted)] pointer-events-none" />
        </div>
        <Button size="sm" onClick={() => setShowAdd(true)}><Plus size={14} /> Add Agency</Button>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <StatCard label="Total Agencies" value={pagination.total} sub="All registered" icon={<Bus size={13} />} />
        <StatCard label="Active" value={Array.isArray(agencies) ? agencies.filter(a => a.isActive).length : 0} sub="Currently active" icon={<Check size={13} />} />
        <StatCard label="Suspended" value={Array.isArray(agencies) ? agencies.filter(a => !a.isActive).length : 0} sub="Not active" icon={<X size={13} />} />
      </div>

      <div className="bg-white rounded-md border border-[var(--studio-border)] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[var(--fill-subtle)] border-b border-[var(--studio-border)]">
              {['Agency', 'Fleet', 'Compliance', 'Rating', 'Contact', 'Status', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left font-[var(--font-body)] text-xs font-bold text-[var(--studio-text-muted)] uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--studio-border)]">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className={`h-4 bg-[var(--fill-subtle)] rounded skeleton ${j === 0 ? 'w-36' : 'w-16'}`} /></td>
                    ))}
                  </tr>
                ))
              : !Array.isArray(agencies) || agencies.length === 0
              ? (
                <tr><td colSpan={7} className="py-14 text-center"><Bus size={28} className="mx-auto mb-3 text-[var(--studio-text-muted)]" /><p className="font-[var(--font-body)] text-sm text-[var(--studio-text-sub)]">No agencies found</p></td></tr>
              )
              : Array.isArray(agencies) && agencies.map((agency, i) => (
                <motion.tr key={agency.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.02 * i }}
                  className="hover:bg-[var(--fill-subtle)] transition-colors cursor-pointer" onClick={() => setSelected(agency)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: 'var(--studio-accent-soft)' }}>
                        <Bus size={14} color="var(--info)" />
                      </div>
                      <div>
                        <p className="font-[var(--font-body)] font-medium text-[var(--studio-text)]">
                          {agency.name}
                          {agency.featured && <Star size={12} className="inline ml-1.5 mb-0.5 text-[var(--tone-warning-dot)]" fill="currentColor" />}
                          {agency.highlighted && <Crown size={12} className="inline ml-1.5 mb-0.5 text-[var(--gold-dark)]" />}
                        </p>
                        {agency.contactPerson && <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-sub)]">{agency.contactPerson}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-[var(--font-body)] text-xs space-y-0.5">
                      <div className="flex items-center gap-1 text-[var(--studio-text)]"><Bus size={10} className="text-[var(--studio-text-muted)]" />{agency.vehiclesCount} buses</div>
                      <div className="flex items-center gap-1 text-[var(--studio-text-sub)]"><Users size={10} className="text-[var(--studio-text-muted)]" />{agency.driversCount} drivers</div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[var(--fill-subtle)] rounded-full w-16 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${agency.complianceScore}%`, background: agency.complianceScore >= 80 ? 'var(--tone-info-dot)' : agency.complianceScore >= 60 ? 'var(--tone-warning-dot)' : 'var(--solid-danger)' }} />
                      </div>
                      <span className="font-[var(--font-body)] text-xs font-semibold text-[var(--studio-text)]">{agency.complianceScore}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {agency.rating > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]">
                        <Star size={10} fill="currentColor" />{Number(agency.rating).toFixed(1)}
                      </span>
                    ) : <span className="text-xs text-[var(--studio-text-muted)]">—</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--studio-text-sub)]">
                    <div className="flex items-center gap-1"><Phone size={10} className="text-[var(--studio-text-muted)]" />{agency.contactPhone}</div>
                  </td>
                  <td className="px-4 py-3"><ActiveBadge active={agency.isActive} /></td>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                    <RowMenu isActive={agency.isActive} onView={() => setSelected(agency)} onToggle={() => toggleAgency(agency)}
                      extras={[
                        {
                          icon: <Pencil size={13} />,
                          label: 'Edit details',
                          action: () => setEditing(agency),
                        },
                        {
                          icon: <Star size={13} />,
                          label: agency.featured ? 'Remove from top' : 'Feature at top',
                          color: 'var(--tone-warning-dot)',
                          action: () => toggleFeatured(agency),
                        },
                        {
                          icon: <Crown size={13} />,
                          label: agency.highlighted ? 'Turn off golden border' : 'Show golden border',
                          color: 'var(--gold-dark)',
                          action: () => toggleHighlight(agency),
                        },
                      ]}
                    />
                  </td>
                </motion.tr>
              ))
            }
          </tbody>
        </table>
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--studio-border)] bg-[var(--fill-subtle)]">
            <p className="font-[var(--font-body)] text-xs text-[var(--studio-text-muted)]">Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, pagination.total)} of {pagination.total}</p>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-xs rounded-sm border border-[var(--studio-border)] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed">Previous</button>
              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(pagination.totalPages - 4, page - 2)) + i;
                return <button key={p} onClick={() => setPage(p)} className="w-8 h-7 text-xs rounded-sm border transition-colors" style={p === page ? { background: 'var(--studio-accent)', color: 'white', borderColor: 'var(--studio-accent)' } : { background: 'var(--studio-surface)', color: 'var(--studio-text-sub)', borderColor: 'var(--studio-border)' }}>{p}</button>;
              })}
              <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page === pagination.totalPages} className="px-3 py-1.5 text-xs rounded-sm border border-[var(--studio-border)] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed">Next</button>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        <AddAgencyModal key="add" open={showAdd} onClose={() => setShowAdd(false)} onSave={fetchAgencies} />
        {selected && (
          <AgencyDrawer key={selected.id} agency={selected} onClose={() => setSelected(null)}
            onToggle={async (a) => { await toggleAgency(a); }}
            onEdit={() => setEditing(selected)} />
        )}
        {editing && (
          <EditAgencyModal key={`edit-${editing.id}`} agency={editing} onClose={() => setEditing(null)}
            onSaved={(updated) => { setSelected(prev => (prev ? updated : prev)); fetchAgencies(); }} />
        )}
      </AnimatePresence>
    </>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function OrganisationsPage() {
  const [activeTab, setActiveTab] = useState<'agencies'>('agencies');

  const tabs: Array<{ key: 'agencies'; label: string; icon: React.ReactNode; color: string }> = [
    { key: 'agencies', label: 'Agencies', icon: <Bus size={14} />,           color: 'var(--tone-info-ink)' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Organisations" subtitle="Manage transport agencies" />

      <div className="flex items-center gap-2 border-b border-[var(--studio-border)]">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className="relative flex items-center gap-2 px-4 py-2.5 font-[var(--font-body)] text-sm font-semibold transition-all rounded-t-md"
              style={active ? { color: tab.color, background: 'var(--studio-accent-soft)' } : { color: 'var(--studio-text-muted)', background: 'transparent' }}>
              <span style={{ color: active ? tab.color : 'var(--studio-text-muted)' }}>{tab.icon}</span>
              {tab.label}
              {active && (
                <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-md" style={{ background: tab.color }} />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          {activeTab === 'agencies' ? <AgenciesTab /> : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
