/**
 * Mobile-web check used for mobile-only flows (app download step, app prompt).
 * iPadOS reports itself as desktop Safari, so a narrow viewport is also treated
 * as mobile.
 */
export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua);
  const narrow = typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 767px)').matches
    : window.innerWidth <= 767;
  return uaMobile || narrow;
}

/**
 * iOS/iPadOS detection. The iOS app is not on the App Store yet, so iOS
 * visitors should skip the "download the app" step and go straight to booking.
 * iPadOS 13+ reports a desktop Macintosh UA, so touch support is also checked.
 */
export function isIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}
