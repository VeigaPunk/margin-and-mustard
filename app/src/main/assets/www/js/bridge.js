// The native shell, when there is one. Every call is guarded so the game also runs in a plain browser.
const native = () => (typeof window !== 'undefined' && window.AndroidBridge) || null;

export const isApp = () => !!native();

export function haptic(kind) {
  const b = native();
  try {
    if (b && b.haptic) b.haptic(String(kind));
    else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(kind === 'heavy' ? 40 : 12);
  } catch (e) { /* a phone that cannot buzz is still a phone */ }
}

export function exitApp() {
  const b = native();
  try {
    if (b && b.exitApp) { b.exitApp(); return true; }
  } catch (e) { /* fall through */ }
  return false;
}

export function appVersion() {
  const b = native();
  try {
    if (b && b.getAppVersion) return String(b.getAppVersion());
  } catch (e) { /* fall through */ }
  return '1.0.0 (browser)';
}
