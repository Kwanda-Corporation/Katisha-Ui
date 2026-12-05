import type { ReactNode } from 'react'
import { Link } from 'react-router'
import LanguageMenu from './LanguageSwitcher'
import Logo from './ui/Logo'

interface AuthLayoutProps {
  children: ReactNode
  /** Page title rendered centred near the top of the column. */
  headline?: string
  subline?: string
  footer?: ReactNode
}

/**
 * Single-column auth shell: white canvas, brand mark in the top-left, a quiet
 * language switcher in the top-right, one narrow centred column and a pinned
 * legal footer. Kept deliberately sparse so the form reads as a focused page.
 */
export default function AuthLayout({ children, headline, subline, footer }: AuthLayoutProps) {
  const year = new Date().getFullYear()

  return (
    <div className="min-h-screen flex flex-col bg-[var(--auth-canvas)]">
      <header className="w-full px-5 sm:px-8 py-4 sm:py-5 flex items-center justify-between">
        <Link to="/" aria-label="Katisha" className="opacity-90 hover:opacity-100 transition-opacity">
          <Logo />
        </Link>
        <LanguageMenu />
      </header>

      <main className="flex-1 w-full px-5 sm:px-6">
        <div className="mx-auto w-full max-w-[460px] min-w-0 pt-6 sm:pt-10 pb-16 sm:pb-24">
          {(headline || subline) && (
            <header className="text-center mb-8 sm:mb-10">
              {headline && <h1 className="auth-page-title">{headline}</h1>}
              {subline && <p className="auth-page-subtitle">{subline}</p>}
            </header>
          )}
          {children}
          {footer && <div className="mt-7">{footer}</div>}
        </div>
      </main>

      <footer className="auth-site-footer">
        <div className="auth-site-footer-inner">
          <p>Copyright &copy; {year} Katisha. All rights reserved.</p>
          <nav className="auth-site-footer-links" aria-label="Legal">
            <Link to="/privacy">Privacy Policy</Link>
            <span aria-hidden="true" className="auth-site-footer-divider" />
            <Link to="/terms">Terms of Use</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
