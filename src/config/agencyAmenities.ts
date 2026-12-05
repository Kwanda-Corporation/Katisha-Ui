import {
  Wifi,
  Sparkles,
  BatteryCharging,
  Droplets,
  Snowflake,
  Tv,
  Armchair,
  Toilet,
  Coffee,
  Luggage,
  type LucideIcon,
} from 'lucide-react';

export interface AgencyAmenityDef {
  /** Stable key stored on the agency document. */
  key: string;
  /** English label used by the admin dashboard. */
  label: string;
  /** Translation key used by the public website. */
  labelKey: string;
  icon: LucideIcon;
}

/**
 * Canonical comfort tags an admin can attach to a bus agency. The stored value
 * is the key, so new amenities can be added here without a database migration;
 * unknown keys are simply ignored by the public renderers.
 */
export const AGENCY_AMENITIES: AgencyAmenityDef[] = [
  { key: 'wifi', label: 'Free Wi-Fi', labelKey: 'agencies.amenityWifi', icon: Wifi },
  { key: 'clean', label: 'Clean cabin', labelKey: 'agencies.amenityClean', icon: Sparkles },
  { key: 'charging', label: 'Phone charging', labelKey: 'agencies.amenityCharging', icon: BatteryCharging },
  { key: 'water', label: 'Bottled water', labelKey: 'agencies.amenityWater', icon: Droplets },
  { key: 'ac', label: 'Air conditioning', labelKey: 'agencies.amenityAc', icon: Snowflake },
  { key: 'tv', label: 'Entertainment TV', labelKey: 'agencies.amenityTv', icon: Tv },
  { key: 'reclining', label: 'Reclining seats', labelKey: 'agencies.amenityReclining', icon: Armchair },
  { key: 'toilet', label: 'Onboard toilet', labelKey: 'agencies.amenityToilet', icon: Toilet },
  { key: 'refreshments', label: 'Refreshments', labelKey: 'agencies.amenityRefreshments', icon: Coffee },
  { key: 'luggage', label: 'Luggage help', labelKey: 'agencies.amenityLuggage', icon: Luggage },
];

const AMENITY_MAP = new Map(AGENCY_AMENITIES.map((a) => [a.key, a]));

export function amenityDef(key: string): AgencyAmenityDef | undefined {
  return AMENITY_MAP.get(key);
}
