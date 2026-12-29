"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Puts a popup on top of everything, above any sticky bar, and holds the page
 * still behind it. Only ever shown after a tap, so it never renders on the server.
 */
export function Overlay({ children }: { children: ReactNode }) {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return createPortal(children, document.body);
}
