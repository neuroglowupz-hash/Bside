import type { IconName } from "@/lib/links";

const PATHS: Record<IconName, string> = {
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  play: "M8 5.5v13l11-6.5z",
  note: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  at: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 8v5.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20c.5-4 3-6 6-6s5.500 2 6 6M16 4.5a3.5 3.5 0 0 1 0 6.500M18 14.500c1.800.800 2.800 2.700 3 5.500",
  code: "M8.5 7 3.5 12l5 5M15.500 7l5 5-5 5",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3.500 3 14.500 0 18M12 3c-3 3.500-3 14.500 0 18",
  bubble: "M4 5h16v11H11l-5 4v-4H4zM8 10.500h.01M12 10.500h.01M16 10.500h.01",
  plane: "M21 4 3 11.500l6 2.500L18 7l-7 8.500V20l3-3.500 4 2.500z",
  phone: "M6.500 3.500 10 8 8 10.500c1.200 2.500 3 4.300 5.500 5.500L16 14l4.500 3.500c-.500 2-2 3.200-4 3C9.500 20 4 14.500 3.500 7.500c-.200-2 1-3.500 3-4Z",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  pin: "M12 21s7-6.200 7-11.500a7 7 0 1 0-14 0C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z",
  wallet: "M4 7h15v12H4zM4 7l11-3v3M19 11h-4a2 2 0 0 0 0 4h4",
  heart: "M12 20S4 15 4 9.500a4.200 4.200 0 0 1 8-1.800 4.200 4.200 0 0 1 8 1.800C20 15 12 20 12 20Z",
  bag: "M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3",
  calendar: "M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5M8 14.500h.01M12 14.500h.01M16 14.500h.01",
};

export function LinkIcon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
