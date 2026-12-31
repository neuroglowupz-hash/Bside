/**
 * Each service's real logo, from the official open icon sets: Simple Icons (CC0)
 * and, for the two it does not carry, Font Awesome Free brands (CC BY 4.0,
 * https://fontawesome.com/license/free). The marks belong to their owners and
 * are drawn as supplied, in the owner's own colour.
 */
import {
  siApple, siApplemusic, siBehance, siBuymeacoffee, siCaldotcom, siCalendly, siCashapp, siDiscord, siDribbble, siEtsy,
  siFacebook, siGithub, siGooglemaps, siGumroad, siInstagram, siKofi, siLetterboxd, siMedium, siMessenger, siMonzo,
  siOpencollective, siOpenstreetmap, siPatreon, siPaypal, siPinterest, siRazorpay, siReddit, siRevolut, siShopify,
  siSignal, siSnapchat, siSoundcloud, siSpotify, siStripe, siSubstack, siTelegram, siThreads, siTiktok, siTwitch,
  siVenmo, siVinted, siWaze, siWhatsapp, siWise, siX, siYoutube,
} from "simple-icons";
import { faAmazon, faLinkedinIn } from "@fortawesome/free-brands-svg-icons";

export interface Brand {
  name: string;
  /** The logo's outline, on a square or near-square board. */
  path: string;
  box: string;
  /** Tile behind the logo, and the logo's colour on it. */
  tile: string;
  ink: string;
}

type Mark = { title: string; path: string; hex: string };

/** Most logos sit in their own colour on white; a few are white on their colour, as their apps are. */
const mark = (icon: Mark, tile = "#fff", ink = `#${icon.hex}`, name = icon.title): Brand => ({ name, path: icon.path, box: "0 0 24 24", tile, ink });

const awesome = (icon: { icon: [number, number, unknown, unknown, string | string[]] }, name: string, tile: string): Brand => {
  const [width, height, , , path] = icon.icon;
  // A little room round the mark, so it sits the same size as the others.
  const side = Math.max(width, height);
  return { name, path: String(path), box: `${(width - side) / 2} ${(height - side) / 2} ${side} ${side}`, tile, ink: "#fff" };
};

const INSTAGRAM = "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)";

const BY_HOST: [string[], () => Brand][] = [
  [["instagram.com"], () => mark(siInstagram, INSTAGRAM, "#fff")],
  [["youtube.com", "youtu.be", "m.youtube.com", "music.youtube.com"], () => mark(siYoutube)],
  [["tiktok.com", "vm.tiktok.com"], () => mark(siTiktok, "#000", "#fff")],
  [["twitch.tv"], () => mark(siTwitch, "#9146ff", "#fff")],
  [["snapchat.com"], () => mark(siSnapchat, "#fffc00", "#000")],
  [["pinterest.com", "pin.it"], () => mark(siPinterest)],
  [["x.com", "twitter.com"], () => mark(siX, "#000", "#fff")],
  [["threads.net", "threads.com"], () => mark(siThreads, "#000", "#fff")],
  [["facebook.com", "fb.com", "fb.me"], () => mark(siFacebook)],
  [["linkedin.com"], () => awesome(faLinkedinIn as never, "LinkedIn", "#0a66c2")],
  [["reddit.com"], () => mark(siReddit)],
  [["github.com"], () => mark(siGithub)],
  [["open.spotify.com"], () => mark(siSpotify, "#000")],
  [["music.apple.com"], () => mark(siApplemusic)],
  [["soundcloud.com"], () => mark(siSoundcloud, "#ff5500", "#fff")],
  [["letterboxd.com", "boxd.it"], () => mark(siLetterboxd, "#202830", "#fff")],
  [["medium.com"], () => mark(siMedium)],
  [["substack.com"], () => mark(siSubstack)],
  [["behance.net"], () => mark(siBehance)],
  [["dribbble.com"], () => mark(siDribbble)],
  [["wa.me", "api.whatsapp.com", "chat.whatsapp.com", "whatsapp.com"], () => mark(siWhatsapp, "#25d366", "#fff")],
  [["t.me", "telegram.me"], () => mark(siTelegram)],
  [["signal.me", "signal.group"], () => mark(siSignal, "#3a76f0", "#fff")],
  [["m.me"], () => mark(siMessenger)],
  [["discord.gg", "discord.com"], () => mark(siDiscord, "#5865f2", "#fff")],
  [["paypal.me", "paypal.com"], () => mark(siPaypal)],
  [["buy.stripe.com"], () => mark(siStripe, "#635bff", "#fff")],
  [["rzp.io", "razorpay.me", "pages.razorpay.com"], () => mark(siRazorpay)],
  [["cash.app"], () => mark(siCashapp)],
  [["venmo.com"], () => mark(siVenmo)],
  [["revolut.me"], () => mark(siRevolut)],
  [["wise.com"], () => mark(siWise, "#9fe870", "#163300")],
  [["monzo.me"], () => mark(siMonzo)],
  [["ko-fi.com"], () => mark(siKofi)],
  [["buymeacoffee.com"], () => mark(siBuymeacoffee, "#ffdd00", "#000")],
  [["patreon.com"], () => mark(siPatreon)],
  [["opencollective.com"], () => mark(siOpencollective)],
  [["etsy.com"], () => mark(siEtsy)],
  [["gumroad.com"], () => mark(siGumroad)],
  [["vinted.com"], () => mark(siVinted)],
  [["amazon.com", "amazon.in", "amazon.co.uk", "amzn.to", "amzn.in"], () => awesome(faAmazon as never, "Amazon", "#131921")],
  [["calendly.com"], () => mark(siCalendly)],
  [["cal.com"], () => mark(siCaldotcom)],
  [["maps.app.goo.gl", "maps.google.com"], () => mark(siGooglemaps)],
  [["maps.apple.com"], () => mark(siApple, "#000", "#fff")],
  [["openstreetmap.org"], () => mark(siOpenstreetmap)],
  [["waze.com"], () => mark(siWaze)],
];

/** The service a link leads to, or null for an address with no logo of its own. */
export function brandFor(url: string): Brand | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if ((/^google\.[a-z.]+$/.test(host) || host === "goo.gl") && u.pathname.startsWith("/maps")) return mark(siGooglemaps);
  const found = BY_HOST.find(([hosts]) => hosts.includes(host));
  if (found) return found[1]();
  if (host.endsWith(".myshopify.com")) return mark(siShopify);
  if (host.endsWith(".etsy.com")) return mark(siEtsy);
  if (host.endsWith(".substack.com")) return mark(siSubstack);
  if (host.endsWith(".gumroad.com")) return mark(siGumroad);
  return null;
}
