import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Check } from 'lucide-react'
import SEO from '../../components/seo/SEO'
import HomeSeoContent from '../../components/seo/HomeSeoContent'
import { useAuth } from '../../contexts/AuthContext'
import ReactCountryFlag from 'react-country-flag'
import { SCRIPT_FONT, Sparkles, SquigglyUnderline } from '../../components/website/HandDrawn'
import PlayStoreButton from '../../components/website/PlayStoreButton'
import { isMobileDevice, isIOSDevice } from '../../utils/device'

const ROLE_HOME: Record<string, string> = {
  system_admin: '/dashboard/overview-admin',
  agency_admin: '/dashboard/overview',
  agent: '/login',
  pickup_agent: '/login',
  user: '/book',
};

const LANGUAGES = [
  { code: 'en', label: 'English', countryCode: 'GB' },
  { code: 'kin', label: 'Kinyarwanda', countryCode: 'RW' },
  { code: 'sw', label: 'Kiswahili', countryCode: 'TZ' },
  { code: 'fr', label: 'Français', countryCode: 'FR' },
]

function TypewriterText({ text, delay = 40 }: { text: string; delay?: number }) {
  const [displayed, setDisplayed] = useState('')

  useEffect(() => {
    setDisplayed('')
    let i = 0
    const timer = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) clearInterval(timer)
    }, delay)
    return () => clearInterval(timer)
  }, [text, delay])

  return (
    <>
      {displayed}
      <span style={{ opacity: displayed.length < text.length ? 1 : 0 }} className="animate-pulse">|</span>
    </>
  )
}

export default function Onboarding() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  // Android mobile visitors get a second step offering the Play Store app;
  // desktop and iOS visitors (iOS app not released yet) go straight to booking.
  const [step, setStep] = useState<'language' | 'app'>('language')
  const showAppStep = () => isMobileDevice() && !isIOSDevice()

  useEffect(() => {
    if (isAuthenticated && user) {
      const dest = ROLE_HOME[user.role] || '/book'
      navigate(dest, { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  // If the viewport grows to desktop while the app step is open, skip it.
  useEffect(() => {
    if (step === 'app' && !showAppStep()) navigate('/book', { replace: true })
  }, [step, navigate])

  const handleLanguageSelect = (code: string) => {
    i18n.changeLanguage(code)
    localStorage.setItem('vdk_lang', code)
    if (showAppStep()) {
      setStep('app')
    } else {
      navigate('/book')
    }
  }

  const continueToBooking = () => navigate('/book')

  const appPerks = [
    t('onboarding.appPerk1'),
    t('onboarding.appPerk2'),
    t('onboarding.appPerk3'),
  ]

  return (
    <div className="booking-ui min-h-screen bg-white flex flex-col">
      <SEO
        title="Rwanda & East Africa Bus Tickets"
        description="Book bus tickets online in Rwanda and across East Africa at RURA-approved prices. Compare routes from Kigali to Kampala, Nairobi, Dar es Salaam, Mwanza, Lubumbashi & more, choose your seat, and pay with MTN Mobile Money, Airtel Money or M-Pesa. Instant e-tickets and live journey tracking with Jaguar Express, Simba Coaches, Trinity Express and Taqwa Classic Coaches."
        keywords="bus tickets Rwanda, Rwanda bus tickets, East Africa bus tickets, bus ticket booking Rwanda, book bus tickets Rwanda, online bus booking Rwanda, Kigali bus tickets, Kigali to Kampala bus, Kigali to Nairobi bus, Kigali to Dar es Salaam bus, Kigali to Mwanza bus, Kigali to Lubumbashi bus, cross-border bus Rwanda, RURA approved bus prices, Katisha bus booking, MTN Mobile Money bus payment, Airtel Money bus payment, M-Pesa bus payment, Jaguar Express, Simba Coaches, Trinity Express, Taqwa Classic Coaches"
        canonical="/"
      />
      {/* Centered content */}
      <div className="flex items-center justify-center px-6 py-16 min-h-screen">
        <div className="w-full max-w-[440px]">
          <AnimatePresence mode="wait">
            {step === 'language' ? (
              <motion.div
                key="lang-step"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="relative text-center mb-8">
                  <Sparkles className="pointer-events-none absolute -top-10 right-2 h-10 w-24 text-[var(--blue)]/50" />
                  <h2 className="font-[var(--font-body)] text-[1.75rem] font-semibold text-[var(--text)]">
                    <TypewriterText text={t('onboarding.chooseLanguage')} />
                  </h2>
                  <div className="mt-1 inline-block">
                    <span className="text-xl text-[var(--blue)]" style={{ fontFamily: SCRIPT_FONT, fontWeight: 600 }}>
                      {t('onboarding.selectLanguageScript') || 'welcome aboard!'}
                    </span>
                    <SquigglyUnderline className="mx-auto mt-0.5 h-2.5 w-40 text-[var(--blue)]/60" />
                  </div>
                  <p className="font-[var(--font-body)] text-sm text-[var(--text-sub)] mt-2">{t('onboarding.selectLanguage')}</p>
                </div>
                <div className="space-y-3">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageSelect(lang.code)}
                      className="w-full flex items-center gap-4 p-4 rounded-xl border border-[var(--border)] bg-white hover:border-[var(--blue)] text-left transition-all cursor-pointer font-inherit"
                    >
                      <ReactCountryFlag
                        countryCode={lang.countryCode}
                        svg
                        style={{ fontSize: '28px', lineHeight: '28px' }}
                      />
                      <span className="font-[var(--font-body)] text-base font-semibold text-[var(--text)]">{lang.label}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="app-step"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="mb-7">
                  <h2 className="font-[var(--font-body)] text-[1.5rem] font-semibold text-[var(--text)]">
                    {t('onboarding.downloadAppTitle')}
                  </h2>
                  <p className="font-[var(--font-body)] text-sm text-[var(--text-sub)] mt-2">{t('onboarding.downloadAppDesc')}</p>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-white p-5 space-y-3.5">
                  {appPerks.map((perk, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--blue)] text-white">
                        <Check size={14} strokeWidth={3} />
                      </span>
                      <p className="font-[var(--font-body)] text-sm font-medium leading-relaxed text-[var(--text)]">{perk}</p>
                    </div>
                  ))}
                </div>

                <PlayStoreButton
                  size="lg"
                  variant="dark"
                  label={t('onboarding.downloadAppCta')}
                  className="mt-5 w-full"
                />
                <button
                  type="button"
                  onClick={continueToBooking}
                  className="mt-3 w-full h-11 rounded-xl border border-[var(--border)] bg-white text-sm font-semibold text-[var(--text)] hover:border-[var(--blue)] hover:text-[var(--blue)] transition-colors cursor-pointer"
                >
                  {t('onboarding.continueOnWeb')}
                </button>
                <button
                  type="button"
                  onClick={() => setStep('language')}
                  className="mx-auto mt-4 flex items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--blue)] transition-colors cursor-pointer bg-transparent border-none"
                >
                  <ArrowLeft size={14} /> {t('onboarding.changeLanguage')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Visible landing content: describes the bus-booking service for both
          users and search engines, rendered below the language picker. */}
      <HomeSeoContent />
    </div>
  )
}
