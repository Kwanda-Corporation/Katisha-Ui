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
