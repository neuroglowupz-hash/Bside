/**
 * All stickers and backdrop art, drawn here as SVG so nothing is downloaded and
 * the same pieces work in the page, in CSS backgrounds and on the story card.
 */
const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

export const uri = (markup: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
export const cssUrl = (markup: string) => `url("${uri(markup)}")`;

const petals = (n: number, make: (deg: number) => string) =>
  Array.from({ length: n }, (_, i) => make((360 / n) * i)).join("");

export const plumeria = () =>
  svg(120, 120, `
  <defs><radialGradient id="p" cx="60" cy="60" r="52" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#e79b2c"/><stop offset=".25" stop-color="#f7d457"/>
    <stop offset=".55" stop-color="#fff6d8"/><stop offset="1" stop-color="#fffdf6"/></radialGradient></defs>
  ${petals(5, (d) => `<path transform="rotate(${d} 60 60)" d="M60 60C34 50 30 14 52 9c17-3 33 10 31 28-1 12-11 20-23 23z" fill="url(#p)" stroke="#fffdf6" stroke-width="5" stroke-linejoin="round"/>`)}
  ${petals(5, (d) => `<path transform="rotate(${d} 60 60)" d="M60 58C52 42 52 30 58 18" fill="none" stroke="#e6c98a" stroke-width="1" opacity=".7"/>`)}
  <circle cx="60" cy="60" r="5" fill="#c9741c"/>`);

export const daisy = () =>
  svg(80, 80, `
  ${petals(14, (d) => `<ellipse transform="rotate(${d} 40 40)" cx="40" cy="19" rx="6.2" ry="17" fill="#fffdf4" stroke="#e8e2cf" stroke-width=".8"/>`)}
  <circle cx="40" cy="40" r="10.5" fill="#f2bd2f"/><circle cx="37" cy="37" r="5" fill="#ffd95a" opacity=".8"/>
  <circle cx="43" cy="43" r="2" fill="#c98d12"/>`);

export const clover = () =>
  svg(100, 110, `
  <path d="M50 56c4 20 3 34-8 50" fill="none" stroke="#4f6b2a" stroke-width="5" stroke-linecap="round"/>
  ${[0, 90, 180, 270].map((d) => `<g transform="rotate(${d + 45} 50 48)"><path d="M50 48C36 38 22 24 34 13c7-6 15-1 16 7 1-8 9-13 16-7 12 11-2 25-16 35z" fill="#7d9a45" stroke="#f8f4e6" stroke-width="4" stroke-linejoin="round"/><path d="M50 45V22" stroke="#a9c172" stroke-width="1.5" fill="none"/></g>`).join("")}
  <circle cx="50" cy="48" r="4" fill="#4f6b2a"/>`);

export const waxSeal = (color = "#6b7a3a") =>
  svg(112, 112, `<g transform="translate(6 6)">
  <path d="M50 4c10-2 14 8 24 9s15 9 13 18 10 13 8 23-11 11-11 21-9 18-19 16-14 9-24 5-18 1-23-8-17-9-16-20-8-16-3-25 1-19 11-23S35 7 50 4z" fill="${color}"/>
  <circle cx="50" cy="50" r="29" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="4"/>
  <circle cx="50" cy="52" r="29" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>
  <text x="50" y="65" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="44" fill="#000" fill-opacity=".38">b</text>
  <text x="49" y="63.5" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="44" fill="#fff" fill-opacity=".34">b</text>
  <path d="M22 30c6-10 16-17 28-18" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/></g>`);

export const satinBow = (c = "#c4777a", dark = "#94494f", light = "#e9aeb0") =>
  svg(160, 120, `
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${c}"/><stop offset=".7" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
  <path d="M74 52C64 68 46 90 34 114l13-6 8 10C62 96 72 74 84 58z" fill="url(#s)"/>
  <path d="M86 52c10 16 26 36 42 56l-14-3-6 11C98 92 86 72 76 58z" fill="url(#s)"/>
  <path d="M76 46C56 18 24 6 12 22 2 38 14 66 30 68c16 1 34-10 46-16z" fill="url(#s)"/>
  <path d="M84 46c20-28 52-40 64-24 10 16-2 44-18 46-16 1-34-10-46-16z" fill="url(#s)"/>
  <path d="M74 48C58 36 40 28 28 30M86 48c16-12 34-20 46-18M75 53C60 56 46 62 34 60M85 53c15 3 29 9 41 7" fill="none" stroke="${dark}" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
  <rect x="68" y="38" width="24" height="24" rx="9" fill="url(#s)" stroke="${dark}" stroke-opacity=".5"/>`);

export const clothespin = () =>
  svg(34, 92, `
  <defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a97a46"/><stop offset=".4" stop-color="#e2bd85"/><stop offset="1" stop-color="#b98a52"/></linearGradient></defs>
  <path d="M4 4c0-3 10-3 11 0l1 82c-1 5-7 5-9 1z" fill="url(#w)" stroke="#83592e" stroke-width=".8"/>
  <path d="M19 4c1-3 11-3 11 0l-3 83c-2 4-8 4-9-1z" fill="url(#w)" stroke="#83592e" stroke-width=".8"/>
  <path d="M9 12v64M25 12l-2 62" stroke="#8d6236" stroke-width=".6" opacity=".55" fill="none"/>
  <rect x="2" y="34" width="30" height="9" rx="4" fill="#9aa0a6"/><rect x="2" y="35" width="30" height="3" rx="1.5" fill="#e4e7ea"/>
  <circle cx="17" cy="38.500" r="6" fill="none" stroke="#6f757b" stroke-width="2.200"/>`);

export const paperStar = (fill = "#d9632b") =>
  svg(100, 100, `
  <path d="M50 5l12 29 32 2-25 20 9 32-28-18-27 19 8-32L6 37l32-3z" fill="${fill}" stroke="#fbf6e8" stroke-width="6" stroke-linejoin="round"/>
  <path d="M50 5v65L23 89l8-32L6 37l32-3z" fill="#000" opacity=".09"/>`);

export const postageStamp = () => {
  const holes: string[] = [];
  for (let x = 6; x <= 94; x += 11) holes.push(`<circle cx="${x}" cy="0" r="4"/><circle cx="${x}" cy="120" r="4"/>`);
  for (let y = 5; y <= 115; y += 11) holes.push(`<circle cx="0" cy="${y}" r="4"/><circle cx="100" cy="${y}" r="4"/>`);
  return svg(100, 120, `
  <mask id="m"><rect width="100" height="120" fill="#fff"/><g fill="#000">${holes.join("")}</g></mask>
  <g mask="url(#m)"><rect width="100" height="120" fill="#fbf7ea"/>
  <rect x="11" y="11" width="78" height="80" fill="#e9b872"/>
  <circle cx="50" cy="55" r="18" fill="#f8e3a3"/>
  <path d="M11 62c20-8 36 6 52 0s18-4 26-2v31H11z" fill="#3f6f86"/>
  <path d="M11 74c18-4 34 6 52 2s18-2 26 0v15H11z" fill="#2f4f66"/>
  <text x="14" y="108" font-family="Courier New,monospace" font-size="11" fill="#3b2a20">bside post</text>
  <text x="86" y="25" text-anchor="end" font-family="Georgia,serif" font-style="italic" font-size="14" fill="#3b2a20">14</text></g>`);
};

export const cloud = () =>
  svg(240, 120, `
  <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#dcebf6"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
  <path filter="url(#b)" d="M38 96c-30 2-36-38-8-42-2-24 28-34 44-20 8-30 62-34 74-2 18-12 46-2 46 20 34-4 46 40 10 44z" fill="url(#c)"/>`);

export const hills = () =>
  svg(430, 190, `
  <defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d27c"/><stop offset="1" stop-color="#83a84d"/></linearGradient>
  <linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93b857"/><stop offset="1" stop-color="#557a32"/></linearGradient></defs>
  <path d="M0 78C70 22 150 26 225 74S360 40 430 34v156H0z" fill="url(#a)"/>
  <path d="M0 126c80-44 160-18 230 6s140-40 200-38v96H0z" fill="url(#d)"/>
  ${Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 97) % 430}" cy="${138 + ((i * 53) % 48)}" r="${1.2 + (i % 3) * 0.6}" fill="${i % 4 === 0 ? "#f6d14b" : "#fdfaf0"}" opacity=".9"/>`).join("")}`);

/** Repeating lawn with a few daisies, used behind the Y2K desk. */
export const lawn = () => {
  const blades = Array.from({ length: 150 }, (_, i) => {
    const x = (i * 67 + (i % 7) * 11) % 220;
    const y = (i * 41 + (i % 5) * 29) % 220;
    const lean = ((i % 9) - 4) * 2;
    const tone = ["#3f6b24", "#78a843", "#8fbc52", "#4f7f2c"][i % 4];
    return `<path d="M${x} ${y + 16}q${lean / 3}-10 ${lean}-18" stroke="${tone}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }).join("");
  const flower = (x: number, y: number, k: number) =>
    `<g transform="translate(${x} ${y}) scale(${k})">${petals(12, (d) => `<ellipse transform="rotate(${d})" cy="-9" rx="3" ry="8" fill="#fffcef"/>`)}<circle r="4.6" fill="#f2bd2f"/></g>`;
  return svg(220, 220, `<rect width="220" height="220" fill="#5c8b33"/>${blades}${flower(36, 44, 1.15)}${flower(160, 118, 0.85)}${flower(82, 182, 0.7)}${flower(196, 22, 0.55)}`);
};

export const fern = () =>
  svg(120, 220, `
  <path d="M62 216C58 150 60 80 82 8" fill="none" stroke="#7c8a52" stroke-width="2.5"/>
  ${Array.from({ length: 11 }, (_, i) => {
    const y = 200 - i * 17;
    const x = 60 + i * i * 0.17;
    const len = 46 - i * 3.2;
    return `<path d="M${x} ${y}q${-len / 2}-${len / 2.4} ${-len}-6q${len / 2}-4 ${len} 6" fill="#8b9a5c" opacity=".85"/><path d="M${x} ${y - 6}q${len / 2}-${len / 2.4} ${len}-10q${-len / 2} 0 ${-len} 10" fill="#9aa86a" opacity=".8"/>`;
  }).join("")}`);

export const heartCharm = () =>
  svg(60, 90, `
  <path d="M30 0v34" stroke="#b08d57" stroke-width="2"/><circle cx="30" cy="34" r="5" fill="none" stroke="#b08d57" stroke-width="2.5"/>
  <path d="M30 86C8 70 2 58 8 47c5-9 18-8 22 2 4-10 17-11 22-2 6 11 0 23-22 39z" fill="#c4565f" stroke="#fff6ec" stroke-width="3"/>
  <ellipse cx="18" cy="52" rx="4" ry="6" fill="#fff" opacity=".45" transform="rotate(35 18 52)"/>`);

export const cherryCharm = () =>
  svg(70, 90, `
  <path d="M35 0v18" stroke="#b08d57" stroke-width="2"/>
  <path d="M35 18C30 36 22 46 18 62M35 18c6 20 12 30 18 40" fill="none" stroke="#5a7a2e" stroke-width="3"/>
  <path d="M35 18c8-12 22-10 27-4-8 10-18 11-27 4z" fill="#6f9a3a"/>
  <circle cx="18" cy="70" r="14" fill="#b8323c"/><circle cx="52" cy="66" r="14" fill="#c9434b"/>
  <circle cx="13" cy="65" r="4" fill="#fff" opacity=".5"/><circle cx="47" cy="61" r="4" fill="#fff" opacity=".5"/>`);

export const typewriter = () => {
  const keys: string[] = [];
  [[10, 52, 96], [9, 66, 118], [8, 82, 141]].forEach(([n, x, y]) => {
    for (let i = 0; i < n; i++) {
      const cx = x + i * ((390 - x * 2) / (n - 1));
      keys.push(`<circle cx="${cx}" cy="${y + 3}" r="12" fill="#3e5666"/><circle cx="${cx}" cy="${y}" r="12" fill="#f4efe0" stroke="#8a949b" stroke-width="2.5"/><circle cx="${cx}" cy="${y}" r="3" fill="#6b6259" opacity=".55"/>`);
    }
  });
  return svg(390, 190, `
  <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4dbe9"/><stop offset=".5" stop-color="#a3c3d9"/><stop offset="1" stop-color="#7ea3bd"/></linearGradient></defs>
  <rect x="6" y="12" width="378" height="22" rx="11" fill="#4a4f55"/><rect x="14" y="16" width="362" height="5" rx="2.5" fill="#8b9299"/>
  <circle cx="14" cy="23" r="14" fill="#d8dde2" stroke="#7d858c" stroke-width="2"/><circle cx="376" cy="23" r="14" fill="#d8dde2" stroke="#7d858c" stroke-width="2"/>
  <path d="M40 30h310c14 0 22 8 26 22l12 112c2 14-6 22-20 22H22c-14 0-22-8-20-22l12-112c4-14 12-22 26-22z" fill="url(#t)"/>
  <path d="M44 38h302" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
  <path d="M62 44h266l8 30H54z" fill="#5d7788"/>
  ${Array.from({ length: 23 }, (_, i) => `<path d="M${195 + (i - 11) * 3} 74L${195 + (i - 11) * 11} 47" stroke="#d8dde2" stroke-width="1.4"/>`).join("")}
  <rect x="160" y="50" width="70" height="16" rx="3" fill="#f4efe0"/><text x="195" y="62" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="12" fill="#3b2a20">bside</text>
  ${keys.join("")}
  <rect x="118" y="164" width="154" height="13" rx="6.500" fill="#f4efe0" stroke="#8a949b" stroke-width="2"/>`);
};

/** Small drawings for the link stamps. These are our own motifs, not brand logos. */
export const linkMotif = (kind: string, ink: string) => {
  const p: Record<string, string> = {
    instagram: `<rect x="8" y="16" width="44" height="32" rx="5"/><path d="M20 16l4-6h12l4 6"/><circle cx="30" cy="32" r="9"/>`,
    spotify: `<path d="M22 44V14l24-5v29"/><ellipse cx="16" cy="44" rx="7" ry="5"/><ellipse cx="40" cy="39" rx="7" ry="5"/>`,
    x: `<path d="M10 40l40-22-12 30-7-11z"/><path d="M31 37l19-19"/>`,
    youtube: `<rect x="8" y="13" width="44" height="34" rx="8"/><path d="M25 22l14 8-14 8z"/>`,
    letterboxd: `<rect x="10" y="24" width="40" height="24"/><path d="M10 24l38-12 2 8-38 12M20 21l6 7M34 17l6 6"/>`,
    custom: `<path d="M26 34l10-10M22 28l-7 7a9 9 0 0013 13l7-7M38 32l7-7a9 9 0 00-13-13l-7 7"/>`,
  };
  return svg(60, 60, `<g fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${p[kind] ?? p.custom}</g>`);
};

export const envelope = () =>
  svg(160, 112, `
  <rect x="4" y="8" width="152" height="98" rx="6" fill="#e8d5ab" stroke="#bfa471" stroke-width="2"/>
  <path d="M5 104L66 54M155 104L94 54" stroke="#bfa471" stroke-width="2" fill="none"/>
  <path d="M5 11l75 62 75-62c-2-2-4-3-7-3H12c-3 0-5 1-7 3z" fill="#f2e2ba" stroke="#bfa471" stroke-width="2" stroke-linejoin="round"/>
  <path d="M80 57c5-2 8 3 13 4s8 5 6 10 4 7 1 12-8 3-11 7-9 3-13 1-10 0-11-5-7-7-5-12-1-9 4-11 9-7 16-6z" fill="#9d4a45"/>
  <text x="80" y="84" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="22" fill="#f6dccb">b</text>`);

export const barcode = () => {
  let x = 4;
  const bars = [3, 1, 1, 2, 4, 1, 2, 1, 1, 3, 2, 1, 4, 2, 1, 1, 3, 1, 2, 2, 1, 4, 1, 2, 3, 1]
    .map((w, i) => {
      const bar = i % 2 === 0 ? `<rect x="${x}" y="4" width="${w * 2}" height="38" fill="#3b2a20"/>` : "";
      x += w * 2 + 1;
      return bar;
    })
    .join("");
  return svg(x + 4, 58, `<rect width="${x + 4}" height="58" fill="#fffdf5"/>${bars}<text x="${(x + 4) / 2}" y="54" text-anchor="middle" font-family="Courier New,monospace" font-size="10" fill="#3b2a20">bside no. 05</text>`);
};

/** Photo corners, as used to hold prints in an old album. */
export const photoCorner = () => svg(30, 30, `<path d="M0 0h30L0 30z" fill="#6b5a45"/><path d="M4 4h16L4 20z" fill="#857259"/>`);

export const goldStar = () => paperStar("#e3ad2f");
