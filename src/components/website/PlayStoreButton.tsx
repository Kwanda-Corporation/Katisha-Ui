import { FaGooglePlay } from 'react-icons/fa6';
import { useTranslation } from 'react-i18next';
import { PLAY_STORE_URL } from '../../config/appLinks';

type Variant = 'solid' | 'outline' | 'dark';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  solid:
    'bg-[var(--blue)] text-white hover:bg-[var(--blue-dark)] shadow-[0_8px_20px_-10px_rgba(8,84,174,0.75)]',
  outline:
    'border border-[var(--border)] bg-white text-[var(--text)] hover:border-[var(--blue)] hover:text-[var(--blue)]',
  dark:
    'bg-zinc-900 text-white hover:bg-zinc-800 shadow-[0_16px_32px_-16px_rgba(0,0,0,0.6)]',
};

const SIZES: Record<Size, { button: string; icon: number }> = {
  sm: { button: 'h-9 px-3.5 text-[13px]', icon: 13 },
  md: { button: 'h-11 px-5 text-sm', icon: 15 },
  lg: { button: 'h-12 px-6 text-sm', icon: 16 },
};

interface PlayStoreButtonProps {
  variant?: Variant;
  size?: Size;
  iconOnly?: boolean;
  label?: string;
  className?: string;
}

/** Pill-shaped link to the Katisha listing on Google Play. */
export default function PlayStoreButton({
  variant = 'solid',
  size = 'sm',
  iconOnly = false,
  label,
  className = '',
}: PlayStoreButtonProps) {
  const { t } = useTranslation();
  const sizing = SIZES[size];

  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('nav.downloadOnPlayStore')}
      title={t('nav.downloadOnPlayStore')}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold no-underline transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)] focus-visible:ring-offset-2 ${
        iconOnly ? 'h-9 w-9' : sizing.button
      } ${VARIANTS[variant]} ${className}`}
    >
      <FaGooglePlay size={iconOnly ? 14 : sizing.icon} aria-hidden="true" />
      {!iconOnly && <span>{label ?? t('nav.getTheApp')}</span>}
    </a>
  );
}
