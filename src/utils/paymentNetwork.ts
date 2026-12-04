/**
 * Mobile-money network detection.
 *
 * The customer never has to pick MTN vs Airtel: the network is determined by
 * the phone number they enter for payment. Rwanda is the primary market but the
 * same prefix table also covers the other East/Southern African countries in
 * the payment catalogue where MTN and Airtel both operate.
 *
 * Returns `null` when the number is too short or the prefix is not recognised,
 * so callers can keep their previous/default selection instead of guessing.
 */

export type PaymentNetwork = 'mtn' | 'airtel';

interface NetworkPrefixes {
  /** ISO3 country code. */
  country: string;
  /** International dialling prefix without '+'. */
  dial: string;
  mtn: string[];
  airtel: string[];
}

const NETWORKS: NetworkPrefixes[] = [
  // Rwanda — MTN 078/079, Airtel 072/073.
  { country: 'RWA', dial: '250', mtn: ['78', '79'], airtel: ['72', '73'] },
  // Uganda — MTN 076/077/078/039, Airtel 070/074/075/020.
  { country: 'UGA', dial: '256', mtn: ['76', '77', '78', '39'], airtel: ['70', '74', '75', '20'] },
  // Tanzania — MTN 065/067/071/077, Airtel 068/069/078/079.
  { country: 'TZA', dial: '255', mtn: ['65', '67', '71', '77'], airtel: ['68', '69', '78', '79'] },
  // Zambia — MTN 076/096, Airtel 077/097.
  { country: 'ZMB', dial: '260', mtn: ['76', '96'], airtel: ['77', '97'] },
];

function localPart(phone: string, dial: string): string {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  while (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith(dial)) digits = digits.slice(dial.length);
  if (digits.startsWith('0')) digits = digits.replace(/^0+/, '');
  return digits;
}

/**
 * Detect the mobile network from a phone number.
 *
 * @param phone Any spelling: `0788123456`, `788123456`, `+250788123456`, etc.
 * @param country Optional ISO3 code to avoid prefix collisions between
 *   countries. When omitted the dial code (or the first matching table) is
 *   used.
 */
export function detectPaymentNetwork(
  phone?: string | null,
  country?: string,
): PaymentNetwork | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;

  const candidates = country
    ? NETWORKS.filter(entry => entry.country === country.toUpperCase())
    : NETWORKS;

  for (const entry of candidates) {
    const local = localPart(digits, entry.dial);
    // A local mobile number is 9 digits; require at least the first two so an
    // incomplete number does not flip the selection while it is being typed.
    if (local.length < 2) continue;
    if (entry.airtel.includes(local.slice(0, 2))) return 'airtel';
    if (entry.mtn.includes(local.slice(0, 2))) return 'mtn';
  }
  return null;
}

/** Map a detected network to the stored payment-method value. */
export function paymentMethodForNetwork(network: PaymentNetwork | null): 'mom' | 'airtel' {
  return network === 'airtel' ? 'airtel' : 'mom';
}
