export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

/** Addresses the app itself uses, so nobody can claim them. */
export const RESERVED = new Set([
  "edit", "make", "api", "auth", "admin", "login", "logout", "signup", "settings", "about", "help",
  "support", "terms", "privacy", "www", "bside", "sample", "kai", "favicon.ico", "robots.txt",
  "sitemap.xml", "_next",
]);

export const cleanUsername = (raw: string) => raw.toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 20);

export function usernameProblem(name: string): string | null {
  if (name.length < 3) return "Use at least 3 characters.";
  if (!USERNAME_RE.test(name)) return "Use small letters, numbers, dots or underscores.";
  if (!/[a-z0-9]/.test(name)) return "Include at least one letter or number.";
  if (RESERVED.has(name)) return "That name is kept for the site.";
  return null;
}
