import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ReactCountryFlag from 'react-country-flag';

export interface CountryPickerOption {
  iso2: string;
  name: string;
  /** Dialling code without '+', e.g. '250'. */
  dial: string;
  /** ISO3 code, set for pawaPay payment countries. */
  code?: string;
  /** Payment currency, set for pawaPay payment countries. */
  currency?: string;
}

interface CountryCodePickerProps {
  label?: string;
  value: string;
  options: CountryPickerOption[];
  onChange: (option: CountryPickerOption) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  /** Title shown at the top of the picker sheet. */
  title?: string;
  className?: string;
}

/**
 * Searchable, flag-based country code picker built as a bottom-sheet modal on
 * phones and a centred card on desktop, matching the rest of the booking UI.
 */
export default function CountryCodePicker({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  id,
  title,
  className = '',
}: CountryCodePickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = options.find((option) => option.iso2 === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Capture phase so Escape closes the picker without also closing the
    // payment modal underneath it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => {
      const dial = `+${option.dial}`;
      return (
        option.name.toLowerCase().includes(q) ||
        option.iso2.toLowerCase().includes(q) ||
        (option.code || '').toLowerCase().includes(q) ||
        dial.includes(q) ||
        option.dial.includes(q) ||
        (option.currency || '').toLowerCase().includes(q)
      );
    });
  }, [options, query]);

  const pick = (option: CountryPickerOption) => {
    onChange(option);
    setOpen(false);
    setQuery('');
  };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <div className={`min-w-0 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full h-12 sm:h-[52px] rounded-2xl border border-[#E5E7EB] bg-white px-3.5 text-left outline-none transition-all duration-200 flex items-center gap-2.5 cursor-pointer hover:border-[#064187] focus-visible:border-[#064187] focus-visible:ring-2 focus-visible:ring-[#064187]/20 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {selected ? (
          <>
            <ReactCountryFlag
              countryCode={selected.iso2}
              svg
              style={{ fontSize: '21px', lineHeight: '21px' }}
              aria-label={selected.name}
            />
            <span className="flex-1 min-w-0 flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-[#111827]">{selected.name}</span>
              <span className="shrink-0 text-xs font-medium text-[#71717A] tabular-nums">+{selected.dial}</span>
            </span>
            {selected.currency && selected.currency !== 'RWF' && (
              <span className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0854AE]">
                {selected.currency}
              </span>
            )}
          </>
        ) : (
          <span className="flex-1 truncate text-sm text-[#A1A1AA]">
            {placeholder || t('booking.country', { defaultValue: 'Country' })}
          </span>
        )}
        <ChevronDown size={16} className="shrink-0 text-[#71717A]" />
      </button>

      <AnimatePresence>
        {open && typeof document !== 'undefined' && createPortal(
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[1200] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={close}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[85vh] sm:max-h-[70vh] flex flex-col overflow-hidden"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="px-5 sm:px-6 pt-5 pb-3 shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">
                      {title || t('booking.country', { defaultValue: 'Country' })}
                    </h2>
                    <p className="text-[13px] text-[#52525B] mt-0.5">
                      {t('booking.selectCountryHint', {
                        defaultValue: 'Choose your country to set the phone code and currency.',
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t('booking.close', { defaultValue: 'Close' })}
                    className="w-9 h-9 rounded-xl bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#52525B] flex items-center justify-center transition-colors cursor-pointer border-none shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="relative mt-4">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A] pointer-events-none"
                  />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('auth.searchCountry', { defaultValue: 'Search country…' })}
                    className="w-full h-12 rounded-2xl border border-[#E5E7EB] bg-white pl-10 pr-4 text-sm outline-none transition-all focus:border-[#064187] focus:ring-2 focus:ring-[#064187]/20 placeholder:text-[#A1A1AA]"
                  />
                </div>
              </div>
              <div className="min-h-0 overflow-y-auto px-2.5 sm:px-3 pb-4">
                {filtered.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[#52525B]">
                    {t('auth.noCountriesFound', { defaultValue: 'No countries found' })}
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {filtered.map((option) => {
                      const isSelected = option.iso2 === selected?.iso2;
                      return (
                        <button
                          key={option.iso2}
                          type="button"
                          onClick={() => pick(option)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer border-none ${
                            isSelected ? 'bg-[#EFF6FF]' : 'bg-transparent hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <ReactCountryFlag
                            countryCode={option.iso2}
                            svg
                            style={{ fontSize: '22px', lineHeight: '22px' }}
                            aria-label={option.name}
                          />
                          <span className="flex-1 min-w-0">
                            <span
                              className={`block truncate text-[15px] ${
                                isSelected ? 'font-bold text-[#0854AE]' : 'font-medium text-[#111827]'
                              }`}
                            >
                              {option.name}
                            </span>
                            <span className="block text-xs text-[#71717A] tabular-nums">
                              +{option.dial}
                              {option.currency ? ` · ${option.currency}` : ''}
                            </span>
                          </span>
                          {isSelected && <Check size={16} className="text-[#0854AE] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>,
          document.body,
        )}
      </AnimatePresence>
    </div>
  );
}
