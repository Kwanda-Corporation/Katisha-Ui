import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Handshake,
} from 'lucide-react'
import { AnimatePresence, motion, type Transition } from 'framer-motion'
import { useGoogleLogin } from '@react-oauth/google'
import { Spinner } from '../../components/ui'
import { useAuth } from '../../contexts/AuthContext'
import { useTranslation } from 'react-i18next'
import { useToast } from '../../components/ui/Toast'
import AuthLayout from '../../components/AuthLayout'
import SEO from '../../components/seo/SEO'
import GoogleProfileCompletion from '../../components/GoogleProfileCompletion'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

type Step = 'identifier' | 'password'

const STEP_TRANSITION: Transition = { duration: 0.24, ease: [0.22, 1, 0.36, 1] }

/**
 * Accepts the three identifiers the API resolves: e-mail, phone (any spelling)
 * and username. A light format check keeps the Continue button disabled for
 * obviously incomplete input without blocking legacy username sign-ins.
 */
function isValidIdentifier(raw: string): boolean {
  const value = raw.trim()
  if (!value) return false
  if (value.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
  if (/^[+\d\s()-]+$/.test(value)) {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 9 && digits.length <= 15
  }
  return true
}

export default function Login() {
  const { t } = useTranslation()
  const { login, googleLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  // Where to return after signing in. Set by flows that need auth first
  // (e.g. "Earn from Katisha" → promoter setup).
  const redirectTo = (location.state as { from?: string } | null)?.from

  const [step, setStep] = useState<Step>('identifier')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [shaking, setShaking] = useState(false)
  const [showProfileComplete, setShowProfileComplete] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  const identifierValid = isValidIdentifier(identifier)

  const triggerShake = () => {
    // Only the joined identifier/password container shakes; step-one errors
    // are shown inline without motion.
    if (step !== 'password') return
    setShaking(false)
    // Re-add on the next frame so a repeated error restarts the animation.
    requestAnimationFrame(() => setShaking(true))
  }

  const showError = (message: string) => {
    setError(message)
    triggerShake()
  }

  const handleIdentifierContinue = (e: FormEvent) => {
    e.preventDefault()
    if (!identifierValid) {
      showError(t('auth.invalidIdentifier'))
      return
    }
    setError('')
    setStep('password')
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!password) {
      showError(t('auth.allFieldsRequired'))
      return
    }
    setLoading(true)
    setError('')
    const result = await login(identifier.trim(), password)
    setLoading(false)
    if (!result.ok) {
      const msg = result.error || t('auth.loginFailed')
      showError(msg)
      toast.error(t('auth.signIn'), msg)
      return
    }
    toast.success(t('auth.signIn'), t('auth.signInDesc'))
    navigate(redirectTo || '/')
  }

  const handleGoogleToken = async (accessToken: string) => {
    if (!accessToken) return
    setError('')
    setLoading(true)
    const result = await googleLogin(accessToken)
    setLoading(false)
    if (!result.ok) {
      const msg = result.error || t('auth.googleSignInFailed')
      showError(msg)
      toast.error(t('auth.signIn'), msg)
      return
    }
    if (result.needsProfile) {
      setShowProfileComplete(true)
      return
    }
    toast.success(t('auth.signIn'), t('auth.signInDesc'))
    navigate(redirectTo || '/')
  }

  const handleProfileComplete = () => {
    setShowProfileComplete(false)
    toast.success(t('auth.signIn'), t('auth.signInDesc'))
    if (redirectTo) navigate(redirectTo)
  }

  const editIdentifier = () => {
    setStep('identifier')
    setPassword('')
    setShowPassword(false)
    setError('')
    setShaking(false)
  }

  return (
    <>
      <AuthLayout headline={t('auth.signInToKatisha')}>
        <SEO title={t('auth.signIn')} noindex />

        <AnimatePresence mode="wait" initial={false}>
          {step === 'identifier' ? (
            <motion.div
              key="identifier"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={STEP_TRANSITION}
            >
              <form onSubmit={handleIdentifierContinue} noValidate>
                <label htmlFor="login-identifier" className="sr-only">
                  {t('auth.identifier')}
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder={t('auth.identifierPlaceholder')}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'login-identifier-error' : undefined}
                  className="auth-field-lg"
                  autoFocus
                />

                {error && (
                  <p id="login-identifier-error" role="alert" className="auth-inline-error">
                    <AlertCircle size={15} aria-hidden="true" />
                    {error}
                  </p>
                )}

                <div className="mt-3.5">
                  <Link to="/register" className="auth-accent-link">
                    {t('auth.createYourAccount')}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-7 flex items-start gap-3.5">
                  <Handshake
                    size={26}
                    strokeWidth={1.7}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[var(--blue)]"
                  />
                  <p className="text-[0.975rem] leading-relaxed text-[var(--text)]">
                    {t('auth.accountInfo')}{' '}
                    <Link
                      to="/privacy"
                      className="font-semibold text-[var(--blue)] underline-offset-2 hover:text-[var(--blue-dark)] hover:underline"
                    >
                      {t('auth.seeHowDataManaged')}
                    </Link>
                  </p>
                </div>

                <div
                  className={`mt-8 ${
                    GOOGLE_CLIENT_ID ? 'grid grid-cols-2 gap-3' : ''
                  }`}
                >
                  <button
                    type="submit"
                    className="auth-btn-lg auth-btn-primary w-full"
                    disabled={!identifierValid || loading}
                  >
                    {t('auth.continue')}
                  </button>

                  {GOOGLE_CLIENT_ID && (
                    <div className="min-w-0">
                      <GoogleSignInButton
                        label={t('auth.continueWithGoogle')}
                        shortLabel={t('auth.google')}
                        disabled={loading}
                        onToken={handleGoogleToken}
                        onError={() => showError(t('auth.googleSignInFailed'))}
                      />
                      <p className="auth-method-caption">{t('auth.googleCaption')}</p>
                    </div>
                  )}
                </div>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="password"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={STEP_TRANSITION}
              onAnimationComplete={() => passwordRef.current?.focus()}
            >
              <form onSubmit={handleLogin} noValidate>
                <div
                  className={`auth-joined ${shaking ? 'auth-shake' : ''}`}
                  onAnimationEnd={() => setShaking(false)}
                >
                  <button
                    type="button"
                    onClick={editIdentifier}
                    className="auth-joined-identifier"
                    aria-label={`${t('auth.identifier')}: ${identifier.trim()}. ${t('auth.changeIdentifier')}`}
                  >
                    <span className="auth-floating-label">{t('auth.identifier')}</span>
                    <span className="auth-identifier-value">{identifier.trim()}</span>
                  </button>

                  <div className="auth-joined-password">
                    <label htmlFor="login-password" className="sr-only">
                      {t('auth.password')}
                    </label>
                    <input
                      ref={passwordRef}
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        if (error) setError('')
                      }}
                      placeholder={t('auth.passwordPlaceholder')}
                      autoComplete="current-password"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'login-error' : undefined}
                      className="auth-joined-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="auth-reveal"
                      aria-label={
                        showPassword ? t('auth.hidePassword') : t('auth.showPassword')
                      }
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p id="login-error" role="alert" className="auth-inline-error">
                    <AlertCircle size={15} aria-hidden="true" />
                    {error}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between gap-4">
                  <label className="auth-check">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <span className="auth-check-box" aria-hidden="true">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    <span>{t('auth.rememberMe')}</span>
                  </label>

                  <Link to="/forgot-password" className="auth-accent-link shrink-0">
                    {t('auth.forgotPasswordLink')}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-32 sm:mt-44">
                  <button
                    type="submit"
                    className="auth-btn-lg auth-btn-primary w-full"
                    disabled={!password || loading}
                  >
                    {loading && <Spinner size={16} />}
                    {t('auth.signIn')}
                  </button>
                </div>

                <div className="mt-6 text-center">
                  <button type="button" onClick={editIdentifier} className="auth-back-link">
                    <ArrowLeft size={14} aria-hidden="true" />
                    {t('auth.changeIdentifier')}
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </AuthLayout>

      {showProfileComplete && <GoogleProfileCompletion onComplete={handleProfileComplete} />}
    </>
  )
}

/** The four-colour Google "G" mark. */
function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/**
 * Custom "Continue with Google" button backed by the OAuth popup flow. Using
 * `useGoogleLogin` keeps Google's cross-origin iframe button out of the page, so
 * there is no invalid-width render, no duplicate `initialize()` warning and no
 * saved-account pre-selection. It hands the returned access token up to the
 * caller, which exchanges it for a Katisha session.
 */
function GoogleSignInButton({
  label,
  shortLabel,
  disabled,
  onToken,
  onError,
}: {
  label: string
  shortLabel: string
  disabled?: boolean
  onToken: (accessToken: string) => void
  onError: () => void
}) {
  const login = useGoogleLogin({
    scope: 'openid email profile',
    onSuccess: (tokenResponse) => {
      const token = tokenResponse?.access_token
      if (token) onToken(token)
      else onError()
    },
    onError,
    onNonOAuthError: onError,
  })

  return (
    <button
      type="button"
      className="auth-btn-lg auth-btn-dark w-full !px-3"
      onClick={() => login()}
      disabled={disabled}
    >
      <GoogleGlyph />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{shortLabel}</span>
    </button>
  )
}
