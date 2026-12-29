import type { CSSProperties } from "react";
import { uri } from "@/lib/art";

/** A decorative cut-out. Purely visual, so it is hidden from screen readers. */
export function Art({ svg, className = "", style }: { svg: string; className?: string; style?: CSSProperties }) {
  return <img src={uri(svg)} alt="" aria-hidden="true" draggable={false} decoding="sync" className={`art ${className}`} style={style} />;
}
