import type { ReactNode } from "react";
import { Art } from "./Art";
import { cloud, fern, hills, paperStar, plumeria } from "@/lib/art";
import type { ThemeId } from "@/lib/types";

function Scenery({ theme }: { theme: ThemeId }) {
  if (theme === "summer_clothesline") {
    return (
      <div className="scenery" aria-hidden="true">
        <Art svg={cloud()} className="cloud cloud-1" />
        <Art svg={cloud()} className="cloud cloud-2" />
        <Art svg={cloud()} className="cloud cloud-3" />
        <Art svg={hills()} className="hills" />
      </div>
    );
  }
  if (theme === "open_journal") {
    return (
      <div className="scenery" aria-hidden="true">
        <Art svg={fern()} className="fern fern-1" />
        <Art svg={fern()} className="fern fern-2" />
      </div>
    );
  }
  // Clean Y2K has a plain backdrop on purpose.
  if (theme === "y2k_daisy") return null;
  return (
    <div className="scenery" aria-hidden="true">
      <Art svg={paperStar()} className="zine-star z1" />
      <Art svg={paperStar("#f2c76b")} className="zine-star z2" />
      <Art svg={plumeria()} className="zine-flower" />
    </div>
  );
}

/** The 430px scrapbook itself, dressed for one theme. */
export function Sheet({ theme, children, className = "" }: { theme: ThemeId; children: ReactNode; className?: string }) {
  return (
    <div className={`sheet theme-${theme} ${className}`}>
      <Scenery theme={theme} />
      <div className="page">{children}</div>
    </div>
  );
}

/** Phone: just the sheet. Desktop: the sheet centred over a soft, blurred copy of its backdrop. */
export function Stage({ theme, children, as: Tag = "main" }: { theme: ThemeId; children: ReactNode; as?: "main" | "div" }) {
  return (
    <Tag className={`stage theme-${theme}`}>
      <div className="backdrop" aria-hidden="true" />
      <Sheet theme={theme}>{children}</Sheet>
    </Tag>
  );
}
