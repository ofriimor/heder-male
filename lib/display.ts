/** Shows a phone-based login as the phone number; a real address as-is. */
export function loginLabel(email: string) {
  const m = email.match(/^(\d+)@staff\.heder-male\.app$/);
  return m ? m[1].replace(/^(\d{3})(\d+)$/, '$1-$2') : email;
}
