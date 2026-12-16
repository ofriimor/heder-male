/** Client helpers for passkey sign-in. */
export const bioName = () => {
  if (typeof navigator === 'undefined') return 'Face ID';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'Face ID';
  if (/Macintosh/.test(ua)) return 'Touch ID';
  return 'זיהוי ביומטרי';
};
export const deviceName = () => {
  if (typeof navigator === 'undefined') return 'מכשיר';
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'Windows';
  return 'מכשיר';
};
export async function bioAvailable() {
  try {
    return typeof window !== 'undefined' && !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}
export const PASSKEY_FLAG = 'mila_passkey';
