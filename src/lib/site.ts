/** The full address of a page, as you would paste it to a friend. */
export function pageLink(username: string): string {
  const origin = window.location.origin;
  // The preview runs from a borrowed address, so it shows the real one instead.
  const real = origin.startsWith("http") && !document.documentElement.dataset.noembed;
  return `${real ? origin : "https://mybside.in"}/${username}`;
}

/** Opens WhatsApp with the message typed in, ready to pick who gets it. */
export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
