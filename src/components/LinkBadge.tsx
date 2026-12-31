import { CalendarDays, Globe, Heart, Mail, MapPin, MessageCircle, Phone, ShoppingBag, Wallet } from "lucide-react";
import { brandFor } from "@/lib/brands";
import { kindOf, linkKind, type IconName } from "@/lib/links";

/** For addresses with no logo of their own. From the Lucide icon set. */
const PLAIN = { globe: Globe, mail: Mail, phone: Phone, pin: MapPin, wallet: Wallet, heart: Heart, bag: ShoppingBag, calendar: CalendarDays, bubble: MessageCircle } as const;

/** The square app icon beside a link: the real logo where there is one. */
export function LinkBadge({ url }: { url: string }) {
  const brand = brandFor(url);
  if (brand) {
    return (
      <span className="app-icon" style={{ background: brand.tile, color: brand.ink }}>
        <svg viewBox={brand.box} fill="currentColor" aria-hidden="true"><path d={brand.path} /></svg>
      </span>
    );
  }
  const kind = kindOf(linkKind(url));
  const Icon = PLAIN[kind.icon as IconName & keyof typeof PLAIN] ?? Globe;
  return (
    <span className={`app-icon plain tone-${kind.tone}`}>
      <Icon strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
