import { countryByIso3 } from './countries';

export interface PaymentProviderOption {
  provider: string;
  name: string;
  logo?: string;
  method: string;
  currency: string;
  minAmount?: number;
  maxAmount?: number;
  decimals?: number;
  status?: string;
}

export interface PaymentCountryOption {
  /** ISO 3166-1 alpha-3 (e.g. KEN). */
  code: string;
  /** ISO 3166-1 alpha-2 (e.g. KE). */
  iso2: string;
  name: string;
  /** Calling prefix without '+', e.g. 254. */
  prefix: string;
  currency: string;
  providers: PaymentProviderOption[];
}

export interface PaymentOptionsResponse {
  detectedCountry: string;
  countries: PaymentCountryOption[];
  rates: Record<string, number>;
}

/** Mirrors the server's offline FX fallback (RWF per unit of currency). */
export const FALLBACK_RATES: Record<string, number> = {
  RWF: 1,
  USD: 1479.54,
  EUR: 1618.2,
  GBP: 1938.0,
  KES: 11.36,
  UGX: 0.3511,
  TZS: 0.5511,
  ZMW: 70.79,
  XAF: 2.4669,
  XOF: 2.4669,
  CDF: 0.6396,
  GHS: 125.19,
  NGN: 1.088,
  MWK: 0.8514,
  MZN: 23.247,
  SLE: 64.42,
  LRD: 9.018,
  GMD: 19.78,
  ETB: 9.145,
  LSL: 85.19,
  BIF: 0.4927,
  MGA: 0.3213,
  ZAR: 85.19,
};

/** Offline fallback matching pawaPay's active countries Katisha uses most. */
export const FALLBACK_PAYMENT_COUNTRIES: PaymentCountryOption[] = [
  {
    code: 'RWA', iso2: 'RW', name: 'Rwanda', prefix: '250', currency: 'RWF',
    providers: [
      { provider: 'MTN_MOMO_RWA', name: 'MTN MoMo', method: 'mom', currency: 'RWF' },
      { provider: 'AIRTEL_RWA', name: 'Airtel Money', method: 'airtel', currency: 'RWF' },
    ],
  },
  {
    code: 'UGA', iso2: 'UG', name: 'Uganda', prefix: '256', currency: 'UGX',
    providers: [
      { provider: 'MTN_MOMO_UGA', name: 'MTN MoMo', method: 'mom', currency: 'UGX' },
      { provider: 'AIRTEL_UGA', name: 'Airtel Money', method: 'airtel', currency: 'UGX' },
    ],
  },
  {
    code: 'KEN', iso2: 'KE', name: 'Kenya', prefix: '254', currency: 'KES',
    providers: [{ provider: 'MPESA_KEN', name: 'M-PESA', method: 'mpesa', currency: 'KES' }],
  },
  {
    code: 'TZA', iso2: 'TZ', name: 'Tanzania', prefix: '255', currency: 'TZS',
    providers: [
      { provider: 'MTN_MOMO_TZA', name: 'MTN MoMo', method: 'mom', currency: 'TZS' },
      { provider: 'AIRTEL_TZA', name: 'Airtel Money', method: 'airtel', currency: 'TZS' },
    ],
  },
  {
    code: 'ZMB', iso2: 'ZM', name: 'Zambia', prefix: '260', currency: 'ZMW',
    providers: [
      { provider: 'MTN_MOMO_ZMB', name: 'MTN MoMo', method: 'mom', currency: 'ZMW' },
      { provider: 'AIRTEL_ZMB', name: 'Airtel Money', method: 'airtel', currency: 'ZMW' },
    ],
  },
  {
    code: 'CMR', iso2: 'CM', name: 'Cameroon', prefix: '237', currency: 'XAF',
    providers: [
      { provider: 'MTN_MOMO_CMR', name: 'MTN MoMo', method: 'mom', currency: 'XAF' },
      { provider: 'ORANGE_CMR', name: 'Orange Money', method: 'orange', currency: 'XAF' },
    ],
  },
  {
    code: 'CIV', iso2: 'CI', name: "Côte d'Ivoire", prefix: '225', currency: 'XOF',
    providers: [
      { provider: 'MTN_MOMO_CIV', name: 'MTN MoMo', method: 'mom', currency: 'XOF' },
      { provider: 'ORANGE_CIV', name: 'Orange Money', method: 'orange', currency: 'XOF' },
      { provider: 'MOOV_CIV', name: 'Moov Money', method: 'moov', currency: 'XOF' },
      { provider: 'WAVE_CIV', name: 'Wave', method: 'wave', currency: 'XOF' },
    ],
  },
  {
    code: 'SEN', iso2: 'SN', name: 'Senegal', prefix: '221', currency: 'XOF',
    providers: [
      { provider: 'ORANGE_SEN', name: 'Orange Money', method: 'orange', currency: 'XOF' },
      { provider: 'FREE_SEN', name: 'Free Money', method: 'free', currency: 'XOF' },
      { provider: 'WAVE_SEN', name: 'Wave', method: 'wave', currency: 'XOF' },
    ],
  },
  {
    code: 'COD', iso2: 'CD', name: 'DR Congo', prefix: '243', currency: 'CDF',
    providers: [
      { provider: 'VODACOM_MPESA_COD', name: 'Vodacom M-PESA', method: 'vodacom', currency: 'CDF' },
      { provider: 'AIRTEL_COD', name: 'Airtel Money', method: 'airtel', currency: 'CDF' },
      { provider: 'ORANGE_COD', name: 'Orange Money', method: 'orange', currency: 'CDF' },
    ],
  },
  {
    code: 'BEN', iso2: 'BJ', name: 'Benin', prefix: '229', currency: 'XOF',
    providers: [
      { provider: 'MTN_MOMO_BEN', name: 'MTN MoMo', method: 'mom', currency: 'XOF' },
      { provider: 'MOOV_BEN', name: 'Moov Money', method: 'moov', currency: 'XOF' },
    ],
  },
  {
    code: 'TGO', iso2: 'TG', name: 'Togo', prefix: '228', currency: 'XOF',
    providers: [{ provider: 'MOOV_TGO', name: 'Moov Money', method: 'moov', currency: 'XOF' }],
  },
  {
    code: 'GHA', iso2: 'GH', name: 'Ghana', prefix: '233', currency: 'GHS',
    providers: [
      { provider: 'MTN_MOMO_GHA', name: 'MTN MoMo', method: 'mom', currency: 'GHS' },
      { provider: 'VODAFONE_GHA', name: 'Telecel Cash', method: 'vodafone', currency: 'GHS' },
      { provider: 'AIRTELTIGO_GHA', name: 'AirtelTigo', method: 'airtel', currency: 'GHS' },
    ],
  },
  {
    code: 'NGA', iso2: 'NG', name: 'Nigeria', prefix: '234', currency: 'NGN',
    providers: [
      { provider: 'MTN_MOMO_NGA', name: 'MTN MoMo', method: 'mom', currency: 'NGN' },
      { provider: 'AIRTEL_NGA', name: 'Airtel Money', method: 'airtel', currency: 'NGN' },
    ],
  },
  {
    code: 'MWI', iso2: 'MW', name: 'Malawi', prefix: '265', currency: 'MWK',
    providers: [
      { provider: 'AIRTEL_MWI', name: 'Airtel Money', method: 'airtel', currency: 'MWK' },
      { provider: 'TNM_MWI', name: 'TNM Mpamba', method: 'tnm', currency: 'MWK' },
    ],
  },
];

/** Convert an RWF ledger amount to the customer-facing currency, like the server. */
export function convertFromRwf(
  amountRwf: number,
  currency: string,
  rates?: Record<string, number> | null,
): number {
  const amount = Number(amountRwf) || 0;
  if (!amount) return 0;
  const code = String(currency || 'RWF').toUpperCase();
  if (code === 'RWF') return Math.round(amount);
  const rate = Number(rates?.[code] ?? FALLBACK_RATES[code] ?? 1);
  if (!Number.isFinite(rate) || rate <= 0) return Math.round(amount);
  return Math.max(1, Math.round(amount / rate));
}

export function paymentCountryToDialOption(country: PaymentCountryOption) {
  const fallback = countryByIso3(country.code);
  return {
    iso2: country.iso2 || fallback?.iso2 || country.code.slice(0, 2),
    name: country.name || fallback?.name || country.code,
    dial: country.prefix || fallback?.dial || '',
    code: country.code,
    currency: country.currency,
  };
}
