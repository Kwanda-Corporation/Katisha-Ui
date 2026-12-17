import { useTranslation } from 'react-i18next';
import { AlertCircle, Banknote, Check, Loader, Smartphone, User, X } from 'lucide-react';
import { ModalFrame, MODAL_VIEWPORT_HEIGHT } from './PaymentModal';
import CountryCodePicker, { type CountryPickerOption } from './CountryCodePicker';

interface CashPaymentModalProps {
  open: boolean;
  onClose: () => void;
  phoneValue: string;
  onPhoneChange: (value: string) => void;
  phoneError?: string;
  showGuestName?: boolean;
  guestName?: string;
  onGuestNameChange?: (value: string) => void;
  guestNameError?: string;
  total: number;
  submitting?: boolean;
  onSubmit: () => void;
  submitError?: string;
  /** Selected phone country (ISO2) and all dialling-code options. */
  country?: string;
  countryOptions?: CountryPickerOption[];
  onCountryChange?: (option: CountryPickerOption) => void;
}

export default function CashPaymentModal({
  open,
  onClose,
  phoneValue,
  onPhoneChange,
  phoneError,
  showGuestName = false,
  guestName = '',
  onGuestNameChange,
  guestNameError,
  total,
  submitting = false,
  onSubmit,
  submitError,
  country,
  countryOptions = [],
  onCountryChange,
}: CashPaymentModalProps) {
  const { t } = useTranslation();
  const currency = t('booking.currency');
  const selectedCountry = countryOptions.find((option) => option.iso2 === country);
  const phonePlaceholder = selectedCountry && selectedCountry.dial !== '250'
    ? t('booking.phonePlaceholder', { defaultValue: '7XX XXX XXX' })
    : t('booking.payPhonePlaceholder', { defaultValue: '7XX XXX XXX' });

  return (
    <ModalFrame
      sheet
      open={open}
      onClose={onClose}
      labelledBy="cash-payment-modal-title"
      maxWidth={900}
      height={MODAL_VIEWPORT_HEIGHT}
    >
      <div className="relative flex flex-col md:flex-row flex-1 min-h-0">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('booking.close', { defaultValue: 'Close' })}
          className="absolute top-2 right-4 text-red-500 sm:top-3.5 sm:right-4 z-10 w-8 h-8 rounded-full bg-zinc-300/30 backdrop-blur-2xl shadow-[0_2px_10px_-2px_rgba(220,38,38,0.45)] flex items-center justify-center transition-colors duration-200 cursor-pointer border-none hover:bg-[#B91C1C]"
        >
          <X size={16} />
        </button>

        {/* Sidebar (desktop) */}
        <div className="hidden md:flex w-[210px] shrink-0 flex-col bg-zinc-50 px-4 py-6 overflow-y-auto">
          <h4 className="text-base font-bold text-[#111827] px-1 mb-3">
            {t('booking.paymentMethod', { defaultValue: 'Payment method' })}
          </h4>
          <div className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white shadow-[0_2px_10px_-4px_rgba(15,23,42,0.18)]">
            <span className="w-8 h-8 rounded-full bg-[#F0FDF4] flex items-center justify-center shrink-0">
              <Banknote size={16} className="text-green-600" />
            </span>
            <span className="flex-1 min-w-0 text-sm font-bold text-[#111827]">
              {t('booking.payCashAtStation', { defaultValue: 'Pay cash at the bus station' })}
            </span>
            <Check size={16} className="text-[#0854AE] shrink-0" />
          </div>
          <div className="rounded-2xl px-3.5 py-3 mt-20">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#52525B] mb-0.5">
              {t('booking.amountToPay', { defaultValue: 'Amount to pay' })}
            </p>
            <p className="text-lg font-extrabold text-zinc-900 tabular-nums">
              {total.toLocaleString()} <span className="font-extrabold uppercase tracking-wider text-green-600">{currency}</span>
            </p>
          </div>
        </div>

        {/* Mobile selected-method strip */}
        <div className="md:hidden shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#E5E7EB] bg-[#F6F7F9]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[11px] font-semibold text-[#52525B] shrink-0">
              {t('booking.paymentMethod', { defaultValue: 'Payment method' })}
            </span>
            <span className="w-8 h-8 rounded-full bg-[#F0FDF4] ring-2 ring-[#0854AE] ring-offset-1 ring-offset-[#F6F7F9] flex items-center justify-center shrink-0">
              <Banknote size={16} className="text-green-600" />
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[#111827] text-right leading-tight max-w-[55%]">
            {t('booking.payCashAtStation', { defaultValue: 'Pay cash at the bus station' })}
          </span>
        </div>

        {/* Main panel */}
        <div className="flex-1 min-w-0 flex flex-col overflow-y-auto">
          <div className="px-5 pt-4 sm:px-7 sm:pt-5 pb-3 border-b border-[#E5E7EB]">
            <h4 id="cash-payment-modal-title" className="min-w-0 pr-9 text-[15px] font-bold leading-tight text-[#111827]">
              {t('booking.payCashAtStation', { defaultValue: 'Pay cash at the bus station' })}
            </h4>
          </div>

          <div className="px-5 pt-4 sm:px-7 pb-4 space-y-3">
            {showGuestName && (
              <div className="space-y-2">
                <label htmlFor="cash-guest-name" className="block text-sm font-semibold text-[#111827]">
                  {t('booking.fullName', { defaultValue: 'Full Name' })}
                </label>
                <div className="relative">
                  <User size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#71717A] pointer-events-none" />
                  <input
                    id="cash-guest-name"
                    autoComplete="name"
                    value={guestName}
                    onChange={e => onGuestNameChange?.(e.target.value)}
                    placeholder={t('booking.guestNamePlaceholder', { defaultValue: 'Enter your full name' })}
                    aria-invalid={!!guestNameError}
                    className={`w-full h-12 sm:h-14 rounded-2xl border bg-white pl-11 pr-4 text-sm outline-none placeholder:text-[#A1A1AA] transition-all duration-200 ${
                      guestNameError
                        ? 'border-[#FCA5A5] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/20'
                        : 'border-[#E5E7EB] focus:border-[#064187] focus:ring-2 focus:ring-[#064187]/20'
                    }`}
                  />
                </div>
                {guestNameError && <p className="text-xs text-[#DC2626]">{guestNameError}</p>}
              </div>
            )}

            <div className="space-y-2">
              {countryOptions.length > 0 && onCountryChange && (
                <CountryCodePicker
                  id="cash-country"
                  label={t('booking.country', { defaultValue: 'Country' })}
                  value={country || selectedCountry?.iso2 || ''}
                  options={countryOptions}
                  onChange={onCountryChange}
                  title={t('booking.selectCountry', { defaultValue: 'Select country' })}
                  className="mb-1"
                />
              )}
              <label htmlFor="cash-contact-phone" className="block text-sm font-semibold text-[#111827]">
                {t('booking.contactPhone', { defaultValue: 'Phone number' })}
              </label>
              <div className="relative">
                <Smartphone size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#71717A] pointer-events-none" />
                <input
                  id="cash-contact-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phoneValue}
                  onChange={e => onPhoneChange(e.target.value)}
                  placeholder={phonePlaceholder}
                  aria-invalid={!!phoneError}
                  maxLength={12}
                  className={`w-full h-12 sm:h-14 rounded-2xl border bg-white pl-11 pr-4 text-base outline-none placeholder:text-[#A1A1AA] transition-all duration-200 ${
                    phoneError
                      ? 'border-[#FCA5A5] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/20'
                      : 'border-[#E5E7EB] focus:border-[#064187] focus:ring-2 focus:ring-[#064187]/20'
                  }`}
                />
              </div>
              {phoneError && <p className="text-xs text-[#DC2626]">{phoneError}</p>}
              <p className="text-xs text-[#52525B] leading-relaxed">
                {t('booking.cashContactDesc', {
                  defaultValue: 'We will use this number to contact you about your booking.',
                })}
              </p>
            </div>

            {submitError && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl" style={{ background: '#FEF2F2', border: '1px solid #FCA5A5' }}>
                <AlertCircle size={16} className="text-[#DC2626] mt-0.5 shrink-0" />
                <p className="text-[13px] font-medium text-[#B91C1C]">{submitError}</p>
              </div>
            )}
          </div>

          {/* Bottom confirm bar */}
          <div className="shrink-0 px-5 pt-3 pb-4 sm:px-7 sm:pt-4 sm:pb-5 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting}
              className="w-full h-12 sm:h-14 rounded-2xl bg-[var(--green-cta)] hover:bg-[var(--green-cta-hover)] active:bg-[var(--green-cta-active)] text-[var(--green-ink)] text-sm font-bold shadow-[0_10px_24px_-10px_rgba(116,226,76,0.9)] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader size={16} className="animate-spin" />
                  {t('booking.booking')}...
                </>
              ) : (
                t('booking.confirmBooking', { defaultValue: 'Confirm booking' })
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
