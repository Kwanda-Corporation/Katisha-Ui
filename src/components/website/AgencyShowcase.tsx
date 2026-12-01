import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';

export interface AgencyShowcaseItem {
  id: string;
  name: string;
  logo: string;
  darkBg: boolean;
  featured?: boolean;
  slug: string;
}

/**
 * Clean, responsive grid of bus-operator cards. Replaces the old cover-flow
 * carousel so every RURA-approved operator is visible at a glance and each
 * card keeps the same soft, fully-rounded language as the rest of the site.
 */
function AgencyCard({ agency }: { agency: AgencyShowcaseItem }) {
  const { t } = useTranslation();

  return (
    <Link
      to={`/agency/${agency.id}/${agency.slug}`}
      aria-label={`${t('agencies.viewRoutes')} — ${agency.name}`}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-white p-2 no-underline shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[var(--blue)]/40 hover:shadow-[0_24px_48px_-28px_rgba(8,84,174,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)] focus-visible:ring-offset-2"
    >
      <div
        className={`relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-[1.25rem] px-5 py-6 ${
          agency.darkBg
            ? 'bg-gradient-to-br from-[#0854AE] via-[#07499B] to-[#053165]'
            : 'bg-gradient-to-br from-[var(--blue-tint)] via-white to-[var(--blue-bg)]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(circle_at_1px_1px,rgba(8,84,174,0.12)_1px,transparent_0)] [background-size:14px_14px]"
        />
        <img
          src={agency.logo}
          alt={agency.name}
          loading="lazy"
          decoding="async"
          className="relative h-auto max-h-[64px] w-auto max-w-[78%] object-contain transition-transform duration-300 ease-out group-hover:scale-[1.06]"
        />
        {agency.featured && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--blue-dark)] shadow-sm backdrop-blur">
            {t('agencies.featured')}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-3.5">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold leading-tight text-[var(--text)]">
            {agency.name}
          </p>
          <p className="mt-1 truncate text-[11px] font-medium text-[var(--text-muted)]">
            {t('agencies.routesFromKigali')}
          </p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--blue-tint)] text-[var(--blue)] transition-all duration-300 group-hover:bg-[var(--blue)] group-hover:text-white">
          <ArrowUpRight size={15} strokeWidth={2.4} />
        </span>
      </div>
    </Link>
  );
}

export default function AgencyShowcase({ items }: { items: AgencyShowcaseItem[] }) {
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-6">
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
        {items.map((agency) => (
          <AgencyCard key={agency.id} agency={agency} />
        ))}
      </div>
    </div>
  );
}
