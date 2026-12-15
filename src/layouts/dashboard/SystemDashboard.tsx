import { useEffect, useState, useCallback, useMemo, type ReactNode } from 'react'
import {
  BarChart, Bar, ComposedChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import {
  DollarSign, Ticket, Route, Users, Building2,
  Download, RefreshCw, Clock, Wallet,
  Smartphone, Globe, Star, X, CheckCircle2, Loader2, Eye, Banknote,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api, resolveImageUrl } from '../../api'
import { useAuth } from '../../contexts/AuthContext'
import { viaLabel } from '../../utils/via'
import { downloadImage } from '../../utils/downloadImage'
import { useToast } from '../../components/ui/Toast'
import StudioCard from '../../components/studio/StudioCard'
import StudioHeading from '../../components/studio/StudioHeading'
import StatRow from '../../components/studio/StatRow'
import DataTable, { Column } from '../../components/studio/DataTable'
import StudioPagination from '../../components/studio/StudioPagination'
import EmptyState from '../../components/studio/EmptyState'
import Dialog from '../../components/studio/Dialog'
import { PageHeader, IconButton, PillButton } from '../../components/studio'

const ACCENT = 'var(--studio-accent)'
const RECENT_PER_PAGE = 8

const STATUS_ORDER = ['pending', 'confirmed', 'issued', 'rejected', 'cancelled'] as const
const STATUS_META: Record<string, { color: string }> = {
  pending: { color: 'var(--tone-warning-dot)' },
  confirmed: { color: 'var(--tone-info-dot)' },
  issued: { color: 'var(--tone-success-dot)' },
  rejected: { color: 'var(--tone-danger-dot)' },
  cancelled: { color: 'var(--tone-neutral-dot)' },
}

const STATUS_PILL: Record<string, string> = {
  pending: 'bg-[var(--tone-warning-fill)] text-[var(--tone-warning-ink)]',
  confirmed: 'bg-[var(--tone-info-fill)] text-[var(--tone-info-ink)]',
  issued: 'bg-[var(--tone-success-fill)] text-[var(--tone-success-ink)]',
  rejected: 'bg-[var(--tone-danger-fill)] text-[var(--tone-danger-ink)]',
  cancelled: 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]',
}

const PAYMENT_ORDER = ['paid', 'pending', 'processing', 'failed', 'refunded'] as const
const PAYMENT_META: Record<string, { color: string }> = {
  paid: { color: 'var(--tone-success-dot)' },
  pending: { color: 'var(--tone-warning-dot)' },
  processing: { color: 'var(--tone-info-dot)' },
  failed: { color: 'var(--tone-danger-dot)' },
  refunded: { color: 'var(--tone-accent-dot)' },
}

const PAYMENT_PILL: Record<string, string> = {
  paid: 'bg-[var(--tone-success-fill)] text-[var(--tone-success-ink)]',
  pending: 'bg-[var(--tone-warning-fill)] text-[var(--tone-warning-ink)]',
  processing: 'bg-[var(--tone-info-fill)] text-[var(--tone-info-ink)]',
  failed: 'bg-[var(--tone-danger-fill)] text-[var(--tone-danger-ink)]',
  refunded: 'bg-[var(--tone-accent-fill)] text-[var(--tone-accent-ink)]',
}

const TOOLTIP_STYLE = {
  borderRadius: 10,
  border: '1px solid var(--studio-border)',
  background: 'var(--studio-surface)',
  fontSize: 12,
}

const rwf = (n: number) => `${(n || 0).toLocaleString()} RWF`
const paidTotalOf = (b: any) =>
  (b?.totalAmount || 0) + (b?.systemFee || 0) + (b?.paymentFee || 0)

function DetailRow({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-[var(--studio-border)] last:border-b-0">
      <dt className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-text-muted)]">
        {label}
      </dt>
      <dd className={`min-w-0 break-words text-right text-sm text-[var(--studio-text)] ${mono ? 'font-mono text-xs' : ''}`}>
        {value ?? '—'}
      </dd>
    </div>
  )
}

function parseLocalDate(iso: string): Date | null {
  if (!iso) return null
  const bare = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (bare) return new Date(Number(bare[1]), Number(bare[2]) - 1, Number(bare[3]))
  const d = new Date(iso)
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function shortDate(iso: string): string {
  const d = parseLocalDate(iso)
  return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—'
}

export default function SystemDashboard() {
  const { user } = useAuth()
  const { t } = useTranslation()
  const toast = useToast()
  const [data, setData] = useState<any>(null)
  const [adminData, setAdminData] = useState<any>(null)
  const [promotions, setPromotions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [recentPage, setRecentPage] = useState(1)
  const [paidTarget, setPaidTarget] = useState<any>(null)
  const [paidLoading, setPaidLoading] = useState(false)
  const [paidError, setPaidError] = useState('')
  const [receiptTarget, setReceiptTarget] = useState<any>(null)
  const [receiptMode, setReceiptMode] = useState<'receipt' | 'photo'>('receipt')
  const [receiptImageUrl, setReceiptImageUrl] = useState('')
  const [receiptLoading, setReceiptLoading] = useState(false)
  const [receiptError, setReceiptError] = useState('')
  const [detail, setDetail] = useState<{
    booking: any
    ticket: any
    loading: boolean
    error: string
  } | null>(null)

  const loadAnalytics = useCallback(async () => {
    try {
      const [analyticsRes, adminRes, promotionsRes] = await Promise.all([
        api.getSystemAnalytics(),
        api.getAdminDashboard(),
        api.getPromotions().catch(() => null),
      ])
      if (analyticsRes.data) setData(analyticsRes.data)
      if (adminRes.data) setAdminData(adminRes.data)
      if (promotionsRes?.data?.promotions) setPromotions(promotionsRes.data.promotions)
      setLastUpdated(new Date())
    } catch {} finally {
      setLoading(false)
    }
  }, [])

  const refreshAll = useCallback(() => {
    loadAnalytics()
  }, [loadAnalytics])

  useEffect(() => {
    refreshAll()
    const interval = setInterval(refreshAll, 30000)
    return () => clearInterval(interval)
  }, [refreshAll])

  const closePaidModal = useCallback(() => {
    if (paidLoading) return
    setPaidTarget(null)
    setPaidError('')
  }, [paidLoading])

  const closeReceiptModal = useCallback(() => {
    setReceiptTarget(null)
    setReceiptImageUrl('')
    setReceiptError('')
    setReceiptLoading(false)
    setReceiptMode('receipt')
  }, [])

  const closeBookingDetail = useCallback(() => setDetail(null), [])

  const openBookingDetail = useCallback((booking: any) => {
    if (!booking?._id) return
    setDetail({ booking, ticket: null, loading: true, error: '' })
    api.getBooking(booking._id)
      .then((res: any) => {
        setDetail((prev) => {
          if (!prev || prev.booking._id !== booking._id) return prev
          return {
            booking: res?.data?.booking || prev.booking,
            ticket: res?.data?.ticket || prev.ticket,
            loading: false,
            error: '',
          }
        })
      })
      .catch((err: any) => {
        setDetail((prev) => {
          if (!prev || prev.booking._id !== booking._id) return prev
          return {
            ...prev,
            loading: false,
            error: err?.message || t('dashboard.ops.bookingDetailLoadFailed'),
          }
        })
      })
  }, [t])

  // Opens the receipt viewer once after a successful manual confirmation. The
  // receipt is the very ticket image issued for the booking; if the API has not
  // returned it yet, fetch it from the ticket endpoint.
  const openReceiptModal = useCallback(async (booking: any, imageUrl?: string) => {
    setReceiptTarget(booking)
    setReceiptMode('receipt')
    setReceiptError('')
    setReceiptLoading(false)

    const directUrl = resolveImageUrl(imageUrl) || ''
    if (directUrl) {
      setReceiptImageUrl(directUrl)
      return
    }

    setReceiptImageUrl('')
    setReceiptLoading(true)
    try {
      const res = await api.viewTicket(booking._id)
      const url = res.data?.ticket?.imageUrl
      if (url) setReceiptImageUrl(resolveImageUrl(url) || '')
      else setReceiptError(t('dashboard.ops.receiptNotReady'))
    } catch (err: any) {
      setReceiptError(err?.message || t('dashboard.ops.receiptLoadFailed'))
    } finally {
      setReceiptLoading(false)
    }
  }, [t])

  // The agent-uploaded photo of the physical ticket. Recent bookings already
  // carry ticketProofImage; fall back to the ticket endpoint for older rows.
  const openTicketPhotoModal = useCallback(async (booking: any) => {
    setReceiptTarget(booking)
    setReceiptMode('photo')
    setReceiptError('')
    setReceiptLoading(false)

    const directUrl = resolveImageUrl(booking.ticketProofImage) || ''
    if (directUrl) {
      setReceiptImageUrl(directUrl)
      return
    }

    setReceiptImageUrl('')
    setReceiptLoading(true)
    try {
      const res = await api.viewTicket(booking._id)
      const url = resolveImageUrl(res.data?.booking?.ticketProofImage) || ''
      if (url) setReceiptImageUrl(url)
      else setReceiptError(t('booking.ticketPhotoNotAvailable'))
    } catch (err: any) {
      setReceiptError(err?.message || t('booking.ticketPhotoNotAvailable'))
    } finally {
      setReceiptLoading(false)
    }
  }, [t])

  const confirmPaid = useCallback(async () => {
    if (!paidTarget || paidLoading) return
    setPaidLoading(true)
    setPaidError('')
    try {
      const res = await api.markFailedPaymentPaid(paidTarget._id)
      const booking = res.data?.booking || paidTarget
      const ticketUrl = res.data?.ticket?.imageUrl
      setPaidTarget(null)
      toast.success(
        t('dashboard.ops.paymentConfirmed'),
        t('dashboard.ops.paymentConfirmedDesc', { ref: booking.referenceCode || paidTarget.referenceCode }),
      )
      refreshAll()
      // The "Download receipt" modal is opened once, right after the decision
      // is confirmed — it never reopens on the 30s dashboard refresh.
      await openReceiptModal(booking, ticketUrl)
    } catch (err: any) {
      const message = err?.message || t('dashboard.ops.confirmPaidFailedDesc')
      setPaidError(message)
      toast.error(t('dashboard.ops.confirmPaidFailed'), message)
    } finally {
      setPaidLoading(false)
    }
  }, [paidTarget, paidLoading, toast, t, refreshAll, openReceiptModal])

  const downloadReceipt = useCallback(async () => {
    if (!receiptImageUrl || !receiptTarget) return
    const ref = receiptTarget.referenceCode || (receiptMode === 'photo' ? 'ticket-photo' : 'receipt')
    const filename = receiptMode === 'photo'
      ? `ticket-photo-${ref}.jpg`
      : `receipt-${ref}.png`
    await downloadImage(receiptImageUrl, filename)
    closeReceiptModal()
  }, [receiptImageUrl, receiptTarget, receiptMode, closeReceiptModal])

  const overview = data?.overview || {}
  const revenue = data?.revenue || {}
  const topRoutes = data?.topRoutes || []
  const agencies = data?.agencyBookings || []
  const recentBookings = adminData?.recentBookings || []
  const totalRecentPages = Math.ceil(recentBookings.length / RECENT_PER_PAGE) || 1
  const safeRecentPage = Math.min(Math.max(recentPage, 1), totalRecentPages)
  const paginatedRecent = recentBookings.slice(
    (safeRecentPage - 1) * RECENT_PER_PAGE,
    safeRecentPage * RECENT_PER_PAGE
  )
  const statusBreakdown = data?.statusBreakdown || {}
  const paymentBreakdown = data?.paymentBreakdown || {}
  const bookingMix = data?.bookingMix || {}
  const dailySeries = data?.dailySeries || []

  const detailBooking = detail?.booking
  const detailTicket = detail?.ticket
  const detailShowPhoto = Boolean(resolveImageUrl(detailBooking?.ticketProofImage))
  const detailShowPaid = (detailBooking?.paymentStatus || '').toLowerCase() === 'failed'
  const detailReceiptUrl = resolveImageUrl(
    detailTicket?.imageUrl || detailBooking?.ticketImageUrl
  )

  const dayBookings = overview.dayBookings ?? 0
  const weekBookings = overview.weekBookings ?? 0
  const monthBookings = overview.monthBookings ?? 0
  const totalBookings = overview.totalBookings ?? 0
  const totalAgencies = overview.totalAgencies ?? 0
  const totalUsers = overview.totalUsers ?? 0
  const totalSeats = overview.totalSeats ?? data?.totalSeats ?? 0

  const revenueTotal = revenue.total ?? 0
  const revenueFees = revenue.systemFees ?? 0
  const revenueNet = revenue.netRevenue ?? Math.max(revenueTotal - revenueFees, 0)
  const revenueDay = revenue.dayRevenue ?? 0
  const daySystemFees = revenue.daySystemFees ?? 0
  const weekSystemFees = revenue.weekSystemFees ?? 0
  const monthSystemFees = revenue.monthSystemFees ?? 0

  const adminStats = adminData?.stats || {}
  const processingFeesTotal = adminStats.processingFees ?? 0
  const paidByUsersTotal = adminStats.paidByUsers ?? Math.round(revenueTotal + revenueFees + processingFeesTotal)

  const platformMargin = revenueTotal > 0 ? Math.round((revenueFees / revenueTotal) * 100) : 0

  const greetingKey = (() => {
    const h = new Date().getHours()
    if (h < 12) return 'greetingMorning'
    if (h < 17) return 'greetingAfternoon'
    return 'greetingEvening'
  })()

  const statusTotal = STATUS_ORDER.reduce((sum, s) => sum + (statusBreakdown[s] || 0), 0)
  const statusData = useMemo(
    () => STATUS_ORDER
      .map(s => ({
        name: t(`dashboard.ops.status.${s}`),
        key: s,
        value: statusBreakdown[s] || 0,
      }))
      .filter(d => d.value > 0),
    [statusBreakdown, t]
  )

  const paymentTotal = PAYMENT_ORDER.reduce((sum, p) => sum + (paymentBreakdown[p] || 0), 0)
  const paymentData = useMemo(
    () => PAYMENT_ORDER
      .map(p => ({
        name: t(`dashboard.ops.payment.${p}`),
        key: p,
        value: paymentBreakdown[p] || 0,
      }))
      .filter(d => d.value > 0),
    [paymentBreakdown, t]
  )

  const trendData = useMemo(
    () => dailySeries.map((d: any) => ({
      label: shortDate(d.date),
      Bookings: d.count,
      Revenue: d.revenue,
    })),
    [dailySeries]
  )

  const topAgencies = useMemo(() => agencies.slice(0, 6), [agencies])
  const maxAgencyRevenue = Math.max(...topAgencies.map((a: any) => a.revenue || 0), 1)
  const mixTotal = (bookingMix.guest || 0) + (bookingMix.registered || 0)

  // Agencies that currently have at least one route on promotion, keyed by name.
  const promoAgencyNames = useMemo(
    () => new Set(
      promotions
        .map((p: any) => (p.agency?.name || '').toLowerCase())
        .filter(Boolean)
    ),
    [promotions]
  )

  const csvExport = () => {
    if (!agencies.length) return
    const header = [
      t('dashboard.ops.csvAgency'),
      t('dashboard.ops.csvBookings'),
      t('dashboard.ops.csvRevenue'),
      t('dashboard.ops.csvSystemFees'),
    ].join(',') + '\n'
    const rows = agencies.map((a: any) =>
      `${a.name},${a.count},${a.revenue},${a.systemFees ?? ''}`
    ).join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'system_report.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const statusLabel = (status: string): string => {
    const key = (status || '').toLowerCase()
    return t(`dashboard.ops.status.${key}`, { defaultValue: status || '—' })
  }

  const paymentLabel = (status: string): string => {
    const key = (status || '').toLowerCase()
    return t(`dashboard.ops.payment.${key}`, { defaultValue: status || '—' })
  }

  const pill =
    'inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:bg-[var(--studio-muted-fill)] cursor-pointer transition-colors'

  const routeOf = (b: any) => (b.route?.origin
    ? `${b.route.origin} → ${b.route.destination}${viaLabel(b.route.via)}`
    : `${b.origin} → ${b.destination}`)

  const passengerOf = (b: any) =>
    b.user?.name || b.passengerDetails?.[0]?.name || b.guestName || t('dashboard.ops.guest')

  const phoneOf = (b: any) =>
    b.contactPhone || b.passengerDetails?.[0]?.phone || b.guestPhone || b.user?.phone || '—'

  /** Payment channel badge — MoMo (merchant code) vs Online (pawaPay). */
  const paymentChannelBadge = (b: any) => {
    if (!b.paymentChannel) return <span className="text-xs text-[var(--studio-text-muted)]">—</span>
    const isMomo = b.paymentChannel === 'momo_merchant'
    const isCash = b.paymentChannel === 'cash_at_station'
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
          isMomo ? 'bg-[var(--tone-warning-fill)] text-[var(--tone-warning-ink)]'
            : isCash ? 'bg-[var(--tone-success-fill)] text-[var(--tone-success-ink)]'
            : 'bg-[var(--tone-info-fill)] text-[var(--tone-info-ink)]'
        }`}
        title={isMomo ? t('dashboard.ops.momoChannelTitle') : isCash ? t('dashboard.ops.cashChannelTitle', { defaultValue: 'Cash on arrival at the bus station' }) : t('dashboard.ops.onlineChannelTitle')}
      >
        {isMomo ? <Smartphone size={11} aria-hidden="true" /> : isCash ? <Banknote size={11} aria-hidden="true" /> : <Globe size={11} aria-hidden="true" />}
        {isMomo ? t('dashboard.ops.momoChannel') : isCash ? t('dashboard.ops.cashChannel', { defaultValue: 'Cash at station' }) : t('dashboard.ops.onlineChannel')}
      </span>
    )
  }

  // Only the details needed to scan a booking stay in the table. Everything
  // else lives in the click-through detail dialog, so rows fit without a
  // horizontal scroll on normal dashboard widths.
  const recentColumns: Column<any>[] = useMemo(() => [
    {
      key: 'passenger',
      header: t('dashboard.ops.passenger'),
      wrap: true,
      render: (b) => (
        <div className="min-w-0">
          <span className="block truncate text-sm font-medium text-[var(--studio-text)]" title={passengerOf(b)}>
            {passengerOf(b)}
          </span>
          <span className="block truncate text-xs text-[var(--studio-text-muted)]">
            {b.agency?.name || t('dashboard.ops.guest')}
          </span>
        </div>
      ),
    },
    {
      key: 'route',
      header: t('dashboard.ops.route'),
      wrap: true,
      render: (b) => (
        <span className="block whitespace-normal break-words text-[var(--studio-text-sub)]">{routeOf(b)}</span>
      ),
    },
    {
      key: 'travelDate',
      header: t('dashboard.ops.date'),
      sortable: true,
      sortValue: (b) => b.travelDate || '',
      render: (b) => (
        <div className="leading-tight">
          <span className="block text-[var(--studio-text-sub)]">
            {parseLocalDate(b.travelDate)?.toLocaleDateString() || '—'}
          </span>
          <span className="block text-xs text-[var(--studio-text-muted)]">{b.travelTime || '—'}</span>
        </div>
      ),
    },
    {
      key: 'seats',
      header: t('dashboard.ops.passengers'),
      align: 'center',
      hideOnMobile: true,
    },
    {
      key: 'paid',
      header: t('dashboard.ops.colPaid'),
      align: 'right',
      sortable: true,
      sortValue: (b) => paidTotalOf(b),
      render: (b) => <span className="font-semibold">{rwf(paidTotalOf(b))}</span>,
    },
    {
      key: 'status',
      header: t('dashboard.ops.bookingStatus'),
      align: 'center',
      render: (b) => (
        <div className="flex flex-col items-center gap-1">
          <span
            className={`inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full ${
              PAYMENT_PILL[(b.paymentStatus || '').toLowerCase()] || 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]'
            }`}
          >
            {paymentLabel(b.paymentStatus)}
          </span>
          <span
            className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              STATUS_PILL[(b.status || '').toLowerCase()] || 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]'
            }`}
          >
            {statusLabel(b.status)}
          </span>
        </div>
      ),
    },
  ], [t])

  return (
    <div className="space-y-6">
      {/* ── Header ───────────────────────────────────────────────── */}
      <PageHeader
        title={t(`dashboard.ops.${greetingKey}`, {
          name: user?.name?.split(' ')[0] || t('dashboard.ops.adminFallback'),
        })}
        actions={
          <>
            <PillButton variant="outlined" size="md" icon={<Download size={16} aria-hidden="true" />} onClick={csvExport}>
              {t('dashboard.ops.csvReport')}
            </PillButton>
            <IconButton
              variant="outlined"
              label={t('dashboard.ops.refresh')}
              icon={<RefreshCw size={18} className={loading ? 'animate-spin' : ''} aria-hidden="true" />}
              onClick={refreshAll}
            />
          </>
        }
      />
      <div className="px-4 sm:px-6 -mt-2">
        <p className="text-sm text-[var(--studio-text-sub)]">{t('dashboard.ops.systemSubtitle')}</p>
      </div>

      {lastUpdated && (
        <p className="text-xs text-[var(--studio-text-muted)]">
          {t('dashboard.ops.updatedAuto', { time: lastUpdated.toLocaleTimeString() })}
        </p>
      )}

      {/* ── Quick actions ────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: t('nav.users'), icon: Users, to: '/dashboard/users' },
          { label: t('nav.organizations'), icon: Building2, to: '/dashboard/organizations' },
          { label: t('nav.accounting'), icon: DollarSign, to: '/dashboard/accounting' },
        ].map((action) => (
          <Link key={action.to} to={action.to} className={pill} style={{ borderRadius: 'var(--studio-radius-pill)' }}>
            <action.icon size={15} aria-hidden="true" />
            {action.label}
          </Link>
        ))}
      </div>

      {/* ── Today's operations + key metrics ─────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StudioCard padding="md" className="sm:col-span-2 xl:col-span-1">
          <div className="flex items-center gap-2 mb-2">
            <Clock size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false}>
              {t('dashboard.ops.todayOperations')}
            </StudioHeading>
          </div>
          <div className="divide-y divide-[var(--studio-border)]">
            <StatRow label={t('dashboard.ops.createdToday')} value={loading ? '…' : dayBookings.toLocaleString()} />
            <StatRow label={t('dashboard.ops.collectedToday')} value={loading ? '…' : rwf(revenueDay)} />
            <StatRow label={t('dashboard.ops.earnedToday')} value={loading ? '…' : rwf(daySystemFees)} />
            <StatRow label={t('dashboard.ops.agencies')} value={loading ? '…' : totalAgencies.toLocaleString()} />
          </div>
        </StudioCard>

        <StudioCard padding="md">
          <StatRow
            label={t('dashboard.ops.platformIncome')}
            value={loading ? '…' : rwf(revenueFees)}
            trend={daySystemFees > 0 ? 1 : undefined}
            trendLabel={daySystemFees > 0 ? t('dashboard.ops.todayShortMoney', { value: rwf(daySystemFees) }) : undefined}
          />
        </StudioCard>

        <StudioCard padding="md">
          <StatRow
            label={t('dashboard.ops.totalCollected')}
            value={loading ? '…' : rwf(revenueTotal)}
            trend={revenueDay > 0 ? 1 : undefined}
            trendLabel={revenueDay > 0 ? t('dashboard.ops.todayShortMoney', { value: rwf(revenueDay) }) : undefined}
          />
        </StudioCard>

        <StudioCard padding="md">
          <StatRow
            label={t('dashboard.ops.totalBookings')}
            value={loading ? '…' : totalBookings.toLocaleString()}
            trend={weekBookings > 0 ? 1 : undefined}
            trendLabel={weekBookings > 0 ? t('dashboard.ops.thisWeekShort', { count: weekBookings }) : undefined}
          />
        </StudioCard>

        <StudioCard padding="md">
          <StatRow
            label={t('dashboard.ops.monthBookings')}
            value={loading ? '…' : monthBookings.toLocaleString()}
          />
        </StudioCard>

        <StudioCard padding="md">
          <StatRow label={t('dashboard.ops.seatsSold')} value={loading ? '…' : totalSeats.toLocaleString()} />
        </StudioCard>

        <StudioCard padding="md">
          <StatRow label={t('dashboard.ops.registeredUsers')} value={loading ? '…' : totalUsers.toLocaleString()} />
        </StudioCard>
      </div>

      {/* ── Trend + status breakdown ──────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <StudioCard padding="md" className="lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Ticket size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
              {t('dashboard.ops.trendLast14')}
            </StudioHeading>
          </div>
          {loading ? (
            <div className="h-[260px] rounded-xl bg-[var(--studio-muted-fill)] animate-pulse" />
          ) : trendData.length === 0 ? (
            <EmptyState
              icon={Ticket}
              title={t('dashboard.ops.noDataLast14')}
              svgAlt={t('dashboard.ops.noDataLast14')}
            />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={trendData} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--studio-border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: 'var(--studio-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                />
                <YAxis
                  yAxisId="bookings"
                  tick={{ fontSize: 11, fill: 'var(--studio-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  yAxisId="revenue"
                  orientation="right"
                  tick={{ fontSize: 11, fill: 'var(--studio-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  wrapperStyle={TOOLTIP_STYLE}
                  labelStyle={{ color: 'var(--studio-text)', fontWeight: 600 }}
                  formatter={(value: any, name: any) =>
                    name === 'Revenue' ? rwf(Number(value) || 0) : (Number(value) || 0)
                  }
                />
                <Bar yAxisId="bookings" dataKey="Bookings" fill={ACCENT} radius={[6, 6, 0, 0]} barSize={14} />
                <Line
                  yAxisId="revenue"
                  type="monotone"
                  dataKey="Revenue"
                  stroke="var(--tone-warning-dot)"
                  strokeWidth={2}
                  dot={{ r: 2, fill: 'var(--tone-warning-dot)', strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </StudioCard>

        <StudioCard padding="md">
          <div className="flex items-center gap-2 mb-4">
            <Route size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
              {t('dashboard.ops.bookingStatus')}
            </StudioHeading>
          </div>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-6 rounded-lg bg-[var(--studio-muted-fill)] animate-pulse" />
              ))}
            </div>
          ) : statusTotal === 0 ? (
            <EmptyState
              icon={Route}
              title={t('dashboard.ops.noBookingsYet')}
              svgAlt={t('dashboard.ops.noBookingsYet')}
            />
          ) : (
            <div>
              <div className="flex items-center justify-center">
                <ResponsiveContainer width="100%" height={170}>
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={70}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {statusData.map((entry: any) => (
                        <Cell key={entry.key} fill={STATUS_META[entry.key].color} />
                      ))}
                    </Pie>
                    <Tooltip wrapperStyle={TOOLTIP_STYLE} formatter={(value: any) => value} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-2">
                {statusData.map((s: any) => {
                  const pct = statusTotal > 0 ? Math.round((s.value / statusTotal) * 100) : 0
                  return (
                    <li key={s.key} className="flex items-center gap-2 text-sm">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: STATUS_META[s.key].color }}
                      />
                      <span className="text-[var(--studio-text-sub)] flex-1">{s.name}</span>
                      <span className="font-semibold text-[var(--studio-text)]">{s.value}</span>
                      <span className="text-xs text-[var(--studio-text-muted)] w-9 text-right">{pct}%</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </StudioCard>
      </div>

      {/* ── Revenue + routes + payment mix ────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <StudioCard padding="md">
          <div className="flex items-center gap-2 mb-4">
            <DollarSign size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
              {t('dashboard.ops.revenueOverview')}
            </StudioHeading>
          </div>
          {loading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[var(--studio-muted-fill)] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {[
                { key: 'gross', label: t('dashboard.ops.grossRevenue'), value: revenueTotal, color: 'var(--studio-text)' },
                { key: 'paid', label: t('dashboard.ops.paidByUsers'), value: paidByUsersTotal, color: ACCENT },
                { key: 'proc', label: t('dashboard.ops.processingFees'), value: processingFeesTotal, color: 'var(--tone-warning-dot)' },
                { key: 'fees', label: t('dashboard.ops.platformFees'), value: revenueFees, color: ACCENT },
                { key: 'net', label: t('dashboard.ops.paidToAgencies'), value: revenueNet, color: 'var(--tone-info-dot)' },
              ].map((item) => {
                const max = revenueTotal || 1
                const pct = Math.min((item.value / max) * 100, 100)
                return (
                  <div key={item.key}>
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="text-sm text-[var(--studio-text)]">{item.label}</span>
                      <span className="text-sm font-semibold text-[var(--studio-text)]">{rwf(item.value)}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--studio-muted-fill)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, background: item.color }}
                      />
                    </div>
                  </div>
                )
              })}
              <div className="pt-3 border-t border-[var(--studio-border)]">
                <div className="grid grid-cols-3 gap-2 text-center mb-3">
                  {[
                    { label: t('dashboard.ops.today'), value: daySystemFees },
                    { label: t('dashboard.ops.thisWeek'), value: weekSystemFees },
                    { label: t('dashboard.ops.thisMonth'), value: monthSystemFees },
                  ].map((x) => (
                    <div key={x.label}>
                      <p className="text-xs text-[var(--studio-text-sub)]">{x.label}</p>
                      <p className="text-sm font-bold text-[var(--studio-text)]">{rwf(x.value)}</p>
                    </div>
                  ))}
                </div>
                <StatRow label={t('dashboard.ops.platformMargin')} value={`${platformMargin}%`} />
              </div>
            </div>
          )}
        </StudioCard>

        <StudioCard padding="md">
          <div className="flex items-center gap-2 mb-4">
            <Route size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
              {t('dashboard.ops.topRoutes')}
            </StudioHeading>
          </div>
          {loading ? (
            <div className="h-[220px] rounded-xl bg-[var(--studio-muted-fill)] animate-pulse" />
          ) : topRoutes.length === 0 ? (
            <EmptyState
              icon={Route}
              title={t('dashboard.ops.noRouteData')}
              svgAlt={t('dashboard.ops.noRouteData')}
            />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={topRoutes.map((r: any) => ({
                  name: `${r.origin}→${r.destination}`,
                  count: r.count,
                }))}
                margin={{ top: 4, right: 0, left: -20, bottom: 0 }}
                barSize={24}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--studio-border)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: 'var(--studio-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--studio-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip wrapperStyle={TOOLTIP_STYLE} cursor={{ fill: 'var(--studio-muted-fill)' }} />
                <Bar dataKey="count" fill={ACCENT} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </StudioCard>

        <StudioCard padding="md">
          <div className="flex items-center gap-2 mb-4">
            <Wallet size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
              {t('dashboard.ops.paymentsAndMix')}
            </StudioHeading>
          </div>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-6 rounded-lg bg-[var(--studio-muted-fill)] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-text-sub)]">
                {t('dashboard.ops.paymentStatus')}
              </p>
              {paymentData.length === 0 ? (
                <p className="text-sm text-[var(--studio-text-muted)]">{t('dashboard.ops.noPaymentsYet')}</p>
              ) : (
                paymentData.map((p: any) => {
                  const pct = paymentTotal > 0 ? Math.round((p.value / paymentTotal) * 100) : 0
                  return (
                    <div key={p.key}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="flex items-center gap-2 text-[var(--studio-text-sub)]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: PAYMENT_META[p.key].color }}
                          />
                          <span>{p.name}</span>
                        </span>
                        <span className="text-xs text-[var(--studio-text-muted)]">
                          {p.value} · {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--studio-muted-fill)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: PAYMENT_META[p.key].color }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
              <div className="pt-3 border-t border-[var(--studio-border)] space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-text-sub)]">
                  {t('dashboard.ops.bookingSource')}
                </p>
                {[
                  { key: 'registered', label: t('dashboard.ops.registeredUsersLabel'), value: bookingMix.registered || 0, color: ACCENT },
                  { key: 'guest', label: t('dashboard.ops.guestLabel'), value: bookingMix.guest || 0, color: 'var(--tone-warning-dot)' },
                ].map((row) => {
                  const pct = mixTotal > 0 ? Math.round((row.value / mixTotal) * 100) : 0
                  return (
                    <div key={row.key}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-[var(--studio-text-sub)]">{row.label}</span>
                        <span className="text-xs text-[var(--studio-text-muted)]">
                          {row.value} · {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--studio-muted-fill)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: row.color }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </StudioCard>
      </div>

      {/* ── Recent bookings ──────────────────────────────────────── */}
      <StudioCard padding="none" as="section" className="overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--studio-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ticket size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
            <StudioHeading size="card" marker={false} as="h2" centered={false}>
              {t('dashboard.ops.recentBookings')}
            </StudioHeading>
          </div>
          <span className="text-xs text-[var(--studio-text-muted)]">
            {t('dashboard.ops.latestCount', { count: recentBookings.length })}
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <DataTable
            columns={recentColumns}
            data={paginatedRecent}
            getRowId={(b) => String(b._id)}
            loading={loading}
            onRowClick={openBookingDetail}
            emptyState={
              <EmptyState
                icon={Ticket}
                title={t('dashboard.ops.noBookingsYet')}
                svgAlt={t('dashboard.ops.noBookingsYet')}
              />
            }
          />
          <StudioPagination
            page={safeRecentPage}
            totalPages={totalRecentPages}
            total={recentBookings.length}
            pageSize={RECENT_PER_PAGE}
            onPageChange={setRecentPage}
          />
        </div>
      </StudioCard>

      {/* ── Top agencies ─────────────────────────────────────────── */}
      <StudioCard padding="md">
        <div className="flex items-center gap-2 mb-4">
          <Building2 size={15} className="text-[var(--studio-accent)]" aria-hidden="true" />
          <StudioHeading size="card" marker={false} as="h2" centered={false} className="flex-1">
            {t('dashboard.ops.topAgencies')}
          </StudioHeading>
        </div>
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 rounded-lg bg-[var(--studio-muted-fill)] animate-pulse" />
            ))}
          </div>
        ) : topAgencies.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t('dashboard.ops.noAgenciesYet')}
            svgAlt={t('dashboard.ops.noAgenciesYet')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
            {topAgencies.map((a: any, i: number) => {
              const rev = a.revenue || 0
              const pct = Math.min((rev / maxAgencyRevenue) * 100, 100)
              const isPromo = promoAgencyNames.has((a.name || '').toLowerCase())
              return (
                <div key={a.name + i}>
                  <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)] text-[10px] font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="truncate text-[var(--studio-text)]">{a.name}</span>
                      {isPromo && (
                        <span
                          className="inline-flex items-center gap-1 shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{ background: 'rgba(245,158,11,0.15)', color: '#B45309' }}
                          title={t('dashboard.ops.agencyOnPromotion')}
                        >
                          <Star size={9} fill="currentColor" /> {t('dashboard.ops.promotion')}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-[var(--studio-text-muted)] shrink-0">
                      {t('dashboard.ops.agenciesMeta', { count: a.count, revenue: rwf(rev) })}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--studio-muted-fill)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, background: isPromo ? '#F59E0B' : ACCENT }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </StudioCard>

      {/* ── Booking detail (click any recent-booking row) ─────────── */}
      {detail && detailBooking && (
        <Dialog
          open
          onClose={closeBookingDetail}
          size="lg"
          maxWidth={720}
          title={t('dashboard.ops.bookingDetails')}
          subtitle={`${passengerOf(detailBooking)} · ${detailBooking.referenceCode || '—'}`}
          footer={
            <>
              <PillButton variant="outlined" size="sm" onClick={closeBookingDetail}>
                {t('common.close')}
              </PillButton>
              {detailReceiptUrl && (
                <PillButton
                  variant="outlined"
                  size="sm"
                  icon={<Download size={14} aria-hidden="true" />}
                  onClick={() => {
                    const booking = detailBooking
                    const url = detailReceiptUrl
                    closeBookingDetail()
                    openReceiptModal(booking, url)
                  }}
                >
                  {t('dashboard.ops.downloadReceipt')}
                </PillButton>
              )}
              {detailShowPhoto && (
                <PillButton
                  variant="outlined"
                  size="sm"
                  icon={<Eye size={14} aria-hidden="true" />}
                  onClick={() => {
                    const booking = detailBooking
                    closeBookingDetail()
                    openTicketPhotoModal(booking)
                  }}
                >
                  {t('booking.ticketPhoto')}
                </PillButton>
              )}
              {detailShowPaid && (
                <PillButton
                  variant="primary"
                  size="sm"
                  icon={<CheckCircle2 size={14} aria-hidden="true" />}
                  onClick={() => {
                    const booking = detailBooking
                    closeBookingDetail()
                    setPaidTarget(booking)
                  }}
                >
                  {t('dashboard.ops.markPaid')}
                </PillButton>
              )}
            </>
          }
        >
          {detail.loading && (
            <div className="mb-4 flex items-center gap-2 text-xs text-[var(--studio-text-muted)]">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              {t('common.loading')}
            </div>
          )}
          {detail.error && (
            <p className="mb-4 rounded-lg bg-[var(--tone-danger-fill)] px-3 py-2 text-xs text-[var(--tone-danger-ink)]">
              {detail.error}
            </p>
          )}

          <div className="space-y-5">
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-accent)]">
                {t('dashboard.ops.passengerDetails')}
              </h3>
              <dl>
                <DetailRow label={t('dashboard.ops.passenger')} value={passengerOf(detailBooking)} />
                <DetailRow label={t('dashboard.ops.phone')} value={phoneOf(detailBooking)} />
                <DetailRow label={t('dashboard.ops.agency')} value={detailBooking.agency?.name || '—'} />
              </dl>
            </section>

            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-accent)]">
                {t('dashboard.ops.travelDetails')}
              </h3>
              <dl>
                <DetailRow label={t('dashboard.ops.route')} value={routeOf(detailBooking)} />
                <DetailRow
                  label={t('dashboard.ops.date')}
                  value={parseLocalDate(detailBooking.travelDate)?.toLocaleDateString() || '—'}
                />
                <DetailRow label={t('dashboard.ops.time')} value={detailBooking.travelTime || '—'} />
                <DetailRow label={t('dashboard.ops.passengers')} value={detailBooking.seats ?? '—'} />
              </dl>
            </section>

            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-accent)]">
                {t('dashboard.ops.paymentDetails')}
              </h3>
              <dl>
                <DetailRow
                  label={t('dashboard.ops.paymentStatus')}
                  value={
                    <span
                      className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                        PAYMENT_PILL[(detailBooking.paymentStatus || '').toLowerCase()] || 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]'
                      }`}
                    >
                      {paymentLabel(detailBooking.paymentStatus)}
                    </span>
                  }
                />
                <DetailRow label={t('dashboard.ops.paymentChannel')} value={paymentChannelBadge(detailBooking)} />
                <DetailRow label={t('dashboard.ops.colPaid')} value={rwf(paidTotalOf(detailBooking))} />
                <DetailRow label={t('dashboard.ops.colEarn')} value={rwf(detailBooking.systemFee || 0)} />
                <DetailRow label={t('dashboard.ops.colProc')} value={rwf(detailBooking.paymentFee || 0)} />
              </dl>
            </section>

            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-accent)]">
                {t('dashboard.ops.bookingStatus')}
              </h3>
              <dl>
                <DetailRow label={t('dashboard.ops.ref')} value={detailBooking.referenceCode || '—'} mono />
                <DetailRow
                  label={t('dashboard.ops.bookingStatus')}
                  value={
                    <span
                      className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                        STATUS_PILL[(detailBooking.status || '').toLowerCase()] || 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]'
                      }`}
                    >
                      {statusLabel(detailBooking.status)}
                    </span>
                  }
                />
                <DetailRow label={t('dashboard.ops.ticketStatus')} value={detailTicket?.status || detailBooking.ticketStatus || '—'} />
                <DetailRow
                  label={t('dashboard.ops.createdAt')}
                  value={detailBooking.createdAt ? new Date(detailBooking.createdAt).toLocaleString() : '—'}
                />
              </dl>
            </section>
          </div>
        </Dialog>
      )}

      {/* ── Confirm failed payment as paid ───────────────────────── */}
      {paidTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.45)' }}
          onClick={closePaidModal}
          role="presentation"
        >
          <div
            className="w-full max-w-md rounded-[16px] border border-[var(--studio-border)] bg-[var(--studio-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-paid-title"
          >
            <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4 border-b border-[var(--studio-border)]">
              <div className="min-w-0">
                <h2 id="confirm-paid-title" className="text-lg font-semibold text-[var(--studio-text)]">
                  {t('dashboard.ops.confirmPaidTitle')}
                </h2>
                <p className="text-sm text-[var(--studio-text-sub)] mt-1">
                  {t('dashboard.ops.confirmPaidBody', { ref: paidTarget.referenceCode })}
                </p>
              </div>
              <button
                type="button"
                onClick={closePaidModal}
                disabled={paidLoading}
                className="flex-shrink-0 p-1.5 rounded-lg hover:bg-[var(--studio-muted-fill)] transition-colors cursor-pointer border-none bg-transparent disabled:opacity-50"
                aria-label={t('common.close')}
              >
                <X size={18} className="text-[var(--studio-text-sub)]" />
              </button>
            </div>

            <div className="px-6 py-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--studio-text-sub)]">{t('dashboard.ops.passenger')}</span>
                <span className="font-medium text-[var(--studio-text)] text-right">{passengerOf(paidTarget)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--studio-text-sub)]">{t('dashboard.ops.route')}</span>
                <span className="font-medium text-[var(--studio-text)] text-right">{routeOf(paidTarget)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--studio-text-sub)]">{t('dashboard.ops.colPaid')}</span>
                <span className="font-semibold text-[var(--studio-text)] text-right">
                  {rwf((paidTarget.totalAmount || 0) + (paidTarget.systemFee || 0) + (paidTarget.paymentFee || 0))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--studio-text-sub)]">{t('dashboard.ops.paymentStatus')}</span>
                <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${PAYMENT_PILL[(paidTarget.paymentStatus || '').toLowerCase()] || 'bg-[var(--studio-muted-fill)] text-[var(--studio-text-sub)]'}`}>
                  {paymentLabel(paidTarget.paymentStatus)}
                </span>
              </div>
              <p className="pt-2 text-xs text-[var(--studio-text-muted)]">
                {t('dashboard.ops.confirmPaidNote')}
              </p>
            </div>

            {paidError && (
              <p className="mx-6 mb-3 rounded-lg px-3 py-2 text-xs bg-[var(--tone-danger-fill)] text-[var(--tone-danger-ink)]">
                {paidError}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-6 py-4 border-t border-[var(--studio-border)]">
              <button
                type="button"
                onClick={closePaidModal}
                disabled={paidLoading}
                className="inline-flex items-center justify-center h-10 px-5 rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface)] text-sm font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-muted-fill)] cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={confirmPaid}
                disabled={paidLoading}
                className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-[var(--studio-accent)] text-sm font-semibold text-white hover:brightness-95 cursor-pointer transition-colors border-none disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {paidLoading
                  ? <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  : <CheckCircle2 size={15} aria-hidden="true" />}
                {paidLoading ? t('common.loading') : t('dashboard.ops.confirmDecision')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Download receipt (same image as the issued ticket) ───── */}
      {receiptTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.55)' }}
          onClick={closeReceiptModal}
          role="presentation"
        >
          <div
            className="w-full max-w-lg rounded-[16px] border border-[var(--studio-border)] bg-[var(--studio-surface)] shadow-2xl max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-receipt-title"
          >
            <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4 border-b border-[var(--studio-border)]">
              <div className="min-w-0">
                <h2 id="download-receipt-title" className="text-lg font-semibold text-[var(--studio-text)]">
                  {receiptMode === 'photo' ? t('booking.ticketPhoto') : t('dashboard.ops.downloadReceiptTitle')}
                </h2>
                <p className="text-sm text-[var(--studio-text-sub)] mt-1">
                  {receiptMode === 'photo'
                    ? t('dashboard.ops.ticketPhotoBody', { ref: receiptTarget.referenceCode })
                    : t('dashboard.ops.downloadReceiptBody', { ref: receiptTarget.referenceCode })}
                </p>
              </div>
              <button
                type="button"
                onClick={closeReceiptModal}
                className="flex-shrink-0 p-1.5 rounded-lg hover:bg-[var(--studio-muted-fill)] transition-colors cursor-pointer border-none bg-transparent"
                aria-label={t('common.close')}
              >
                <X size={18} className="text-[var(--studio-text-sub)]" />
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto">
              {receiptLoading ? (
                <div className="flex flex-col items-center justify-center gap-3 py-14">
                  <Loader2 size={28} className="animate-spin text-[var(--studio-accent)]" aria-hidden="true" />
                  <p className="text-sm text-[var(--studio-text-sub)]">{t('common.loading')}</p>
                </div>
              ) : receiptError ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <p className="text-sm text-[var(--tone-danger-ink)] bg-[var(--tone-danger-fill)] rounded-lg px-3 py-2">
                    {receiptError}
                  </p>
                  <button
                    type="button"
                    onClick={() => receiptMode === 'photo'
                      ? openTicketPhotoModal(receiptTarget)
                      : openReceiptModal(receiptTarget)}
                    className="inline-flex items-center justify-center h-9 px-4 rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface)] text-sm font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-muted-fill)] cursor-pointer transition-colors"
                  >
                    {t('common.retry')}
                  </button>
                </div>
              ) : receiptImageUrl ? (
                <img
                  src={receiptImageUrl}
                  alt={receiptMode === 'photo' ? t('booking.ticketPhoto') : t('dashboard.ops.downloadReceiptTitle')}
                  className="mx-auto w-full max-w-sm rounded-xl border border-[var(--studio-border)]"
                />
              ) : null}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-6 py-4 border-t border-[var(--studio-border)]">
              <button
                type="button"
                onClick={closeReceiptModal}
                className="inline-flex items-center justify-center h-10 px-5 rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface)] text-sm font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-muted-fill)] cursor-pointer transition-colors"
              >
                {t('common.close')}
              </button>
              <button
                type="button"
                onClick={downloadReceipt}
                disabled={!receiptImageUrl || receiptLoading}
                className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-[var(--studio-accent)] text-sm font-semibold text-white hover:brightness-95 cursor-pointer transition-colors border-none disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Download size={15} aria-hidden="true" />
                {receiptMode === 'photo' ? t('booking.downloadPhoto') : t('dashboard.ops.downloadReceipt')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
