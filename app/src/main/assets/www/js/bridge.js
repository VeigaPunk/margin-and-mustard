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
  return '1.0.1 (browser)';
}

// ---- Records: the shell keeps a second copy of every save in app storage -----------------------

export function nativeSave(key, text) {
  const b = native();
  try {
    return !!(b && b.saveRecord && b.saveRecord(String(key), String(text)));
  } catch (e) {
    return false;
  }
}

export function nativeLoad(key) {
  const b = native();
  try {
    return b && b.loadRecord ? String(b.loadRecord(String(key)) || '') : '';
  } catch (e) {
    return '';
  }
}

export function nativeClear(key) {
  const b = native();
  try {
    if (b && b.clearRecord) b.clearRecord(String(key));
  } catch (e) { /* nothing to clear */ }
}

// ---- Manners ---------------------------------------------------------------------------------

let awake = null;
export function keepAwake(on) {
  if (awake === !!on) return;
  awake = !!on;
  const b = native();
  try {
    if (b && b.keepAwake) b.keepAwake(awake);
  } catch (e) { /* the screen may sleep */ }
}

export function otherAudioPlaying() {
  const b = native();
  try {
    return !!(b && b.otherAudioPlaying && b.otherAudioPlaying());
  } catch (e) {
    return false;
  }
}
