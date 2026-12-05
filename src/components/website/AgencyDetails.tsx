import { Crown, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amenityDef } from '../../config/agencyAmenities';

interface AgencyRatingProps {
  rating?: number;
  reviewCount?: number;
  size?: number;
  className?: string;
}

/**
 * Curated star rating shown on agency cards. Renders nothing when the admin
 * has not set a rating yet, so unrated agencies keep their old compact look.
 */
export function AgencyRating({ rating = 0, reviewCount = 0, size = 13, className = '' }: AgencyRatingProps) {
  const { t } = useTranslation();
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  if (value <= 0) return null;
  const filled = Math.round(value);
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${className}`}
      role="img"
      aria-label={t('agencies.ratingAria', { rating: value.toFixed(1), count: reviewCount })}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={size}
            strokeWidth={2}
            className={
              i <= filled
                ? 'fill-[var(--gold)] text-[var(--gold)]'
                : 'fill-transparent text-[#D4D4D8]'
            }
          />
        ))}
      </span>
      <span className="text-[12px] font-bold leading-none text-[var(--text)]">{value.toFixed(1)}</span>
      {reviewCount > 0 && (
        <span className="text-[11px] font-medium leading-none text-[var(--text-muted)]">({reviewCount})</span>
      )}
    </span>
  );
}

interface AmenityChipsProps {
  amenities?: string[];
  /** Show only the first N amenities, followed by a "+N" tail. */
  limit?: number;
  /** Icon-only circles, sized for tight cards. */
  compact?: boolean;
  className?: string;
}

/** Renders the comfort tags attached to an agency, ignoring unknown keys. */
export function AmenityChips({ amenities, limit, compact = false, className = '' }: AmenityChipsProps) {
  const { t } = useTranslation();
  const list = (amenities ?? []).filter((key) => amenityDef(key));
  if (list.length === 0) return null;
  const shown = limit ? list.slice(0, limit) : list;
  const extra = list.length - shown.length;

  if (compact) {
    return (
      <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
        {shown.map((key) => {
          const def = amenityDef(key)!;
          const Icon = def.icon;
          return (
            <span
              key={key}
              title={t(def.labelKey)}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--blue-tint)] text-[var(--blue-dark)]"
            >
              <Icon size={12} aria-hidden="true" />
              <span className="sr-only">{t(def.labelKey)}</span>
            </span>
          );
        })}
        {extra > 0 && (
          <span className="text-[10px] font-semibold text-[var(--text-muted)]">+{extra}</span>
        )}
      </span>
    );
  }

  return (
    <span className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {shown.map((key) => {
        const def = amenityDef(key)!;
        const Icon = def.icon;
        return (
          <span
            key={key}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--blue-tint)] px-2 py-0.5 text-[11px] font-medium text-[var(--blue-dark)]"
          >
            <Icon size={12} aria-hidden="true" /> {t(def.labelKey)}
          </span>
        );
      })}
      {extra > 0 && (
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">+{extra}</span>
      )}
    </span>
  );
}

/** Small golden badge paired with the highlighted-agency border. */
export function AgencyHighlightBadge({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span className={`agency-highlight-badge ${className}`}>
      <Crown size={10} aria-hidden="true" className="text-[var(--gold-dark)]" />
      {t('agencies.highlighted')}
    </span>
  );
}
