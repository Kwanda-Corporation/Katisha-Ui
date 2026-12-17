import React, { useState, useEffect, useRef, useMemo, useCallback, Fragment } from 'react';
import { useNavigate, Link } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bus, MapPin, Calendar, ArrowRight, ArrowLeft, Check, Smartphone,
  Loader, Minus, Plus, Clock, Info, AlertCircle, X, ChevronDown, Search, Lock, Star, Route,
  Tag, Crown
} from 'lucide-react';
import { api, resolveImageUrl } from '../../api';
import { AgencyRating, AmenityChips } from './AgencyDetails';
import { captureReferralCode, clearReferralCode, getReferralCode } from '../../utils/referral';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { useToast } from '../ui/Toast';
import PaymentModal, { ModalFrame, MODAL_VIEWPORT_HEIGHT } from './PaymentModal';
import PaymentMethodSelect, { type PaymentChannel } from './PaymentMethodSelect';
import CashPaymentModal from './CashPaymentModal';
import type { CountryPickerOption } from './CountryCodePicker';
import { NationalityPicker } from './TravelRequirements';
import i18n from '../../i18n';
import { searchRoutesOffline } from '../../services/offlineData';
import { cacheTicketWithImage, cacheTicket } from '../../services/ticketCache';
import { useOnline } from '../../contexts/OnlineContext';
import { ticketQuote, mnoFromPaymentMethod, CASH_RESERVATION_FEE } from '../../utils/serviceFee';
import { detectPaymentNetwork, paymentMethodForNetwork } from '../../utils/paymentNetwork';
import { ALL_COUNTRY_CODES, iso3For } from '../../utils/countries';
import {
  FALLBACK_PAYMENT_COUNTRIES,
  FALLBACK_RATES,
  convertFromRwf,
  paymentCountryToDialOption,
  type PaymentCountryOption,
  type PaymentOptionsResponse,
} from '../../utils/paymentOptions';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-red-500 mt-1.5">
      <AlertCircle size={12} className="flex-shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Hand-drawn accents (matches the homepage's Odoo-style treatment)   */
/* ------------------------------------------------------------------ */

/** A loose, asymmetric cluster of hand-drawn sparkle strokes. */
function Sparkles({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 120 60"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke={color}
      strokeWidth={2.5}
      strokeLinecap="round"
    >
      <path d="M10 40 L22 32" />
      <path d="M30 12 Q34 26 30 40" />
      <path d="M46 6 L50 24" />
      <path d="M46 6 L52 4" />
      <circle cx="64" cy="10" r="1.6" fill={color} stroke="none" />
      <path d="M78 20 L74 34" />
      <path d="M92 14 L88 30" />
    </svg>
  );
}

/** Highlighter-marker swipe behind a word — two overlapping rounded capsule
 * strokes with a light dot texture, mimicking a real marker drawn twice by hand. */
function HighlightWord({ children, className = 'bg-blue-100' }: { children: React.ReactNode; className?: string }) {
  const dot = 'absolute rounded-full bg-sky-400/70';
  return (
    <div className="flex justify-center items-center">
      <span className="relative inline-block px-2">
        <span
          aria-hidden="true"
          className={`absolute left-1/2 -translate-x-1/2 top-[6%] h-[52%] w-[85%] sm:w-[105%] -z-10 -rotate-1 rounded-full overflow-hidden ${className}`}
        >
          <span className={`${dot} w-1 h-1 left-[12%] top-[30%]`} />
          <span className={`${dot} w-1.5 h-1.5 left-[42%] top-[55%]`} />
          <span className={`${dot} w-1 h-1 left-[68%] top-[20%]`} />
          <span className={`${dot} w-1 h-1 left-[86%] top-[60%]`} />
        </span>
        <span
          aria-hidden="true"
          className={`absolute left-1/2 -translate-x-1/2 bottom-[6%] h-[40%] w-[55%] sm:w-[70%] -z-10 rotate-2 rounded-full overflow-hidden ${className}`}
        >
          <span className={`${dot} w-1 h-1 left-[20%] top-[35%]`} />
          <span className={`${dot} w-1.5 h-1.5 left-[62%] top-[50%]`} />
        </span>
        <span className="relative">{children}</span>
      </span>
    </div>
  );
}
const getKigaliTodayStr = (): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kigali',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return `${parts.find(p => p.type === 'year')?.value}-${parts.find(p => p.type === 'month')?.value}-${parts.find(p => p.type === 'day')?.value}`;
};

const kigaliTodayDate = (): Date => new Date(`${getKigaliTodayStr()}T00:00:00`);

/** Current wall-clock time in Kigali as `HH:mm`, for filtering passed departures. */
const getKigaliNowHM = (): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kigali',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = parts.find(p => p.type === 'hour')?.value ?? '00';
  const m = parts.find(p => p.type === 'minute')?.value ?? '00';
  return `${h === '24' ? '00' : h}:${m}`;
};

const formatDateStr = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

interface CatalogRoute {
  origin?: string;
  destination?: string;
  via?: string;
  countries?: string[];
  provinces?: string[];
  type?: string;
}

/**
 * Walks every page of active routes. The server clamps a single request to 100
 * routes, so the via map must be built from the full catalogue or routes like
 * "Kigali → Nairobi via Gatuna" silently disappear from the picker.
 */
async function fetchAllActiveRoutes(): Promise<CatalogRoute[]> {
  const all: CatalogRoute[] = [];
  let page = 1;
  let pages = 1;
  do {
    const res = await api.getRoutes({ status: 'active', limit: '100', page: String(page) });
    const routes = (res?.data?.routes || res?.routes || []) as CatalogRoute[];
    if (Array.isArray(routes)) all.push(...routes);
    pages = Number(res?.data?.pages) || pages;
    page += 1;
  } while (page <= pages);
  return all;
}

const PAYMENT_METHODS = [
  { value: 'mom', label: 'MTN Mobile Money', icon: Smartphone },
  { value: 'airtel', label: 'Airtel Money', icon: Smartphone },
  { value: 'mpesa', label: 'M-Pesa', icon: Smartphone },
];

const LOCALE_MAP: Record<string, string> = { en: 'en-US', kin: 'rw', sw: 'sw' };
const dateLocale = () => LOCALE_MAP[i18n.language] || 'en-US';

const generateTimeSlots = () => {
  const slots = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 30) {
      const hour = h.toString().padStart(2, '0');
      const min = m.toString().padStart(2, '0');
      slots.push(`${hour}:${min}`);
    }
  }
  return slots;
};
const TIME_SLOTS = generateTimeSlots();

/**
 * Filters the searched routes down to the ones that actually serve the
 * selected origin → destination (either as the route's final destination or
 * via its via point), keeps distinct via routes from the same agency (e.g.
 * Kigali → Kampala via Kagitumba and Kigali → Kampala via Gatuna are separate
 * bookable routes), and orders featured agencies first. When a `via` is given
 * (e.g. the user picked "Nairobi via Kagitumba"), only routes through that
 * specific via point are kept. Only East African routes are considered.
 */
function normalizeAgencyRoutes(routes: any[], origin: string, destination: string, via?: string): any[] {
  const o = origin.trim().toLowerCase();
  const d = destination.trim().toLowerCase();
  const v = (via || '').trim().toLowerCase();

  const direct: any[] = [];
  const viaRoutes: any[] = [];
  for (const r of routes) {
    if (r.type && r.type !== 'east_africa') continue;
    const rOrigin = (r.origin || '').toLowerCase();
    if (rOrigin !== o) continue;
    if ((r.destination || '').toLowerCase() === d) {
      direct.push(r);
    } else if ((r.via || '').toLowerCase() === d) {
      viaRoutes.push(r);
    }
  }

  const priceOf = (r: any) => r.effectivePrice || r.price || 0;
  const byKey = new Map<string, any>();
  const keyOf = (r: any) => `${r.agency?._id || r.agency?.id || ''}::${(r.via || '').toLowerCase()}`;
  const collect = (list: any[]) => {
    for (const r of list) {
      const key = keyOf(r);
      if (key && !byKey.has(key)) byKey.set(key, r);
    }
  };
  collect([...direct].sort((a, b) => priceOf(a) - priceOf(b)));
  collect([...viaRoutes].sort((a, b) => priceOf(a) - priceOf(b)));

  const list = v
    ? Array.from(byKey.values()).filter(r => (r.via || '').trim().toLowerCase() === v)
    : Array.from(byKey.values());
  list.sort((a, b) => {
    const ha = a.agency?.highlighted ? 1 : 0;
    const hb = b.agency?.highlighted ? 1 : 0;
    if (ha !== hb) return hb - ha;
    const fa = a.agency?.featured ? 1 : 0;
    const fb = b.agency?.featured ? 1 : 0;
    if (fa !== fb) return fb - fa;
    return (a.agency?.name || '').localeCompare(b.agency?.name || '');
  });
  return list;
}

interface BookingForm {
  journeyType: 'east_africa';
  origin: string;
  destination: string;
  via: string;
  travelDate: string;
  travelTime: string;
  routeId: string;
  agencyId: string;
  pickupPoint: string;
  seats: number;
  paymentMethod: string;
  phone: string;
  contactPhone: string;
  isGuest?: boolean;
}

export default function BookingWizard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [useFreeTicket, setUseFreeTicket] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [nationality, setNationality] = useState<{ code: string; name: string; flag: string } | null>(null);


  const [step, setStep] = useState(0);
  const [form, setForm] = useState<BookingForm>({
    journeyType: 'east_africa', origin: 'Kigali', destination: '', via: '', travelDate: '', travelTime: '',
    routeId: '', agencyId: '', pickupPoint: '', seats: 1,
    paymentMethod: '', phone: '', contactPhone: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [availableRoutes, setAvailableRoutes] = useState<any[]>([]);
  const { isOnline } = useOnline();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [freeTicketsCount, setFreeTicketsCount] = useState(0);

  const [selectedMonth, setSelectedMonth] = useState(() => kigaliTodayDate().getMonth());
  const [selectedYear, setSelectedYear] = useState(() => kigaliTodayDate().getFullYear());
  const [showDateModal, setShowDateModal] = useState(false);
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [showAgencyModal, setShowAgencyModal] = useState(false);

  const [agencySearch, setAgencySearch] = useState('');
  const [useExtraContactPhone, setUseExtraContactPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [contactPhoneInput, setContactPhoneInput] = useState('');
  const [cityPickerField, setCityPickerField] = useState<'origin' | 'destination' | null>(null);
  const [citySearch, setCitySearch] = useState('');
  const [viaByDest, setViaByDest] = useState<Array<{ dest: string; destKey: string; vias: string[] }>>([]);
  const [catalogue, setCatalogue] = useState<CatalogRoute[]>([]);
  const viaFetchedOriginRef = useRef<string | null>(null);
  const autoOpenedDestRef = useRef(false);
  const autoOpenedAgencyRef = useRef(false);
  const [blockedDates] = useState<string[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<string[]>([]);
  const [scheduleConfigured, setScheduleConfigured] = useState(false);
  const [scheduleTimes, setScheduleTimes] = useState<string[]>([]);
  const [showSchedule, setShowSchedule] = useState(false);
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAgencyRef = useRef<string | null>(null);

  // Payment option selection (step 2): opens as a modal on step entry.
  const [showPaymentOptionModal, setShowPaymentOptionModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCashModal, setShowCashModal] = useState(false);
  const [paymentOption, setPaymentOption] = useState<'online' | 'cash' | null>(null);
  // Country-aware payment catalogue (pawaPay active countries) and FX table.
  const [paymentCountries, setPaymentCountries] = useState<PaymentCountryOption[]>(FALLBACK_PAYMENT_COUNTRIES);
  const [paymentRates, setPaymentRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [onlineCountryIso2, setOnlineCountryIso2] = useState('RW');
  const [cashCountryIso2, setCashCountryIso2] = useState('RW');

  useEffect(() => {
    let cancelled = false;
    api.getPaymentOptions()
      .then((res: { data?: PaymentOptionsResponse } & Partial<PaymentOptionsResponse>) => {
        if (cancelled) return;
        const data: Partial<PaymentOptionsResponse> | undefined = res?.data ?? res;
        const countries = Array.isArray(data?.countries) && data.countries.length
          ? data.countries
          : FALLBACK_PAYMENT_COUNTRIES;
        setPaymentCountries(countries);
        if (data?.rates && Object.keys(data.rates).length) {
          setPaymentRates({ ...FALLBACK_RATES, ...data.rates });
        }
        const detected =
          countries.find((country) => country.code === data?.detectedCountry) ||
          countries.find((country) => country.code === 'RWA') ||
          countries[0];
        if (detected) {
          setOnlineCountryIso2(detected.iso2);
          setCashCountryIso2(detected.iso2);
        }
      })
      .catch(() => {
        // Keep the offline pawaPay fallback catalogue already in state.
      });
    return () => { cancelled = true; };
  }, []);

  // Deep-link hydration: /book?to=Huye&agency=...&date=... from SEO landing
  // pages. Pre-fills the destination (origin is fixed to Kigali), jumps to the
  // agency step, and auto-selects the agency when it serves the route.
  useEffect(() => {
    // Latch any ?ref= before deep-link handling, so a promoter link that also
    // carries ?to=/?date= still attributes the booking.
    captureReferralCode();

    const params = new URLSearchParams(window.location.search);
    const to = (params.get('to') || params.get('destination') || '').trim();
    const agency = params.get('agency') || params.get('agencyId');
    const date = params.get('date') || params.get('travelDate');

    // The destination picker opens automatically on load. Mobile visitors
    // already choose between the app and web right after language selection,
    // so we do not interrupt them again here.
    if (!to) {
      if (!autoOpenedDestRef.current) {
        autoOpenedDestRef.current = true;
        setCityPickerField('destination');
      }
      return;
    }

    const todayStr = getKigaliTodayStr();
    const travelDate = date && !isNaN(Date.parse(date)) && date >= todayStr ? date : '';

    setForm(f => ({
      ...f,
      destination: to,
      routeId: '',
      agencyId: '',
      pickupPoint: '',
      travelTime: '',
      travelDate,
    }));
    if (agency) pendingAgencyRef.current = agency;
  }, []);

  // Auto-open the date picker as soon as the schedule section appears, so the
  // user never has to tap the Travel Date field first. Skip when a date was
  // already pre-filled (e.g. SEO deep links with ?date=...).
  useEffect(() => {
    if (showSchedule && !form.travelDate) {
      setShowDateModal(true);
    }
  }, [showSchedule, form.travelDate]);

  const applyPendingAgency = (routes: any[]) => {
    const target = pendingAgencyRef.current;
    if (!target) return;
    pendingAgencyRef.current = null;

    const match = routes.find(r => {
      const id = r.agency?._id || r.agency?.id;
      if (id && String(id) === target) return true;
      const name = (r.agency?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return !!name && name === target;
    });

    if (match) {
      setForm(f => ({ ...f, routeId: match._id, agencyId: match.agency?._id || '' }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      scheduleTimerRef.current = setTimeout(() => setShowSchedule(true), 500);
    }
  };

  const renderSelectField = ({
    label, placeholder, value, icon: Icon, onOpen, error,
  }: {
    label: string; placeholder: string; value: string; icon: React.ComponentType<{ size: number; className?: string }>;
    onOpen: () => void; error?: string;
  }) => {
    const hasValue = !!value;
    return (
      <div className="min-w-0">
        <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-sub)] block mb-2">{label}</label>
        <button
          type="button"
          onClick={onOpen}
          className={`group w-full h-[54px] rounded-lg border-[1.5px] bg-white pl-3 pr-3.5 text-left text-base outline-none cursor-pointer transition-all duration-200 flex items-center justify-between gap-2.5 ${
            hasValue ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
          } border-[var(--blue)] hover:border-[var(--blue-dark)] focus-visible:border-[var(--blue-dark)] focus-visible:ring-4 focus-visible:ring-[var(--blue-bg)] hover:shadow-[0_3px_12px_-5px_rgba(8, 84, 174,0.45)]`}
        >
          <span className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-9 h-9 rounded-lg bg-[var(--blue-bg)] text-[var(--blue-dark)] flex items-center justify-center shrink-0 transition-colors duration-200 group-hover:bg-[var(--blue)] group-hover:text-white">
              <Icon size={16} />
            </span>
            <span className={`truncate ${hasValue ? 'font-medium' : ''}`}>{value || placeholder}</span>
          </span>
          <ChevronDown size={16} className="shrink-0 text-[var(--text-muted)]" />
        </button>
        {error && <FieldError message={error} />}
      </div>
    );
  };

  const selectLocation = (field: 'origin' | 'destination', value: string, via?: string) => {
    if (field === 'origin') return;
    if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
    setShowSchedule(false);
    setForm(f => ({
      ...f,
      destination: value,
      via: via || '',
      routeId: '',
      agencyId: '',
      pickupPoint: '',
      travelTime: '',
    }));
    setCityPickerField(null);
  };

  const selectViaDestination = (dest: string, via: string) => {
    selectLocation('destination', dest, via);
  };

  const handleAgencySelect = (route: any) => {
    setForm(f => ({ ...f, routeId: route._id, agencyId: route.agency?._id || '' }));
    setShowAgencyModal(false);
    setAgencySearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
    scheduleTimerRef.current = setTimeout(() => setShowSchedule(true), 500);
  };

  // The nationality ("Let's get to know you") step is hidden for now, so the
  // visible flow is trip -> seats -> payment. Step 3 remains payment so all
  // step checks below stay unchanged.
  const totalSteps = 3;
  const visibleSteps = [0, 1, 3];

  const stepToIndex = (s: number) => visibleSteps.indexOf(s);
  const indexToStep = (i: number) => visibleSteps[i];

  const selectedRoute = availableRoutes.find(r => r._id === form.routeId);
  const destinationCountryLabel = (() => {
    const countries = Array.isArray(selectedRoute?.countries) ? selectedRoute.countries.filter(Boolean) : [];
    return countries.length ? countries[countries.length - 1] : form.destination;
  })();
  const effectivePrice = selectedRoute?.effectivePrice || availableRoutes[0]?.price || 0;
  const fareTotal = effectivePrice * form.seats || 0;

  // Every departure the chosen route could offer, minus the times already
  // blocked by the schedule. Used to decide whether "today" still has a usable
  // departure and to disable hours that have already passed.
  const bookableSlots = useMemo(() => {
    const routeTimes = Array.isArray(selectedRoute?.departureTimes)
      ? [...selectedRoute.departureTimes].sort()
      : [];
    const slots = (scheduleConfigured && scheduleTimes.length > 0)
      ? scheduleTimes
      : (routeTimes.length > 0 ? routeTimes : TIME_SLOTS);
    return slots.filter((t: string) => !blockedTimes.includes(t));
  }, [selectedRoute, scheduleConfigured, scheduleTimes, blockedTimes]);

  /** Today only stays bookable while at least one departure is still ahead. */
  const hasBookableTimeForDate = (dateStr: string): boolean => {
    if (dateStr !== getKigaliTodayStr()) return true;
    if (bookableSlots.length === 0) return false;
    const nowHM = getKigaliNowHM();
    return bookableSlots.some((t: string) => t > nowHM);
  };

  /** Earliest date the user may pick: today when a departure remains, else tomorrow. */
  const earliestBookableDateStr = (): string => {
    const d = kigaliTodayDate();
    if (hasBookableTimeForDate(formatDateStr(d))) return formatDateStr(d);
    d.setDate(d.getDate() + 1);
    return formatDateStr(d);
  };

  // Deterministic quote - mirrors the backend engine exactly. Service fee is
  // 3.5% of the ticket value; the processing fee covers both the pawaPay
  // deposit and payout fees and never eats into the service fee.
  // Group discount: 5% off total for > 2 tickets, only when tx costs + income stay safe.
  const depositMno = mnoFromPaymentMethod(form.paymentMethod || 'mom');
  let onlineTotal = 0;
  let onlineDiscount = 0;
  let onlineTotalBeforeDiscount = 0;
  let cashTotal = 0;
  if (fareTotal > 0) {
    const quote = ticketQuote({ ticketPrice: fareTotal, depositMno, payoutMno: 'MTN', seats: form.seats });
    onlineTotal = quote.total_price;
    onlineDiscount = quote.discount;
    onlineTotalBeforeDiscount = quote.total_before_discount;
    // Cash at the station always quotes on the MTN base plus the reservation
    // risk fee, matching the server's cash pricing.
    const cashQuote = ticketQuote({ ticketPrice: fareTotal, depositMno: 'MTN', payoutMno: 'MTN', seats: form.seats });
    cashTotal = cashQuote.total_price + CASH_RESERVATION_FEE;
  }

  const onlineCountry =
    paymentCountries.find((country) => country.iso2 === onlineCountryIso2) ||
    paymentCountries.find((country) => country.code === 'RWA') ||
    paymentCountries[0];
  const selectedOnlineProvider =
    onlineCountry?.providers.find((provider) => provider.method === (form.paymentMethod || 'mom')) ||
    onlineCountry?.providers[0] ||
    null;
  const onlineCurrency = selectedOnlineProvider?.currency || onlineCountry?.currency || 'RWF';
  const displayOnlineTotal = convertFromRwf(onlineTotal, onlineCurrency, paymentRates);
  const displayOnlineTotalBeforeDiscount = convertFromRwf(onlineTotalBeforeDiscount, onlineCurrency, paymentRates);
  const displayOnlineDiscount = Math.max(0, displayOnlineTotalBeforeDiscount - displayOnlineTotal);

  const onlineCountryOptions: CountryPickerOption[] = paymentCountries.map(paymentCountryToDialOption);
  const cashCountryOptions: CountryPickerOption[] = ALL_COUNTRY_CODES.map((country) => ({
    iso2: country.iso2,
    name: country.name,
    dial: country.dial,
    currency: country.currency,
  }));
  const cashCountry =
    ALL_COUNTRY_CODES.find((country) => country.iso2 === cashCountryIso2) ||
    ALL_COUNTRY_CODES.find((country) => country.iso2 === 'RW') ||
    ALL_COUNTRY_CODES[0];
  const cashCurrency = cashCountry.currency || 'RWF';
  const displayCashTotal = convertFromRwf(cashTotal, cashCurrency, paymentRates);
  const activePhoneCountry: CountryPickerOption = paymentOption === 'cash'
    ? { iso2: cashCountry.iso2, name: cashCountry.name, dial: cashCountry.dial }
    : onlineCountry
      ? paymentCountryToDialOption(onlineCountry)
      : { iso2: 'RW', name: 'Rwanda', dial: '250' };

  // Per-seat "everything included" price that matches the payment screen total
  // (ticket + service fee + processing fee) for the current seat count, so the
  // agency card always agrees with the PaymentModal.
  const perSeatTotalFor = (price: number) => {
    const seats = Math.max(1, form.seats);
    const fare = price * seats;
    if (fare <= 0) return 0;
    const quote = ticketQuote({ ticketPrice: fare, depositMno, payoutMno: 'MTN', seats });
    return Math.round(quote.total_price / seats);
  };
  const phoneDisplay = phoneInput;
  const contactPhoneDisplay = contactPhoneInput;

  const handlePhoneInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 13);
    setPhoneInput(digits);
    const normalized = digits.replace(/^0+/, '');
    const dial = activePhoneCountry.dial;
    const network = detectPaymentNetwork(`${dial}${normalized}`, onlineCountry?.code);
    setForm(f => ({
      ...f,
      phone: normalized ? `+${dial} ${normalized}` : '',
      ...(paymentOption !== 'cash' && network ? { paymentMethod: paymentMethodForNetwork(network) } : {}),
    }));
    if (errors.phone) setErrors(e => ({ ...e, phone: '' }));
  };

  const handlePhoneCountryChange = (kind: 'online' | 'cash', option: CountryPickerOption) => {
    if (kind === 'online') {
      setOnlineCountryIso2(option.iso2);
      const country = paymentCountries.find((item) => item.iso2 === option.iso2);
      const firstProvider = country?.providers[0];
      setForm(f => ({
        ...f,
        phone: '',
        ...(firstProvider ? { paymentMethod: firstProvider.method } : {}),
      }));
    } else {
      setCashCountryIso2(option.iso2);
      setForm(f => ({ ...f, phone: '' }));
    }
    setPhoneInput('');
    setErrors((e) => ({ ...e, phone: '', contactPhone: '' }));
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
  }, [step]);

  useEffect(() => {
    if (step === 1 && user) {
      api.getRewards().then(res => {
        const count = res.data?.freeTickets ?? 0;
        setFreeTicketsCount(count);
        if (count === 0) setUseFreeTicket(false);
      }).catch(() => {});
    } else {
      setFreeTicketsCount(0);
      setUseFreeTicket(false);
    }
  }, [step, user]);

  // Open the payment option modal once when entering the payment step, and
  // close any step-specific modals when leaving it.
  useEffect(() => {
    if (step === 3) {
      setShowPaymentOptionModal(true);
    } else {
      setShowPaymentOptionModal(false);
      setShowPaymentModal(false);
      setShowCashModal(false);
    }
  }, [step]);

  useEffect(() => {
    if (step !== 3) {
      setPaymentOption(null);
      return;
    }
    const available = PAYMENT_METHODS;
    if (available.length === 0) return;
    // Prefer the network the phone prefix reveals; otherwise fall back to the
    // first available method. This keeps the fee quote in sync with the modal.
    const detected = detectPaymentNetwork(form.phone);
    const detectedValue = detected ? paymentMethodForNetwork(detected) : '';
    if (detectedValue && detectedValue !== form.paymentMethod) {
      setForm(f => ({ ...f, paymentMethod: detectedValue }));
    } else if (!form.paymentMethod || !available.some(pm => pm.value === form.paymentMethod)) {
      setForm(f => ({ ...f, paymentMethod: available[0].value }));
    }
  }, [step, form.paymentMethod, form.phone]);

  /**/

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
      if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
    };
  }, []);

  // Prefetch the departure schedule + blocked times as soon as a route is
  // selected (using the next bookable date) so the date/time modals open with
  // data already loaded. Once a specific date is picked, refetches for it.
  useEffect(() => {
    if (!form.routeId) { setBlockedTimes([]); setScheduleConfigured(false); setScheduleTimes([]); return; }
    const travelDate = form.travelDate || getKigaliTodayStr();
    let cancelled = false;
    api.getBlockedTimes({ routeId: form.routeId, travelDate })
      .then(res => { if (!cancelled) setBlockedTimes(res.data?.blockedTimes || []); })
      .catch(() => { if (!cancelled) setBlockedTimes([]); });
    api.getPublicSchedule({ routeId: form.routeId, travelDate })
      .then(res => {
        if (cancelled) return;
        setScheduleConfigured(res.data?.configured || false);
        setScheduleTimes(res.data?.times || []);
      })
      .catch(() => { if (!cancelled) { setScheduleConfigured(false); setScheduleTimes([]); } });
    return () => { cancelled = true; };
  }, [form.routeId, form.travelDate]);

  const generateCalendarDays = () => {
    const firstDay = (new Date(selectedYear, selectedMonth, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (!form.origin) e.origin = t('booking.selectOrigin');
      if (!form.destination) e.destination = t('booking.selectDestination');
      if (form.origin && form.origin === form.destination) e.destination = t('booking.destDiffOrigin');
      if (!form.routeId || !form.agencyId) e.agencyId = t('booking.selectRoute');
      if (!form.travelDate) e.travelDate = t('booking.selectTravelDate');
      if (!form.travelTime) e.travelTime = t('booking.selectDepartureTime');
    }
    if (step === 1) {
      if (form.seats < 1) e.seats = t('booking.atLeastOneSeat');
    }
    if (step === 2) {
      if (!nationality?.code) e.nationality = 'Please select your nationality';
    }
    if (step === 3) {
      const isCash = paymentOption === 'cash';
      if (!paymentOption) {
        e.paymentOption = t('booking.choosePaymentOption', { defaultValue: 'Please choose a payment option.' });
      } else if (isCash) {
        if (!user && !guestName.trim()) {
          e.guestName = t('booking.guestNameRequired', { defaultValue: 'Please enter your name' });
        }
        const phoneDigits = phoneInput.replace(/\D/g, '').replace(/^0+/, '');
        if (phoneDigits.length < 8) e.phone = t('booking.phoneRequired');
      } else {
        if (!form.paymentMethod) e.paymentMethod = t('booking.selectPaymentMethod');
        const phoneDigits = phoneInput.replace(/\D/g, '').replace(/^0+/, '');
        if (phoneDigits.length < 8) e.phone = t('booking.phoneRequired');
        if (useExtraContactPhone) {
          const contactDigits = contactPhoneInput.replace(/\D/g, '').replace(/^0+/, '');
          if (contactDigits.length < 8) e.contactPhone = t('booking.contactPhoneRequired');
        }
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const searchRoutes = async (origin: string, destination: string, via?: string) => {
    setLoading(true);
    try {
      const { data: routes } = await searchRoutesOffline(origin, destination);
      const normalized = normalizeAgencyRoutes(routes || [], origin, destination, via);
      setAvailableRoutes(normalized);
      applyPendingAgency(normalized);
    } catch {
      setAvailableRoutes([]);
      applyPendingAgency([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (step !== 0 || !form.origin || !form.destination) return;
    searchRoutes(form.origin, form.destination, form.via || undefined);
  }, [step, form.origin, form.destination, form.via]);

  // Open the agency picker as soon as the routes for the chosen destination are
  // in, so the user never has to tap the Agency field. Latched per destination
  // so it fires once: changing the destination re-arms it, and closing or
  // choosing from the picker does not. Deep links that already picked an agency
  // (applyPendingAgency) are skipped, as is a search that found no routes.
  useEffect(() => {
    if (step !== 0 || !form.destination) {
      autoOpenedAgencyRef.current = false;
      return;
    }
    if (loading || cityPickerField !== null) return;
    if (!availableRoutes.length || form.routeId || pendingAgencyRef.current) return;
    if (autoOpenedAgencyRef.current) return;
    autoOpenedAgencyRef.current = true;
    setShowAgencyModal(true);
  }, [step, form.destination, loading, cityPickerField, availableRoutes, form.routeId]);

  // Load the via points served from the selected origin, grouped by the city
  // they lead to (e.g. Nairobi → [Gatuna]) so the picker can offer
  // "Nairobi via Gatuna" style destinations. Fetches the FULL route catalogue
  // once per origin (the server pages at 100) so no via route is missed.
  const loadViaRoutes = useCallback(async (origin: string) => {
    if (viaFetchedOriginRef.current === origin) return;
    viaFetchedOriginRef.current = origin;
    setViaByDest([]);
    try {
      const routes = await fetchAllActiveRoutes();
      const routeList = Array.isArray(routes) ? routes : [];
      setCatalogue(routeList);
      const o = origin.trim().toLowerCase();
      const viaMap = new Map<string, { dest: string; vias: Set<string> }>();
      for (const r of (Array.isArray(routes) ? routes : [])) {
        const via = (r.via || '').trim();
        const dest = (r.destination || '').trim();
        if (!via || !dest || (r.origin || '').trim().toLowerCase() !== o) continue;
        const dKey = dest.toLowerCase();
        let entry = viaMap.get(dKey);
        if (!entry) {
          entry = { dest, vias: new Set() };
          viaMap.set(dKey, entry);
        }
        entry.vias.add(via);
      }
      setViaByDest(
        Array.from(viaMap.entries())
          .map(([destKey, { dest, vias }]) => ({ dest, destKey, vias: Array.from(vias).sort((a, b) => a.localeCompare(b)) }))
          .sort((a, b) => a.dest.localeCompare(b.dest))
      );
    } catch {
      viaFetchedOriginRef.current = null; // allow a retry the next time the picker opens
    }
  }, []);

  // Prefetch the via catalogue as soon as the origin is known, so the
  // destination picker doesn't have to wait on the network when it opens.
  useEffect(() => {
    if (form.origin) loadViaRoutes(form.origin);
  }, [form.origin, loadViaRoutes]);

  // Fallback retry: if the prefetch failed (or never ran) and the destination
  // picker opens, fetch again so via routes still show up.
  useEffect(() => {
    if (cityPickerField !== 'destination' || !form.origin) return;
    if (viaFetchedOriginRef.current !== form.origin) loadViaRoutes(form.origin);
  }, [cityPickerField, form.origin, loadViaRoutes]);

  // Destination picker groups, built from the LIVE route catalogue (the same
  // fetch used for via routes) rather than a hardcoded list. East African
  // travel groups by destination country (Rwanda excluded).
  const destinationGroups = useMemo(() => {
    const originKey = form.origin.trim().toLowerCase();
    const byGroup = new Map<string, Set<string>>();
    for (const r of catalogue) {
      const dest = (r.destination || '').trim();
      if (!dest || (r.origin || '').trim().toLowerCase() !== originKey) continue;
      if (r.type && r.type !== 'east_africa') continue;
      // `countries` is ordered [originCountry, destinationCountry, ...], so the
      // destination's country is the LAST entry — grouping by countries[0]
      // (always "Rwanda" for Kigali departures) filtered every city out.
      const countries = Array.isArray(r.countries) ? r.countries.filter(Boolean) : [];
      const label = countries.length ? countries[countries.length - 1] : 'Other';
      if (label.trim().toLowerCase() === 'rwanda') continue;
      let set = byGroup.get(label);
      if (!set) { set = new Set(); byGroup.set(label, set); }
      set.add(dest);
    }
    return Array.from(byGroup.entries())
      .map(([label, cities]) => ({ label, cities: Array.from(cities).sort((a, b) => a.localeCompare(b)) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [catalogue, form.origin]);

  const handleNext = async () => {
    if (step === 3) {
      if (!paymentOption) {
        setShowPaymentOptionModal(true);
        return;
      }
      if (paymentOption === 'cash' && !showCashModal) {
        setShowCashModal(true);
        return;
      }
    }
    if (!validate()) return;
    setErrors({});

    if (step === 0) {
      if (form.origin && form.destination) {
        await searchRoutes(form.origin, form.destination, form.via || undefined);
      }

      if (form.agencyId && form.travelDate && form.travelTime) {
        try {
          let latestBlocked: string[] = [];
          try {
            const blockedRes = await api.getBlockedTimes({ routeId: form.routeId, travelDate: form.travelDate });
            latestBlocked = blockedRes.data?.blockedTimes || [];
          } catch {
            latestBlocked = [];
          }
          setBlockedTimes(latestBlocked);

          if (latestBlocked.includes(form.travelTime)) {
            setErrors({ travelTime: t('booking.departureNoLongerAvailable') || 'This departure is no longer available. Please select another time.' });
            setShowTimeModal(true);
            return;
          }

          let latestScheduled: string[] | null = null;
          try {
            const schedRes = await api.getPublicSchedule({ routeId: form.routeId, travelDate: form.travelDate });
            if (schedRes.data?.configured) {
              latestScheduled = schedRes.data?.times || [];
              setScheduleConfigured(true);
              setScheduleTimes(latestScheduled || []);
            }
          } catch {
            /* schedule check is best-effort */
          }
          if (latestScheduled && !latestScheduled.includes(form.travelTime)) {
            setErrors({ travelTime: t('booking.departureNoLongerAvailable') || 'This departure is no longer available. Please select another time.' });
            setShowTimeModal(true);
            return;
          }

          const todayStr = getKigaliTodayStr();
          if (form.travelDate < todayStr) {
            setErrors({ travelDate: t('booking.selectTravelDate') || 'Please choose a valid travel date.' });
            setShowDateModal(true);
            return;
          }
          if (form.travelDate === todayStr && form.travelTime <= getKigaliNowHM()) {
            setErrors({ travelTime: t('booking.departureNoLongerAvailable') || 'This departure is no longer available. Please select another time.' });
            setShowTimeModal(true);
            return;
          }
        } catch {
          /* blocked-time validation is best-effort */
        }
      }
      if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
      setShowSchedule(true);
    }

    const lastStepIndex = totalSteps - 1;
    const currentIndex = stepToIndex(step);
    if (currentIndex >= lastStepIndex) {
      await handleSubmit();
      return;
    }
    setStep(indexToStep(currentIndex + 1));
  };

  const handleBack = () => {
    if (step === 0) {
      // Plan-your-trip sub-steps: schedule → agency → destination.
      if (showSchedule) {
        setShowSchedule(false);
      } else if (form.destination) {
        setForm(f => ({ ...f, destination: '', via: '', routeId: '', agencyId: '', pickupPoint: '', travelTime: '' }));
      }
      return;
    }
    const currentIndex = stepToIndex(step);
    setStep(indexToStep(currentIndex - 1));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError('');
    try {
      const selectedRoute = availableRoutes.find(r => r._id === form.routeId) || availableRoutes[0];
      const isGuest = !user;
      const isCash = paymentOption === 'cash';
      // Final guard: the network encoded in the paying number always decides
      // the provider, even if the user never tapped a payment-method card.
      const detectedNetwork = !isCash ? detectPaymentNetwork(form.phone) : null;
      const resolvedPaymentMethod = isCash
        ? 'cash'
        : (detectedNetwork ? paymentMethodForNetwork(detectedNetwork) : form.paymentMethod);
      const bookingData: Record<string, any> = {
        routeId: selectedRoute?._id || form.routeId,
        agencyId: form.agencyId,
        origin: form.origin,
        destination: form.destination,
        travelDate: form.travelDate,
        travelTime: form.travelTime,
        seats: form.seats,
        nationalityCode: nationality?.code,
        paymentMethod: resolvedPaymentMethod,
        paymentChannel: isCash ? 'cash_at_station' : 'pawapay_online',
        paymentCountry: isCash ? iso3For(cashCountry.iso2) : (onlineCountry?.code || 'RWA'),
        phone: form.phone,
        contactPhone: isCash ? form.phone : (useExtraContactPhone ? (form.contactPhone.trim() || form.phone) : form.phone),
      };
      if (!isCash && selectedOnlineProvider) {
        bookingData.paymentProvider = selectedOnlineProvider.provider;
      }

      // Promoter attribution. The server ignores this when there is no code, and
      // rejects self-referral, so it is always safe to send.
      const referralCode = getReferralCode();
      if (referralCode) bookingData.referralCode = referralCode;

      if (isGuest) {
        bookingData.guestName = guestName.trim() || t('booking.guest');
        bookingData.isGuest = true;
      } else {
        bookingData.useFreeTicket = useFreeTicket;
      }

      const res = isGuest ? await api.createGuestBooking(bookingData) : await api.createBooking(bookingData);
      const { booking, paymentStatus } = res.data;

      // The referral is now frozen onto the booking server-side (a customer can
      // only ever be attributed to one promoter), so drop the local code to
      // stop a shared device attributing its next order to the same promoter.
      clearReferralCode();

      // If guest booking, auto-login by saving tokens
      if (isGuest && res.data.accessToken && res.data.refreshToken) {
        const authUser = res.data.user;
        localStorage.setItem('vdk_access_token', res.data.accessToken);
        localStorage.setItem('vdk_refresh_token', res.data.refreshToken);
        localStorage.setItem('vdk_user', JSON.stringify(authUser));
        // Reload auth state by triggering a page navigation
        // The AuthContext will pick up the new tokens on the next render cycle
        window.dispatchEvent(new Event('auth-stored'));
      }

      if (paymentStatus === 'paid' || paymentStatus === 'pending') {
        // Online payments that are already confirmed and cash-on-arrival
        // reservations both finish in the same My Trips ticket modal UI. Only
        // the generated receipt/ticket wording differs for cash.
        if (booking.ticketImage) {
          const url = resolveImageUrl(booking.ticketImage);
          if (url) cacheTicketWithImage(booking._id, url, booking).catch(() => {});
        } else {
          cacheTicket(booking._id, '', booking).catch(() => {});
        }
        navigate(`/my-bookings?ticket=${booking._id}`);
      } else if (paymentStatus === 'processing') {
        const totalAmount = booking.pricing?.customerTotal ?? booking.totalAmount;
        navigate(`/payment/${encodeURIComponent(booking.referenceCode)}?bookingId=${booking._id}&amount=${encodeURIComponent(String(totalAmount))}`);
      }
    } catch (err: any) {
      const raw = String(err?.message || '');
      let msg = raw || t('booking.bookingFailed');
      if (raw.includes('already left')) {
        msg = t('booking.departureNoLongerAvailable') || raw;
      } else if (raw.includes('Travel date must be tomorrow')) {
        msg = t('booking.bookTomorrow');
      } else if (raw.includes('have been closed')) {
        msg = t('booking.departureNoLongerAvailable');
      }
      setSubmitError(msg);
      toast.error(t('booking.bookingFailed'), msg);
    } finally {
      setSubmitting(false);
    }
  };

  const STEP_TITLES = [
    t('booking.tripTitle'),
    t('booking.title5'),
    t('booking.nationalityTitle', { defaultValue: "Let's get to know you" }),
    t('booking.howToPay', { defaultValue: 'Payment option' }),
  ];
  const STEP_DESCS = [
    t('booking.tripDesc'),
    t('booking.desc5'),
    t('booking.nationalityDesc', { defaultValue: "What's your nationality? We use it to show the travel documents you need." }),
    t('booking.choosePaymentOption', { defaultValue: 'Choose how you would like to pay for your booking.' }),
  ];

  const renderAgencyModal = () => {
    // Filter on the agency name or the via point, so "Nairobi" and "Gatuna" both
    // find the same row. Matches on agency name first, then the route line.
    const agencyQuery = agencySearch.trim().toLowerCase();
    const filteredRoutes = availableRoutes.filter(route => {
      if (!agencyQuery) return true;
      const name = (route.agency?.name || '').toLowerCase();
      const via = (route.via || '').toLowerCase();
      return name.includes(agencyQuery) || via.includes(agencyQuery);
    });

    return (
      <ModalFrame
        open={showAgencyModal}
        onClose={() => { setShowAgencyModal(false); setAgencySearch(''); }}
        labelledBy="agency-modal-title"
        maxWidth={860}
        sheet
        height={MODAL_VIEWPORT_HEIGHT}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-start justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-6 pb-3 shrink-0">
            <div className="min-w-0">
              <h2 id="agency-modal-title" className="text-lg font-bold text-[var(--text)]">
                {t('booking.selectAgency')}
              </h2>
              <p className="text-[13px] text-[var(--text-sub)] mt-0.5">
                {form.origin} → {form.destination}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setShowAgencyModal(false); setAgencySearch(''); }}
              aria-label="Close"
              className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors duration-200 cursor-pointer border-none shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative px-5 sm:px-8 pt-2 pb-3 shrink-0">
            <Search size={16} className="absolute left-8 sm:left-11 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              value={agencySearch}
              onChange={(e) => setAgencySearch(e.target.value)}
              placeholder={t('booking.searchAgencies') || 'Search agencies'}
              className="w-full h-12 rounded-lg border border-[#E5E7EB] bg-white pl-11 pr-4 text-base outline-none transition-all duration-200 focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue-bg)]"
            />
          </div>

          <div className="min-h-0 overflow-y-auto px-5 sm:px-8 pb-6">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader size={24} className="animate-spin text-[var(--blue)]" />
          </div>
        ) : availableRoutes.length === 0 ? (
          <div className="text-center py-10">
            <Bus size={32} className="mx-auto text-[var(--text-muted)] mb-2" />
            <p className="text-base text-[var(--text-sub)]">{t('booking.noRoutes')}</p>
          </div>
        ) : filteredRoutes.length === 0 ? (
          <div className="text-center py-10">
            <Bus size={32} className="mx-auto text-[var(--text-muted)] mb-2" />
            <p className="text-base text-[var(--text-sub)]">{t('booking.noRoutes')}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              {filteredRoutes.map((route) => {
                const selected = form.routeId === route._id;
                const routePrice = Number(route.effectivePrice || route.price) || 0;
                const originalPrice = Number(route.originalPrice) || 0;
                const hasPromo = !!route.promotionActive && originalPrice > routePrice;
                const showVia = route.via && route.via.trim().toLowerCase() !== form.destination.trim().toLowerCase();
                return (
                  <motion.button key={route._id}
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.1 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleAgencySelect(route)}
                    className={`w-full flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-lg text-left cursor-pointer border transition-colors duration-150 ${
                      selected || route.agency?.highlighted
                        ? 'border-[var(--blue)]'
                        : 'border-transparent'
                    } ${
                      selected
                        ? 'bg-[var(--blue-bg)] text-[var(--blue-dark)]'
                        : route.agency?.highlighted
                        ? 'bg-[#F3F4F6] text-[var(--text)] hover:bg-[#ECEEF1]'
                        : 'text-[var(--text)] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[13px] font-semibold ${selected ? 'bg-[var(--blue)]/15 text-[var(--blue)]' : 'bg-[#F3F4F6] text-[var(--text-sub)]'}`}>
                        {route.agency?.name?.[0] || '?'}
                      </span>
                      <span className="flex flex-col min-w-0">
                        <span className="flex items-center min-w-0">
                          <span className={`text-[15px] font-medium truncate ${selected ? 'font-semibold' : ''}`}>
                            {route.agency?.name || t('booking.unknownAgency')}
                          </span>
                          {hasPromo && (
                            <Star size={13} className="inline shrink-0 ml-1 mb-0.5 text-[#F59E0B]" fill="currentColor" aria-label={t('booking.onPromotion')} />
                          )}
                          {route.agency?.featured && (
                            <Star size={12} className="inline shrink-0 ml-1 mb-0.5 text-[#FCD34D]" fill="currentColor" />
                          )}
                          {route.agency?.highlighted && (
                            <Crown size={12} className="inline shrink-0 ml-1 mb-0.5 text-[var(--blue)]" fill="currentColor" aria-label="Highlighted agency" />
                          )}
                        </span>
                        {Number(route.agency?.rating) > 0 && (
                          <AgencyRating
                            className="mt-0.5"
                            rating={route.agency.rating}
                            reviewCount={route.agency.reviewCount}
                            size={11}
                          />
                        )}
                        {showVia && (
                          <span className="sm:hidden inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[var(--blue)]">
                            <Route size={10} /> via {route.via}
                          </span>
                        )}
                        <span className="text-[11px] text-[var(--text-muted)] truncate">
                          {form.origin} → {form.destination}
                          {route.estimatedDuration ? ` · ${route.estimatedDuration}` : ''}
                        </span>
                        {Array.isArray(route.agency?.amenities) && route.agency.amenities.length > 0 && (
                          <AmenityChips className="mt-1" amenities={route.agency.amenities} limit={4} compact />
                        )}
                      </span>
                      {showVia && (
                        <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-lg bg-[var(--blue-bg)] text-[var(--blue)] shrink-0">
                          <Route size={10} /> via {route.via}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="flex items-center gap-1.5">
                        <Tag
                          size={13}
                          aria-hidden="true"
                          className="shrink-0 text-red-600"
                          style={{ transform: 'rotate(200deg)' }}
                        />
                        <span className="flex flex-col items-end leading-tight">
                          {hasPromo && (
                            <span className="text-[11px] font-medium text-black line-through">
                              {perSeatTotalFor(originalPrice).toLocaleString()} {t('booking.currency')}
                            </span>
                          )}
                          <span className={`text-[13px] font-semibold whitespace-nowrap ${hasPromo ? 'text-red-600' : selected ? 'text-[var(--blue-dark)]' : 'text-[var(--text)]'}`}>
                            {perSeatTotalFor(routePrice).toLocaleString()} {t('booking.currency')}
                          </span>
                          {hasPromo && (
                            <span className="text-[10px] font-semibold text-[var(--blue)]">
                              {t('booking.onPromotion')}
                            </span>
                          )}
                          {route.agency?.priceNote && (
                            <span className="max-w-[150px] text-right text-[10px] font-semibold leading-tight text-[var(--gold-dark)]">
                              {route.agency.priceNote}
                            </span>
                          )}
                        </span>
                      </span>
                      {selected && <Check size={16} className="shrink-0 text-[var(--blue)]" />}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </>
        )}
        {errors.agencyId && <div className="pt-4"><FieldError message={errors.agencyId} /></div>}
          </div>
        </div>
      </ModalFrame>
    );
  };

  /** The inline trigger that opens the agency modal, styled like the other selects. */
  const renderAgencyTrigger = () => {
    const chosen = availableRoutes.find(r => r._id === form.routeId);
    const label = chosen?.agency?.name || t('booking.selectAgency');
    return (
      <div className="min-w-0">
        <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-sub)] block mb-2">{t('booking.selectAgency')}</label>
        <button
          type="button"
          onClick={() => setShowAgencyModal(true)}
          className={`group w-full h-[54px] rounded-lg border-[1.5px] bg-white pl-3 pr-3.5 text-left text-base outline-none cursor-pointer transition-all duration-200 flex items-center justify-between gap-2.5 ${
            chosen ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
          } border-[var(--blue)] hover:border-[var(--blue-dark)] focus-visible:border-[var(--blue-dark)] focus-visible:ring-4 focus-visible:ring-[var(--blue-bg)] hover:shadow-[0_3px_12px_-5px_rgba(8, 84, 174,0.45)]`}
        >
          <span className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-9 h-9 rounded-lg bg-[var(--blue-bg)] text-[var(--blue-dark)] flex items-center justify-center shrink-0 transition-colors duration-200 group-hover:bg-[var(--blue)] group-hover:text-white">
              <Bus size={16} />
            </span>
            <span className={`truncate ${chosen ? 'font-medium' : ''}`}>
              {label}
              {chosen && chosen.via && (
                <span className="text-[var(--text-sub)]"> · via {chosen.via}</span>
              )}
            </span>
          </span>
          <ChevronDown size={16} className="shrink-0 text-[var(--text-muted)]" />
        </button>
        {errors.agencyId && <FieldError message={errors.agencyId} />}
      </div>
    );
  };

  const renderStepContent = () => {
    switch (step) {
      case 0:
        return (
          <div className="flex flex-col gap-6 pt-2">
            {!form.destination && (
              <div>
                {/* Origin (fixed to Kigali) + Destination */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-sub)] block mb-2">{t('booking.origin')}</label>
                    <div className="w-full h-[54px] rounded-lg border-[1.5px] border-[var(--blue)] bg-[var(--blue-bg)]/60 pl-3 pr-3.5 text-left flex items-center justify-between gap-2.5">
                      <span className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-9 h-9 rounded-lg bg-[var(--blue)] text-white flex items-center justify-center shrink-0">
                          <Lock size={16} />
                        </span>
                        <span className="truncate font-medium text-[var(--text)]">{form.origin || 'Kigali'}</span>
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] shrink-0">{t('booking.fixed') || 'Fixed'}</span>
                    </div>
                  </div>
                  {renderSelectField({
                    label: t('booking.destination'),
                    placeholder: t('booking.selectDestination'),
                    value: form.via ? `${form.destination} via ${form.via}` : form.destination,
                    icon: MapPin,
                    onOpen: () => setCityPickerField('destination'),
                    error: errors.destination,
                  })}
                </div>
              </div>
            )}

            {form.destination && (
              <AnimatePresence mode="wait">
                {!showSchedule ? (
                  <motion.div
                    key="agency"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {renderAgencyTrigger()}
                  </motion.div>
                ) : (
                  <motion.div
                    key="schedule"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {renderSelectField({
                        label: t('booking.travelDate'),
                        placeholder: t('booking.selectTravelDate'),
                        value: form.travelDate
                          ? new Date(form.travelDate + 'T00:00:00').toLocaleDateString(dateLocale(), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                          : '',
                        icon: Calendar,
                        onOpen: () => setShowDateModal(true),
                        error: errors.travelDate,
                      })}
                      {renderSelectField({
                        label: t('booking.departureTime'),
                        placeholder: t('booking.selectDepartureTime'),
                        value: form.travelTime,
                        icon: Clock,
                        onOpen: () => setShowTimeModal(true),
                        error: errors.travelTime,
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        );

      case 1:
        return (
          <div className="flex flex-col gap-5">
            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-sub)] block mb-2">
                {t('booking.numSeats')}
              </label>
              <div className="flex items-center justify-center gap-4 py-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setForm(f => ({ ...f, seats: Math.max(1, f.seats - 1) }));
                    setErrors(prev => ({ ...prev, seats: '' }));
                  }}
                  className="w-12 h-12 rounded-lg border-2 border-[var(--border)] flex items-center justify-center hover:border-[var(--blue)] hover:bg-[var(--blue-bg)] transition-all duration-200 cursor-pointer text-[var(--text-sub)] hover:text-[var(--blue-dark)] shrink-0"
                >
                  <Minus size={18} />
                </motion.button>
                <motion.span key={form.seats} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="text-5xl font-semibold text-[var(--text)] w-20 text-center tabular-nums">
                  {form.seats}
                </motion.span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setForm(f => ({ ...f, seats: Math.min(10, f.seats + 1) }));
                    setErrors(prev => ({ ...prev, seats: '' }));
                  }}
                  className="w-12 h-12 rounded-lg border-2 border-[var(--border)] flex items-center justify-center hover:border-[var(--blue)] hover:bg-[var(--blue-bg)] transition-all duration-200 cursor-pointer text-[var(--text-sub)] hover:text-[var(--blue-dark)] shrink-0"
                >
                  <Plus size={18} />
                </motion.button>
              </div>
              <p className="text-center text-sm text-[var(--text-sub)]">
                {form.seats} {form.seats === 1 ? 'seat' : 'seats'}
              </p>
              {errors.seats && <FieldError message={errors.seats} />}
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--text-sub)]">Total to pay</span>
                <span className="text-lg font-semibold text-[var(--text)] tabular-nums">{displayOnlineTotal.toLocaleString()} {onlineCurrency}</span>
              </div>
              {onlineDiscount > 0 ? (
                <div className="mt-2 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)] line-through tabular-nums">{displayOnlineTotalBeforeDiscount.toLocaleString()} {onlineCurrency}</span>
                    <span className="text-[11px] font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                      Group discount (5%): -{displayOnlineDiscount.toLocaleString()} {onlineCurrency}
                    </span>
                  </div>
                  <p className="text-[11px] text-green-700">Discount applied for booking more than 2 tickets ({form.seats} seats).</p>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">Book more than 2 tickets (3+ seats) to get a 5% discount.</p>
              )}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="flex flex-col gap-5">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex items-start gap-3">
              <span className="w-10 h-10 rounded-lg bg-[var(--blue-bg)] text-[var(--blue-dark)] flex items-center justify-center text-xl shrink-0">🌍</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text)]">Where are you travelling to?</p>
                <p className="text-sm text-[var(--text-sub)] mt-0.5">
                  {form.destination}
                  {destinationCountryLabel && destinationCountryLabel !== form.destination ? ` (${destinationCountryLabel})` : ''}
                </p>
              </div>
            </div>

            <NationalityPicker
              value={nationality}
              onChange={(value) => {
                setNationality(value);
                if (errors.nationality) setErrors(prev => ({ ...prev, nationality: '' }));
              }}
              error={errors.nationality}
              label={t('booking.nationalityLabel', { defaultValue: 'What is your nationality?' })}
              placeholder={t('booking.nationalityPlaceholder', { defaultValue: 'Select your nationality' })}
            />

            <p className="text-xs text-[var(--text-sub)] leading-relaxed flex items-start gap-2">
              <Info size={14} className="shrink-0 mt-0.5 text-[var(--blue)]" />
              <span>
                {t('booking.nationalityPrivacyNote', {
                  defaultValue:
                    'We only use your nationality to show the passport, visa and health documents required for this trip. After payment you can view and download them from your ticket.',
                })}
              </span>
            </p>
          </div>
        );
      case 3:
        return (
          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--text-sub)]">
                  {t('booking.paymentMethod', { defaultValue: 'Payment method' })}
                </span>
                <span className="font-semibold text-[var(--text)]">
                  {paymentOption === 'cash'
                    ? t('booking.payCashAtStation', { defaultValue: 'Pay cash at the bus station' })
                    : paymentOption === 'online'
                    ? t('booking.payOnline', { defaultValue: 'Pay online with MoMo' })
                    : t('booking.choosePaymentOption', { defaultValue: 'Choose payment option' })}
                </span>
              </div>
              {paymentOption && (
                <div className="flex items-center justify-between gap-3 mt-2 pt-2 border-t border-[var(--border)]">
                  <span className="text-sm text-[var(--text-sub)]">
                    {t('booking.amountToPay', { defaultValue: 'Amount to pay' })}
                  </span>
                  <span className="font-semibold text-[var(--text)] tabular-nums">
                    {paymentOption === 'cash'
                      ? `${displayCashTotal.toLocaleString()} ${cashCurrency}`
                      : `${displayOnlineTotal.toLocaleString()} ${onlineCurrency}`}
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowPaymentOptionModal(true)}
              className="w-full h-11 rounded-2xl border-2 border-[var(--border)] text-[var(--blue-dark)] font-semibold hover:border-[var(--blue)] hover:bg-[var(--blue-bg)] transition-colors"
            >
              {t('booking.changePaymentOption', { defaultValue: 'Change payment option' })}
            </button>
            {errors.paymentOption && <FieldError message={errors.paymentOption} />}
          </div>
        );

    }
  };

  const renderCityPickerModal = () => {
    const field = cityPickerField;
    const query = citySearch.trim().toLowerCase();
    const otherSelected = field === 'origin' ? form.destination : form.origin;
    const excluded = otherSelected ? otherSelected.toLowerCase() : null;
    const isOrigin = field === 'origin';

    // Via routes (e.g. "Kigali → Nairobi via Gatuna") are offered as
    // sub-options nested under the city they lead to, so the picker shows
    // "Nairobi" plus "Nairobi via Gatuna" — via points are never listed as
    // standalone destinations. Every destination (direct or via-only) comes
    // from the live route catalogue, so nothing is hardcoded.
    const buildCityItem = (city: string) => {
      const key = city.toLowerCase();
      const cityMatch = key !== excluded && (!query || key.includes(query));
      const viaLookup = viaByDest.find(x => x.destKey === key);
      const vias = (viaLookup ? viaLookup.vias : [])
        .filter(v => v.toLowerCase() !== excluded)
        .filter(v => !query || v.toLowerCase().includes(query));
      return { city, cityMatch, vias };
    };

    const groupItems: Array<{ label: string; items: ReturnType<typeof buildCityItem>[] }> = [];
    for (const group of destinationGroups) {
      const items = group.cities.map(buildCityItem).filter(it => it.cityMatch || it.vias.length > 0);
      if (items.length) groupItems.push({ label: group.label, items });
    }

    const hasResults = groupItems.length > 0;
    return (
      <ModalFrame
        open={field !== null}
        onClose={() => setCityPickerField(null)}
        labelledBy="city-picker-title"
        maxWidth={640}
        sheet
        height={MODAL_VIEWPORT_HEIGHT}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-start justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-8 pb-2 shrink-0">
            <div className="min-w-0">
              <h2 id="city-picker-title" className="text-lg font-bold text-[var(--text)]">
                {isOrigin ? t('booking.selectOrigin') : t('booking.selectDestination')}
              </h2>
              <p className="text-[13px] text-[var(--text-sub)] mt-0.5">
                {isOrigin ? t('booking.chooseDeparture') || 'Where are you travelling from?' : t('booking.chooseArrival') || 'Where are you going to?'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCityPickerField(null)}
              aria-label="Close"
              className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors duration-200 cursor-pointer border-none shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative px-5 sm:px-8 pt-2 pb-3 shrink-0">
            <Search size={16} className="absolute left-8 sm:left-11 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder={t('booking.searchDistricts')}
              className="w-full h-12 rounded-lg border border-[#E5E7EB] bg-white pl-11 pr-4 text-base outline-none transition-all duration-200 focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue-bg)]"
            />
          </div>

          <div className="min-h-0 overflow-y-auto px-5 sm:px-8 pb-6 -mx-0">
            {groupItems.map(({ label, items }) => (
              <div key={label} className="mb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-2.5 mb-1.5">{label}</p>
                <div className="flex flex-col gap-0.5">
                  {items.map(({ city, cityMatch, vias }) => (
                    <Fragment key={city}>
                      {cityMatch && (
                        <motion.button
                          type="button"
                          onClick={() => field && selectLocation(field, city)}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.1 }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-lg text-left cursor-pointer border-none transition-colors duration-150 ${
                            field !== null && form[field] === city && !form.via ? 'bg-[var(--blue-bg)] text-[var(--blue-dark)]' : 'text-[var(--text)] hover:bg-[#F9FAFB]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${field !== null && form[field] === city && !form.via ? 'bg-[var(--blue)]/15' : 'bg-[#F3F4F6]'}`}>
                              <MapPin size={14} className={`shrink-0 ${field !== null && form[field] === city && !form.via ? 'text-[var(--blue)]' : 'text-[var(--text-muted)]'}`} />
                            </span>
                            <span className={`text-[15px] font-medium truncate ${field !== null && form[field] === city && !form.via ? 'font-semibold' : ''}`}>{city}</span>
                          </span>
                          {field !== null && form[field] === city && !form.via && <Check size={16} className="shrink-0 text-[var(--blue)]" />}
                        </motion.button>
                      )}
                      {vias.length > 0 && (
                        <div className="ml-9 pl-3 border-l-2 border-[var(--blue)]/20 flex flex-col gap-0.5">
                          {vias.map(via => {
                            const isSel = form.destination === city && form.via === via;
                            return (
                              <motion.button
                                key={`${city}-via-${via}`}
                                type="button"
                                onClick={() => selectViaDestination(city, via)}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.1 }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left cursor-pointer border-none transition-colors duration-150 ${
                                  isSel ? 'bg-[var(--blue-bg)] text-[var(--blue-dark)]' : 'text-[var(--text)] hover:bg-[var(--blue-bg)]'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <Route size={13} className={`shrink-0 ${isSel ? 'text-[var(--blue)]' : 'text-[var(--blue)]'}`} />
                                  <span className="flex flex-col min-w-0">
                                    <span className={`text-[14px] font-medium truncate ${isSel ? 'font-semibold' : ''}`}>{city} via {via}</span>
                                    <span className="text-[11px] text-[var(--text-muted)] truncate">{form.origin} → {city}</span>
                                  </span>
                                </span>
                                <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-lg bg-[var(--blue-bg)] text-[var(--blue)] shrink-0">
                                  via
                                </span>
                                {isSel && <Check size={16} className="shrink-0 text-[var(--blue)]" />}
                              </motion.button>
                            );
                          })}
                        </div>
                      )}
                    </Fragment>
                  ))}
                </div>
              </div>
            ))}
            {!hasResults && (
              <div className="text-center text-sm text-[var(--text-muted)] py-10">
                <Search size={24} className="mx-auto text-[var(--text-muted)] opacity-40 mb-2" />
                {catalogue.length === 0
                  ? (t('booking.loadingDestinations') || 'Loading destinations…')
                  : (t('booking.noResults') || 'No matching locations found.')}
              </div>
            )}
          </div>
        </div>
      </ModalFrame>
    );
  };

  const renderDateModal = () => {
    return (
      <ModalFrame
        open={showDateModal}
        onClose={() => setShowDateModal(false)}
        labelledBy="date-modal-title"
        maxWidth={720}
        sheet
        height={MODAL_VIEWPORT_HEIGHT}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-start justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-8 pb-2 shrink-0">
            <div className="min-w-0">
              <h2 id="date-modal-title" className="text-lg font-bold text-[var(--text)]">
                {t('booking.selectTravelDate')}
              </h2>
              <p className="text-sm sm:text-[13px] text-[var(--text-sub)] mt-0.5">
                {t('booking.chooseDate') || 'When do you want to travel?'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDateModal(false)}
              aria-label="Close"
              className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors duration-200 cursor-pointer border-none shrink-0"
            >
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-5 sm:px-8 pb-6 -mx-0">
          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => {
                  const prevMonth = selectedMonth === 0 ? 11 : selectedMonth - 1;
                  const prevYear = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
                  const now = kigaliTodayDate();
                  if (prevYear < now.getFullYear() || (prevYear === now.getFullYear() && prevMonth < now.getMonth())) return;
                  if (selectedMonth === 0) { setSelectedYear(y => y - 1); setSelectedMonth(11); }
                  else { setSelectedMonth(m => m - 1); }
                }}
                className="w-9 h-9 rounded-lg hover:bg-[var(--blue-bg)] hover:text-[var(--blue-dark)] flex items-center justify-center cursor-pointer border-none text-[var(--text-sub)] transition-colors duration-200"
              >
                <ArrowLeft size={15} />
              </motion.button>
              <motion.span key={`${selectedMonth}-${selectedYear}`} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="font-semibold text-lg sm:text-base text-[var(--text)]">
                {new Date(selectedYear, selectedMonth).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' })}
              </motion.span>
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => { if (selectedMonth === 11) { setSelectedYear(y => y + 1); setSelectedMonth(0); } else { setSelectedMonth(m => m + 1); } }}
                className="w-9 h-9 rounded-lg hover:bg-[var(--blue-bg)] hover:text-[var(--blue-dark)] flex items-center justify-center cursor-pointer border-none text-[var(--text-sub)] transition-colors duration-200"
              >
                <ArrowRight size={15} />
              </motion.button>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-0.5 mb-1">
              {Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(dateLocale(), { weekday: 'narrow' })).map((d, i) => (
                <span key={i} className="text-base sm:text-sm font-medium text-[var(--text-muted)] text-center py-0.5">{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-0.5">
              {(() => {
                const earliestStr = earliestBookableDateStr();
                const todayStr = getKigaliTodayStr();
                return generateCalendarDays().map((day, i) => {
                  if (day === null) return <div key={`e${i}`} />;
                  const dateStr = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
                  const isToday = dateStr === todayStr;
                  const isSelected = form.travelDate === dateStr;
                  // Past days, blocked days and a today with no remaining
                  // departure are hidden outright — only bookable dates show.
                  if (dateStr < earliestStr || blockedDates.includes(dateStr) || !hasBookableTimeForDate(dateStr)) {
                    return <div key={day} />;
                  }
                  return (
                    <motion.button key={day}
                      whileTap={{ scale: 0.93 }}
                      onClick={() => {
                        const changed = form.travelDate !== dateStr;
                        setForm(f => f.travelDate === dateStr ? f : { ...f, travelDate: dateStr, travelTime: '' });
                        setShowDateModal(false);
                        // Flow straight into departure-time selection after a
                        // date is picked; the schedule/blocked-times effect
                        // refetches for the new date automatically.
                        if (changed) setShowTimeModal(true);
                      }}
                      className={`w-full h-11 sm:h-10 rounded-lg text-base sm:text-sm font-medium flex items-center justify-center transition-all duration-200 cursor-pointer ${
                        isSelected ? 'bg-[var(--blue)] text-white shadow-[0_3px_10px_-3px_rgba(8, 84, 174,0.6)]' :
                        isToday ? 'bg-[var(--blue-bg)] text-[var(--blue-dark)] ring-1 ring-[var(--blue-border)]' :
                        'hover:bg-[#F9FAFB] text-[var(--text)]'
                      }`}
                    >
                      {day}
                    </motion.button>
                  );
                });
              })()}
            </div>
          </div>
          </div>
        </div>
      </ModalFrame>
    );
  };

  const renderTimeModal = () => {
    return (
      <ModalFrame
        open={showTimeModal}
        onClose={() => setShowTimeModal(false)}
        labelledBy="time-modal-title"
        maxWidth={640}
        sheet
        height={MODAL_VIEWPORT_HEIGHT}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-start justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-8 pb-2 shrink-0">
            <div className="min-w-0">
              <h2 id="time-modal-title" className="text-lg font-bold text-[var(--text)]">
                {t('booking.selectDepartureTime')}
              </h2>
              <p className="text-sm sm:text-[13px] text-[var(--text-sub)] mt-0.5">
                {t('booking.chooseTime') || 'What time would you like to depart?'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTimeModal(false)}
              aria-label="Close"
              className="w-9 h-9 rounded-lg bg-[#F3F4F6] hover:bg-[#E9ECEF] text-[#52525B] flex items-center justify-center transition-colors duration-200 cursor-pointer border-none shrink-0"
            >
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-5 sm:px-8 pb-6 -mx-0">
          {!form.travelDate ? (
            <div className="py-8 text-center">
              <Clock size={28} className="mx-auto text-[var(--text-muted)] mb-2" />
              <p className="text-sm text-[var(--text-muted)]">{t('booking.selectDate')}</p>
            </div>
          ) : (() => {
            const isTimeDisabled = (time: string): boolean => {
              if (blockedTimes.includes(time)) return true;
              // On the same-day travel the hours that have already passed are
              // not offered, so the last bookable departure is always ahead.
              if (form.travelDate === getKigaliTodayStr() && time <= getKigaliNowHM()) return true;
              return false;
            };

            const selectedRoute = availableRoutes.find(r => r._id === form.routeId);
            const routeDepartureTimes: string[] = Array.isArray(selectedRoute?.departureTimes)
              ? selectedRoute.departureTimes.slice().sort()
              : [];
            const allSlots = scheduleConfigured
              ? scheduleTimes
              : (routeDepartureTimes.length > 0 ? routeDepartureTimes : TIME_SLOTS);

            if (allSlots.length === 0) {
              return (
                <div className="py-8 text-center">
                  <Clock size={28} className="mx-auto text-[var(--text-muted)] mb-2" />
                  <p className="text-sm text-[var(--text-sub)]">{t('booking.noBookableDepartures') || 'No departures are available for booking on this date.'}</p>
                </div>
              );
            }

            const morning = allSlots.filter(t => {
              const h = parseInt(t.split(':')[0]);
              return h < 12;
            });
            const afternoon = allSlots.filter(t => {
              const h = parseInt(t.split(':')[0]);
              return h >= 12 && h < 18;
            });
            const night = allSlots.filter(t => {
              const h = parseInt(t.split(':')[0]);
              return h >= 18;
            });

            const renderSection = (title: string, slots: string[]) => {
              if (slots.length === 0) return null;
              return (
                <div className="mb-3 last:mb-0">
                  <div className="flex items-center gap-2 px-1 mb-2">
                    <div className="w-[3px] h-3 rounded-full bg-[var(--blue)]" />
                    <span className="text-base sm:text-sm font-medium uppercase tracking-wide text-[var(--text-muted)]">{title}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {slots.map((time) => {
                      const isSelected = form.travelTime === time;
                      const isDisabled = isTimeDisabled(time);
                      return (
                        <motion.button key={time}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.1, ease: [0.22, 1, 0.36, 1] }}
                          whileHover={isDisabled ? undefined : { scale: 1.04 }}
                          whileTap={isDisabled ? undefined : { scale: 0.95 }}
                          disabled={isDisabled}
                          onClick={() => {
                            if (isDisabled) return;
                            setForm(f => ({ ...f, travelTime: time }));
                            setShowTimeModal(false);
                            if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
                            autoAdvanceRef.current = setTimeout(() => {
                              const currentIndex = stepToIndex(step);
                              if (currentIndex < totalSteps - 1) {
                                setStep(indexToStep(currentIndex + 1));
                              }
                            }, 350);
                          }}
                          className={`px-3 py-3 sm:py-2.5 rounded-lg text-base sm:text-sm font-medium transition-colors duration-200 ${
                            isDisabled
                              ? 'bg-[#F3F4F6] text-[#C4C7CC] cursor-not-allowed opacity-70'
                              : isSelected
                                ? 'bg-[var(--blue)] text-white cursor-pointer'
                                : 'bg-[#F9FAFB] hover:bg-[var(--blue-bg)] hover:text-[var(--blue-dark)] text-[var(--text)] cursor-pointer'
                          }`}
                        >
                          <span className="block leading-tight">{time}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              );
            };

            return (
              <>
                {renderSection(t('booking.timePeriodMorning') || 'Morning', morning)}
                {renderSection(t('booking.timePeriodAfternoon') || 'Afternoon', afternoon)}
                {renderSection(t('booking.timePeriodNight') || 'Night', night)}
              </>
            );
          })()}
          </div>
        </div>
      </ModalFrame>
    );
  };

  return (
    <div className="booking-ui w-full px-4 sm:px-6 md:px-6 pt-6 pb-6 sm:pb-10 md:pt-0.5 max-w-6xl mx-auto">

      {/* Main wizard column */}
        <div className="w-full max-w-5xl mx-auto">

      {!isOnline && (
        <div           className="flex items-center gap-2 px-3.5 py-2.5 mb-4 rounded-lg text-sm font-medium"
          style={{ background: 'rgba(8, 84, 174, 0.08)', color: 'var(--blue-dark)', border: '1px solid rgba(8, 84, 174, 0.2)' }}
        >
          <Info size={14} className="shrink-0" />
          <span>
            {t('booking.offlineMode') || "You're offline — showing saved schedules. Booking & payments need an internet connection."}
          </span>
        </div>
      )}

      {/* Step content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 pb-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="flex justify-center"
          >
            <div className="relative isolate inline-block">
              <Sparkles
                className="pointer-events-none absolute -top-6 -left-9 h-8 w-16 text-[var(--blue)]"
              />
              <h2 className="font-semibold text-3xl sm:text-5xl text-black text-center">
                <HighlightWord>{STEP_TITLES[step]}</HighlightWord>
              </h2>
            </div>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="text-base text-[var(--text-sub)] pb-5 sm:mb-10 pt-2 leading-relaxed text-center"
          >
            {STEP_DESCS[step]}
          </motion.p>
          {renderStepContent()}
        </motion.div>
      </AnimatePresence>

      {/* Navigation buttons */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-between pt-5 border-t border-zinc-200 gap-2"
      >
        <motion.button onClick={handleBack} disabled={step === 0 && !showSchedule && !form.destination}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-base font-semibold transition-all duration-200 cursor-pointer shrink-0 text-[var(--text)] hover:bg-[#F9FAFB] border-2 border-[var(--border)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        >
          <ArrowLeft size={14} />
          <span className="hidden xs:inline sm:inline">{t('booking.back')}</span>
        </motion.button>

        <motion.button onClick={handleNext} disabled={submitting || loading}
          whileTap={{ scale: 0.97 }}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[var(--blue)] text-white text-base font-semibold hover:bg-[var(--blue-dark)] active:bg-[var(--blue-deep)] transition-all duration-200 disabled:opacity-50 cursor-pointer"
        >
          {submitting ? (
            <><Loader size={14} className="animate-spin" /> {t('booking.booking')}...</>
          ) : step === 3 ? (
            <>{paymentOption === 'cash' ? t('booking.confirmBooking', { defaultValue: 'Confirm booking' }) : t('booking.payNow')} <ArrowRight size={14} /></>
          ) : (
            <>{t('booking.continue')} <ArrowRight size={14} /></>
          )}
        </motion.button>
      </motion.div>

      {/* Footer info */}
      {step !== 3 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="hidden sm:block mt-7 pt-5 border-t border-zinc-300 "
        >
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 text-base font-medium text-[var(--text-sub)]">
            <motion.div className="flex items-start gap-2 flex-1"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <Clock size={12} className="shrink-0 mt-0.5  text-[var(--blue)]" />
              <span className="leading-relaxed text-[13px] ">{t('booking.cancelPolicy')}</span>
            </motion.div>
            <motion.div className="flex items-start gap-2 flex-1"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Smartphone size={12} className="shrink-0 mt-0.5 text-[var(--blue)]" />
              <span className="leading-relaxed text-[13px]">{t('booking.payMethods')}</span>
            </motion.div>
            <motion.div className="flex items-start gap-2 flex-1"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Info size={12} className="shrink-0 mt-0.5 text-[var(--blue)]" />
              <Link to="/guide" className="leading-relaxed text-[13px]  text-[var(--blue-dark)] underline underline-offset-2 hover:text-[var(--blue-deep)] transition-colors">
                {t('booking.guideLink')}
              </Link>
            </motion.div>
          </div>
        </motion.div>
      )}
        </div>

      {/* Payment option selection modal — opens on step 2 entry. */}
      <PaymentMethodSelect
        open={step === 3 && showPaymentOptionModal}
        onClose={() => setShowPaymentOptionModal(false)}
        onSelect={(channel: PaymentChannel) => {
          setErrors({});
          setSubmitError('');
          if (channel === 'cash_at_station') {
            setPaymentOption('cash');
            setShowPaymentOptionModal(false);
            setShowPaymentModal(false);
            setShowCashModal(true);
          } else {
            setPaymentOption('online');
            setShowPaymentOptionModal(false);
            setShowCashModal(false);
            setShowPaymentModal(true);
          }
        }}
        merchantCodeFee={0}
        onlineFee={0}
        merchantTotal={onlineTotal}
        onlineTotal={displayOnlineTotal}
        onlineCurrency={onlineCurrency}
        cashTotal={displayCashTotal}
        cashCurrency={cashCurrency}
        showMerchantCode={false}
      />

      {/* Cash-at-station contact modal — opened after choosing cash. */}
      <CashPaymentModal
        open={step === 3 && showCashModal}
        onClose={() => setShowCashModal(false)}
        phoneValue={phoneDisplay}
        onPhoneChange={handlePhoneInputChange}
        phoneError={errors.phone}
        showGuestName={!user}
        guestName={guestName}
        onGuestNameChange={(value) => {
          setGuestName(value);
          if (errors.guestName) setErrors(e => ({ ...e, guestName: '' }));
        }}
        guestNameError={errors.guestName}
        total={displayCashTotal}
        currency={cashCurrency}
        submitting={submitting}
        onSubmit={handleNext}
        submitError={submitError || undefined}
        country={cashCountry.iso2}
        countryOptions={cashCountryOptions}
        onCountryChange={(option) => handlePhoneCountryChange('cash', option)}
      />

      {/* Pay Online modal — opened after choosing the online option. */}
      <PaymentModal
        open={step === 3 && showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setPaymentOption(null);
          setShowPaymentOptionModal(true);
        }}
        paymentMethod={form.paymentMethod === 'airtel' ? 'airtel' : 'mtn'}
        onPaymentMethodChange={(method) => {
          setForm(f => ({ ...f, paymentMethod: paymentMethodForNetwork(method) }));
        }}
        phoneValue={phoneDisplay}
        onPhoneChange={handlePhoneInputChange}
        phoneError={errors.phone}
        showGuestName={!user}
        guestName={guestName}
        onGuestNameChange={setGuestName}
        useExtraContactPhone={useExtraContactPhone}
        onToggleExtraContactPhone={() => setUseExtraContactPhone(v => !v)}
        contactPhone={contactPhoneDisplay}
        onContactPhoneChange={(raw) => {
          const digits = raw.replace(/\D/g, '').slice(0, 13);
          setContactPhoneInput(digits);
          const normalized = digits.replace(/^0+/, '');
          setForm(f => ({
            ...f,
            contactPhone: normalized ? `+${activePhoneCountry.dial} ${normalized}` : '',
          }));
          if (errors.contactPhone) setErrors(e => ({ ...e, contactPhone: '' }));
        }}
        contactPhoneError={errors.contactPhone}
        total={displayOnlineTotal}
        discount={displayOnlineDiscount}
        totalBeforeDiscount={displayOnlineTotalBeforeDiscount}
        currency={onlineCurrency}
        origin={form.origin}
        destination={form.destination}
        via={form.via}
        country={onlineCountry?.iso2 || 'RW'}
        countryOptions={onlineCountryOptions}
        onCountryChange={(option) => handlePhoneCountryChange('online', option)}
        submitting={submitting}
        onSubmit={handleNext}
        submitError={submitError || undefined}
        freeTicketsCount={freeTicketsCount}
        useFreeTicket={useFreeTicket}
        onToggleFreeTicket={() => setUseFreeTicket(v => !v)}
      />

      {renderCityPickerModal()}
      {renderAgencyModal()}
      {renderDateModal()}
      {renderTimeModal()}
    </div>
  );
}