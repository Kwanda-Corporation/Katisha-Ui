import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AlertCircle, ArrowLeft, ArrowRight, BadgeCheck, Banknote, Check, LogIn, UserPlus } from 'lucide-react'
import { PhoneInput, Spinner } from '../../components/ui'
import { useTranslation } from 'react-i18next'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { API_BASE } from '../../config/apiBase'
import AuthLayout from '../../components/AuthLayout'
import SEO from '../../components/seo/SEO'
import { PasswordField } from '../../components/auth/PasswordStrength'

type Path = 'new' | 'existing' | null

const MIN_PASSWORD_LENGTH = 6
const TOTAL_STEPS = 3

export default function PromoterSetup() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const toast = useToast()
  const { user, isAuthenticated, login, authFetch } = useAuth()

  const [path, setPath] = useState<Path>(null)
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [payoutMode, setPayoutMode] = useState<'same' | 'different'>('same')
  const [form, setForm] = useState({
    name: '',
    phone: '',
    payoutPhone: '',
    password: '',
    confirmPassword: '',
  })

  const isPromoter = user?.roles?.includes('promoter') ?? user?.role === 'promoter'
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  /** The API's error envelope is `{ ok, message }`, older handlers used `error`. */
  const readError = (data: any, fallback: string) =>
    data?.message || data?.error?.message || fallback

  const stepLabels = [
    t('promoter.stepBasics'),
    t('promoter.stepPayout'),
    t('promoter.stepSecurity'),
  ]

  const detailsValid = form.name.trim().length > 0 && form.phone.trim().length > 0
  const payoutValid = payoutMode === 'same' || form.payoutPhone.trim().length > 0
  const passwordsMatch = form.password === form.confirmPassword
  const passwordValid = form.password.length >= MIN_PASSWORD_LENGTH && passwordsMatch

  const canSubmit = passwordValid && acceptTerms && detailsValid && payoutValid

  /** Step changes always drop the previous server error so it cannot linger. */
  const goToStep = (next: number) => {
    setError('')
    setStep(next)
  }

  const goBackToOptions = () => {
    setPath(null)
    setStep(1)
    setError('')
  }

  const submitNewAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detailsValid) {
      setError(t('auth.allFieldsRequired'))
      goToStep(1)
      return
    }
    if (!payoutValid) {
      setError(t('auth.allFieldsRequired'))
      goToStep(2)
      return
    }
    if (!passwordsMatch) {
      setError(t('auth.passwordsDoNotMatch'))
      return
    }
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setError(t('auth.passwordMin'))
      return
    }
    if (!acceptTerms) {
      setError(t('promoter.termsSelfReferral'))
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE}/promoter/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          password: form.password,
          payoutPhone: payoutMode === 'different' ? form.payoutPhone : undefined,
          acceptTerms,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(readError(data, t('promoter.setupFailed')))
        return
      }
      const data = await res.json().catch(() => ({}))
      // The account was just created, so there is no session yet. Sign in with
      // the submitted credentials to hydrate AuthContext before navigating to
      // the dashboard, otherwise the protected route bounces back to login.
      if (data?.data?.accessToken) {
        const signedIn = await login(form.phone, form.password)
        if (!signedIn.ok) {
          setError(signedIn.error || t('auth.loginFailed'))
          return
        }
      }
      toast.success(t('promoter.applyToBecome'), t('promoter.promoterDashboard'))
      navigate('/dashboard/promoter', { replace: true })
    } catch {
      setError(t('common.networkError'))
    } finally {
      setLoading(false)
    }
  }

  const submitExistingAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (payoutMode === 'different' && !form.payoutPhone) {
      setError(t('auth.allFieldsRequired'))
      return
    }
    setLoading(true)
    setError('')
    try {
      // authFetch attaches the bearer token and transparently refreshes it.
      const data = await authFetch('/promoter/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payoutPhone: payoutMode === 'different' ? form.payoutPhone : undefined,
          acceptTerms,
        }),
      })
      if (!data?.ok) {
        setError(readError(data, t('promoter.setupFailed')))
        return
      }
      toast.success(t('promoter.applyToBecome'), t('promoter.promoterDashboard'))
      navigate('/dashboard/promoter', { replace: true })
    } catch {
      setError(t('common.networkError'))
    } finally {
      setLoading(false)
    }
  }

  const payoutField = (
    <div className="space-y-2">
      <span className="auth-label">{t('promoter.payoutNumber')}</span>
      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="radio"
            name="payout-mode"
            checked={payoutMode === 'same'}
            onChange={() => setPayoutMode('same')}
            className="mt-1"
          />
          <span className="text-sm text-[var(--text)]">{t('promoter.payoutSameAsAccount')}</span>
        </label>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="radio"
            name="payout-mode"
            checked={payoutMode === 'different'}
            onChange={() => setPayoutMode('different')}
            className="mt-1"
          />
          <span className="text-sm text-[var(--text)]">{t('promoter.payoutDifferent')}</span>
        </label>
      </div>
      <p className="text-xs text-[var(--text-muted)]">{t('promoter.payoutHint')}</p>
      {payoutMode === 'different' && (
        <PhoneInput
          value={form.payoutPhone}
          onChange={(v) => setForm((f) => ({ ...f, payoutPhone: v }))}
          placeholder="7XX XXX XXX"
          size="lg"
          noResultsLabel={t('auth.noCountriesFound')}
        />
      )}
    </div>
  )

  const terms = (
    <label className="flex items-start gap-2.5 cursor-pointer">
      <input
        type="checkbox"
        checked={acceptTerms}
        onChange={(e) => setAcceptTerms(e.target.checked)}
        className="mt-0.5"
      />
      <span className="text-xs text-[var(--text-sub)] leading-relaxed">
        {t('promoter.termsSelfReferral')}
      </span>
    </label>
  )

  const errorBox = error && (
    <div className="auth-alert">
      <AlertCircle size={15} />
      <p>{error}</p>
    </div>
  )

  const stepIndicator = (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold text-[var(--text)]">{stepLabels[step - 1]}</p>
        <p className="text-xs text-[var(--text-muted)]">
          {t('promoter.stepOf', { current: step, total: TOTAL_STEPS })}
        </p>
      </div>
      <ol className="flex items-center gap-1.5" aria-hidden>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <li
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
              i + 1 <= step ? 'bg-[var(--blue)]' : 'bg-[var(--auth-border)]'
            }`}
          />
        ))}
      </ol>
    </div>
  )

  const confirmedMatch = form.confirmPassword.length > 0 && passwordsMatch && (
    <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
      <Check size={13} className="text-[var(--blue)]" />
      {t('auth.passwordsMatch')}
    </p>
  )

  /* Already a promoter: nothing to do, send them to the dashboard. */
  if (isAuthenticated && isPromoter) {
    return (
      <AuthLayout headline={t('promoter.alreadyPromoter')}>
        <SEO title={t('promoter.setup')} noindex />
        <div className="text-center animate-in space-y-5">
          <div className="w-14 h-14 rounded-full bg-[var(--blue-bg)] flex items-center justify-center mx-auto">
            <BadgeCheck size={28} color="var(--blue)" />
          </div>
          <Link to="/dashboard/promoter" className="auth-primary !no-underline">
            {t('promoter.goToDashboard')}
          </Link>
        </div>
      </AuthLayout>
    )
  }

  /* Signed in without the role: apply to the existing account. */
  if (isAuthenticated && path === null) {
    return (
      <AuthLayout
        headline={t('promoter.applyToBecome')}
        subline={t('promoter.applyDescription')}
      >
        <SEO title={t('promoter.applyToBecome')} noindex />
        <form onSubmit={submitExistingAccount} className="space-y-4 animate-in">
          {payoutField}
          {terms}
          {errorBox}
          <button type="submit" className="auth-primary" disabled={loading || !acceptTerms}>
            {loading ? <Spinner size={16} /> : <ArrowRight size={16} />}
            {t('promoter.continueWithAccount')}
          </button>
        </form>
      </AuthLayout>
    )
  }

  /* Signed in and the user explicitly chose the new-account path. */
  if (isAuthenticated && path === 'new') {
    return (
      <AuthLayout headline={t('promoter.applyToBecome')} subline={t('promoter.newAccountDesc')}>
        <SEO title={t('promoter.newAccount')} noindex />
        <form onSubmit={submitExistingAccount} className="space-y-4 animate-in">
          {payoutField}
          {terms}
          {errorBox}
          <button type="submit" className="auth-primary" disabled={loading || !acceptTerms}>
            {loading ? <Spinner size={16} /> : <ArrowRight size={16} />}
            {t('promoter.continueWithAccount')}
          </button>
          <p className="auth-hint">
            <button type="button" className="auth-link bg-transparent border-none p-0 cursor-pointer" onClick={goBackToOptions}>
              {t('common.back')}
            </button>
          </p>
        </form>
      </AuthLayout>
    )
  }

  /* Anonymous visitor: choose a starting path. */
  if (path === null) {
    return (
      <AuthLayout
        headline={t('promoter.earnFromKatisha')}
        subline={t('promoter.choosePath')}
      >
        <SEO title={t('promoter.setup')} noindex />
        <div className="space-y-3 animate-in">
          <button
            type="button"
            onClick={() => setPath('existing')}
            className="w-full text-left p-4 rounded-[var(--auth-radius)] border border-[var(--auth-border)] bg-[var(--auth-field)] hover:bg-[#FBFAF8] transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <LogIn size={18} className="text-[var(--text-sub)] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text)]">{t('promoter.existingAccount')}</p>
                <p className="text-xs text-[var(--text-sub)] mt-1 leading-relaxed">
                  {t('promoter.existingAccountDesc')}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-2">{t('promoter.promoterCodeHint')}</p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPath('new')}
            className="w-full text-left p-4 rounded-[var(--auth-radius)] border border-[var(--auth-border)] bg-[var(--auth-field)] hover:bg-[#FBFAF8] transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <UserPlus size={18} className="text-[var(--text-sub)] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text)]">{t('promoter.newAccount')}</p>
                <p className="text-xs text-[var(--text-sub)] mt-1 leading-relaxed">
                  {t('promoter.newAccountDesc')}
                </p>
              </div>
            </div>
          </button>
        </div>
      </AuthLayout>
    )
  }

  if (path === 'existing') {
    return (
      <AuthLayout
        headline={t('promoter.signInToContinue')}
        subline={t('promoter.existingAccountDesc')}
      >
        <SEO title={t('promoter.signInToContinue')} noindex />
        <div className="space-y-4 animate-in">
          <div className="p-4 rounded-[var(--auth-radius)] border border-[var(--auth-border)] bg-[var(--auth-field)]">
            <p className="text-sm font-semibold text-[var(--text)] flex items-center gap-2">
              <LogIn size={16} /> {t('auth.signIn')}
            </p>
            <p className="text-xs text-[var(--text-sub)] mt-1">{t('promoter.promoterCodeHint')}</p>
            <Link to="/login" state={{ from: '/dashboard/promoter/setup' }} className="auth-primary !no-underline mt-4">
              {t('auth.signIn')}
            </Link>
          </div>
          <p className="auth-hint">
            <button type="button" className="auth-link bg-transparent border-none p-0 cursor-pointer" onClick={goBackToOptions}>
              {t('common.back')}
            </button>
          </p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      headline={t('promoter.newAccount')}
      subline={t('promoter.newAccountDesc')}
    >
      <SEO title={t('promoter.newAccount')} noindex />
      <form onSubmit={submitNewAccount} className="space-y-5 animate-in">
        {stepIndicator}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="auth-label" htmlFor="promoter-name">{t('auth.name')}</label>
              <input
                id="promoter-name"
                type="text"
                value={form.name}
                onChange={set('name')}
                autoComplete="name"
                className="auth-input"
              />
            </div>
            <div>
              <label className="auth-label" htmlFor="promoter-phone">{t('auth.phone')}</label>
              <PhoneInput
                id="promoter-phone"
                value={form.phone}
                onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
                required
                size="lg"
                noResultsLabel={t('auth.noCountriesFound')}
              />
            </div>
            {errorBox}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                className="auth-primary"
                disabled={!detailsValid}
                onClick={() => goToStep(2)}
              >
                {t('common.next')}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            {payoutField}
            {errorBox}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                className="auth-secondary !w-auto px-5"
                onClick={() => goToStep(1)}
              >
                <ArrowLeft size={16} />
                {t('common.back')}
              </button>
              <button
                type="button"
                className="auth-primary !w-auto px-5"
                disabled={!payoutValid}
                onClick={() => goToStep(3)}
              >
                {t('common.next')}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <PasswordField
                id="promoter-password"
                label={t('auth.password')}
                placeholder={t('auth.passwordMin')}
                value={form.password}
                onChange={(v) => setForm((f) => ({ ...f, password: v }))}
                showPassword={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <PasswordField
                id="promoter-confirm-password"
                label={t('auth.confirmPassword')}
                placeholder={t('auth.confirmPassword')}
                value={form.confirmPassword}
                onChange={(v) => setForm((f) => ({ ...f, confirmPassword: v }))}
                showPassword={showConfirmPassword}
                onToggle={() => setShowConfirmPassword((v) => !v)}
                autoComplete="new-password"
              />
              {confirmedMatch}
            </div>

            <div className="space-y-2 pt-1">
              <p className="auth-label !mb-0">{t('promoter.finalAgreements')}</p>
              {terms}
            </div>

            {errorBox}

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                className="auth-secondary !w-auto px-5"
                onClick={() => goToStep(2)}
              >
                <ArrowLeft size={16} />
                {t('common.back')}
              </button>
              <button
                type="submit"
                className="auth-primary !w-auto px-5"
                disabled={loading || !canSubmit}
              >
                {loading ? <Spinner size={16} /> : <Banknote size={16} />}
                {t('promoter.finishSetup')}
              </button>
            </div>
          </div>
        )}

        <p className="auth-hint">
          <button type="button" className="auth-link bg-transparent border-none p-0 cursor-pointer" onClick={goBackToOptions}>
            {t('common.backToOptions')}
          </button>
        </p>
      </form>
    </AuthLayout>
  )
}
