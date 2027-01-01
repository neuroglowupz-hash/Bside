import { clothespin, hills, cloud, fern, paperStar, plumeria, satinBow, uri, waxSeal } from "./art";
import { paintDoodle } from "./doodle";
import { titleFor } from "./quiz";
import { SLAM_FIELDS, type Photo, type Profile, type QuizScore, type ThemeId, type WallEntry } from "./types";

export const CARD_W = 1080;
export const CARD_H = 1920;

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

type Ctx = CanvasRenderingContext2D;

function shadow(ctx: Ctx, on: boolean) {
  ctx.shadowColor = on ? "rgba(0,0,0,0.26)" : "transparent";
  ctx.shadowBlur = on ? 34 : 0;
  ctx.shadowOffsetY = on ? 16 : 0;
}

function sheetOfPaper(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) {
  shadow(ctx, true);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  shadow(ctx, false);
}

/** Draw an image so it fills the box, trimming the long side. */
function cover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function fit(ctx: Ctx, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let out = text;
  while (out.length && ctx.measureText(`${out}…`).width > max) out = out.slice(0, -1);
  return `${out}…`;
}

async function background(ctx: Ctx, theme: ThemeId) {
  const paint = async (markup: string, x: number, y: number, w: number, h: number) => {
    const img = await load(uri(markup));
    if (img) ctx.drawImage(img, x, y, w, h);
  };
  if (theme === "summer_clothesline") {
    const sky = ctx.createLinearGradient(0, 0, 0, CARD_H);
    sky.addColorStop(0, "#79b4e6");
    sky.addColorStop(0.6, "#cfe7f7");
    sky.addColorStop(1, "#eef5dc");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    await paint(cloud(), -60, 80, 520, 260);
    await paint(cloud(), 660, 250, 480, 240);
    await paint(cloud(), 40, 900, 360, 180);
    await paint(hills(), 0, CARD_H - 478, CARD_W, 478);
  } else if (theme === "y2k_daisy") {
    ctx.fillStyle = "#e6f3ff";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
  } else if (theme === "tokyo_zine") {
    const dusk = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    dusk.addColorStop(0, "#f7d08a");
    dusk.addColorStop(1, "#d9632b");
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    sheetOfPaper(ctx, 60, 60, CARD_W - 120, CARD_H - 120, "#f8f1df");
  } else {
    ctx.fillStyle = "#d9ddc3";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.strokeStyle = "rgba(92,108,60,0.18)";
    ctx.lineWidth = 2;
    for (let v = 0; v < CARD_H; v += 54) {
      ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(CARD_W, v); ctx.moveTo(v, 0); ctx.lineTo(v, CARD_H); ctx.stroke();
    }
    sheetOfPaper(ctx, 55, 70, CARD_W - 110, CARD_H - 140, "#f6f1e3");
    const spine = ctx.createLinearGradient(CARD_W / 2 - 60, 0, CARD_W / 2 + 60, 0);
    spine.addColorStop(0, "rgba(90,60,30,0)");
    spine.addColorStop(0.5, "rgba(90,60,30,0.13)");
    spine.addColorStop(1, "rgba(90,60,30,0)");
    ctx.fillStyle = spine;
    ctx.fillRect(CARD_W / 2 - 60, 70, 120, CARD_H - 140);
    await paint(fern(), -20, 1380, 250, 458);
  }
}

async function fonts(theme: ThemeId) {
  const root = getComputedStyle(document.documentElement);
  // Clean Y2K has its own two typefaces.
  const clean = theme === "y2k_daisy";
  const sans = `${root.getPropertyValue("--font-geist").trim() || "system-ui"}, sans-serif`;
  const pixel = `${root.getPropertyValue("--font-pixelify").trim() || "Pixelify Sans"}, monospace`;
  const serif = clean ? pixel : root.getPropertyValue("--serif").trim() || "serif";
  const hand = clean ? sans : root.getPropertyValue("--hand").trim() || "cursive";
  const mono = clean ? sans : root.getPropertyValue("--mono").trim() || "monospace";
  await Promise.all(
    [`italic 72px ${serif}`, `56px ${hand}`, `36px ${mono}`].map((f) => document.fonts.load(f).catch(() => [])),
  );
  return { serif, hand, mono };
}

/** Break text into lines no wider than max, splitting very long words. */
function wrap(ctx: Ctx, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (ctx.measureText(word).width > max) {
      let cut = word.length - 1;
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > max) cut--;
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** One wall note as a story, with the page's link under it. */
export async function drawNoteCard(canvas: HTMLCanvasElement, profile: Profile, entry: WallEntry) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");
  const { theme } = profile;
  const { serif, hand, mono } = await fonts(theme);
  await background(ctx, theme);

  const busy = theme === "summer_clothesline";
  const clean = theme === "y2k_daisy";
  if (busy) sheetOfPaper(ctx, 130, 150, 820, 170, "#fbf7ea");
  ctx.textAlign = "center";
  ctx.fillStyle = theme === "tokyo_zine" ? "#c2521f" : "#3b2a20";
  ctx.font = clean ? `600 60px ${serif}` : `italic 72px ${serif}`;
  ctx.fillText(fit(ctx, `a note for ${profile.display_name || profile.username}`, 760), CARD_W / 2, 262);

  const paper = clean ? "#fff" : entry.paper_style === "ticket" ? "#edd69f" : entry.paper_style === "postcard" ? "#fdfaf0" : "#fdf8e6";
  ctx.save();
  ctx.translate(CARD_W / 2, 900);
  ctx.rotate((-2 * Math.PI) / 180);
  sheetOfPaper(ctx, -420, -480, 840, 960, paper);
  if (!clean) {
    ctx.fillStyle = "rgba(228,208,150,0.85)";
    ctx.fillRect(-130, -510, 260, 66);
  }
  ctx.strokeStyle = "rgba(96,124,150,0.22)";
  ctx.lineWidth = 3;
  for (let y = -330; y < 400; y += 96) { ctx.beginPath(); ctx.moveTo(-380, y); ctx.lineTo(380, y); ctx.stroke(); }

  ctx.fillStyle = "#6f5d4e";
  let top = -390;
  if (entry.answer_to) {
    ctx.font = `34px ${mono}`;
    for (const line of wrap(ctx, `asked: ${entry.answer_to}`, 720).slice(0, 3)) { ctx.fillText(line, 0, top); top += 46; }
  }
  ctx.fillStyle = "#3b2a20";
  if (entry.entry_type === "slam") {
    for (const f of SLAM_FIELDS) {
      const answer = entry.slam?.[f.key];
      if (!answer || top > 300) continue;
      ctx.fillStyle = "#6f5d4e";
      ctx.font = `30px ${mono}`;
      ctx.fillText(f.ask, 0, top);
      ctx.fillStyle = "#3b2a20";
      // Long answers are written smaller before they are ever cut.
      let size = 60;
      ctx.font = `${size}px ${hand}`;
      while (size > 40 && ctx.measureText(answer).width > 720) ctx.font = `${(size -= 4)}px ${hand}`;
      ctx.fillText(fit(ctx, answer, 720), 0, top + 66);
      top += 144;
    }
  } else if (entry.entry_type === "doodle" && entry.doodle_data) {
    const pad = document.createElement("canvas");
    pad.width = 900;
    pad.height = 600;
    const p = pad.getContext("2d");
    if (p) { paintDoodle(p, entry.doodle_data, 900, 600); ctx.drawImage(pad, -360, -270, 720, 480); }
  } else {
    let size = 104;
    let lines: string[] = [];
    do {
      ctx.font = `${size}px ${entry.entry_type === "song" ? serif : hand}`;
      lines = wrap(ctx, entry.content, 720);
      size -= 8;
    } while (lines.length * size * 1.25 > 560 && size > 48);
    const step = (size + 8) * 1.2;
    let y = -((lines.length - 1) * step) / 2 + 10;
    for (const line of lines) { ctx.fillText(line, 0, y); y += step; }
  }
  ctx.fillStyle = "#6f5d4e";
  ctx.font = `38px ${mono}`;
  ctx.fillText(fit(ctx, `from ${entry.author_name || "anon"}`, 700), 0, 420);
  ctx.restore();

  const sticker = theme === "y2k_daisy" ? null : await load(uri(theme === "tokyo_zine" ? paperStar() : theme === "open_journal" ? waxSeal() : plumeria()));
  if (sticker) { shadow(ctx, true); ctx.drawImage(sticker, 820, 1300, 190, 190); shadow(ctx, false); }

  if (busy) sheetOfPaper(ctx, 130, 1560, 820, 230, "#fbf7ea");
  ctx.textAlign = "center";
  ctx.fillStyle = "#3b2a20";
  ctx.font = `italic 68px ${serif}`;
  ctx.fillText("leave me one too", CARD_W / 2, 1660);
  ctx.font = `40px ${mono}`;
  ctx.fillText(`mybside.in/${profile.username}`, CARD_W / 2, 1740);
}

/** Clean Y2K cards are white, navy and blue; the other looks keep their paper. */
function cardColours(theme: ThemeId, serif: string) {
  const clean = theme === "y2k_daisy";
  return {
    paper: clean ? "#ffffff" : "#fbf8ef",
    ink: clean ? "#0f1a30" : "#3b2a20",
    accent: clean ? "#1b63c4" : "#9d4a45",
    heading: (size: number) => (clean ? `600 ${size}px ${serif}` : `italic ${size}px ${serif}`),
  };
}

/** "I am their Inner circle", with a dare to do better. */
export async function drawScoreCard(canvas: HTMLCanvasElement, profile: Profile, result: QuizScore) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");
  const { serif, hand, mono } = await fonts(profile.theme);
  await background(ctx, profile.theme);
  const { paper, ink, accent, heading } = cardColours(profile.theme, serif);
  sheetOfPaper(ctx, 130, 420, 820, 1000, paper);
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `52px ${hand}`;
  ctx.fillText(fit(ctx, `How well do I know ${profile.display_name || profile.username}?`, 740), CARD_W / 2, 545);
  ctx.fillStyle = accent;
  ctx.font = heading(104);
  const title = wrap(ctx, titleFor(result.score, result.total).title, 740).slice(0, 2);
  title.forEach((line, i) => ctx.fillText(line, CARD_W / 2, (title.length > 1 ? 690 : 740) + i * 112));
  ctx.fillStyle = ink;
  ctx.font = heading(260);
  ctx.fillText(`${result.score}/${result.total}`, CARD_W / 2, 1080);
  ctx.font = `58px ${hand}`;
  ctx.fillText(fit(ctx, result.score === result.total ? "Bet you can't match it." : "Think you can beat me?", 740), CARD_W / 2, 1230);
  ctx.fillStyle = accent;
  ctx.font = `40px ${mono}`;
  ctx.fillText(fit(ctx, `mybside.in/${profile.username}/quiz`, 760), CARD_W / 2, 1340);
}

/** The owner's own story: one of their questions, and where to answer it. */
export async function drawQuizCard(canvas: HTMLCanvasElement, profile: Profile, question: string, total: number) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");
  const { serif, hand, mono } = await fonts(profile.theme);
  await background(ctx, profile.theme);
  const { paper, ink, accent, heading } = cardColours(profile.theme, serif);
  sheetOfPaper(ctx, 130, 420, 820, 1000, paper);
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = heading(72);
  ctx.fillText("How well do you", CARD_W / 2, 580);
  ctx.fillText("know me?", CARD_W / 2, 670);
  ctx.fillStyle = accent;
  ctx.font = `62px ${hand}`;
  wrap(ctx, question, 700).slice(0, 4).forEach((line, i) => ctx.fillText(line, CARD_W / 2, 840 + i * 86));
  ctx.fillStyle = ink;
  ctx.font = `48px ${hand}`;
  ctx.fillText(`${total} ${total === 1 ? "question" : "questions"}. One go.`, CARD_W / 2, 1230);
  ctx.font = `40px ${mono}`;
  ctx.fillText(fit(ctx, `mybside.in/${profile.username}/quiz`, 760), CARD_W / 2, 1340);
}

/** Up to six notes from the wall as one keepsake picture. */
export async function drawWallPoster(canvas: HTMLCanvasElement, profile: Profile, entries: WallEntry[]) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");
  const { serif, hand, mono } = await fonts(profile.theme);
  await background(ctx, profile.theme);
  const clean = profile.theme === "y2k_daisy";
  sheetOfPaper(ctx, 130, 110, 820, 200, clean ? "#fff" : "#fbf7ea");
  ctx.textAlign = "center";
  ctx.fillStyle = "#3b2a20";
  ctx.font = `italic 80px ${serif}`;
  ctx.fillText("what they wrote", CARD_W / 2, 205);
  ctx.font = `36px ${mono}`;
  ctx.fillText(`mybside.in/${profile.username}`, CARD_W / 2, 272);
  const papers = clean ? ["#fff"] : ["#fdf8e6", "#edd69f", "#f4e3da", "#e4ead6"];
  entries.slice(0, 6).forEach((entry, i) => {
    const x = 90 + (i % 2) * 480;
    const y = 370 + Math.floor(i / 2) * 480;
    ctx.save();
    ctx.translate(x + 210, y + 215);
    ctx.rotate(((i % 2 ? 2 : -2) * Math.PI) / 180);
    sheetOfPaper(ctx, -210, -215, 420, 430, papers[i % papers.length]);
    ctx.fillStyle = "#3b2a20";
    ctx.font = `50px ${hand}`;
    const words =
      entry.content || (entry.entry_type === "slam" ? SLAM_FIELDS.map((f) => entry.slam?.[f.key]).filter(Boolean).join(". ") : "drew you something");
    const lines = wrap(ctx, words, 360);
    if (lines.length > 5) lines[4] = fit(ctx, `${lines[4]}…`, 360);
    lines.slice(0, 5).forEach((line, n) => ctx.fillText(line, 0, -130 + n * 62));
    ctx.fillStyle = "#6f5d4e";
    ctx.font = `30px ${mono}`;
    ctx.fillText(fit(ctx, `from ${entry.author_name || "anon"}`, 360), 0, 185);
    ctx.restore();
  });
}

/** A box with rounded corners, filled with one colour or a top-to-bottom blend. */
function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, stops: string | [number, string][]) {
  if (typeof stops === "string") ctx.fillStyle = stops;
  else {
    const blend = ctx.createLinearGradient(0, y, 0, y + h);
    for (const [at, colour] of stops) blend.addColorStop(at, colour);
    ctx.fillStyle = blend;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

const CHROME: [number, string][] = [[0, "#fdfeff"], [0.4, "#d8e3f1"], [0.52, "#a9bcd8"], [1, "#eef4fb"]];
const GLOSS: [number, string][] = [[0, "#6db8ff"], [0.46, "#2f86dd"], [0.52, "#1b63c4"], [1, "#2173d0"]];

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** The share picture for Clean Y2K: the name, the CD player and one flash print. */
async function drawCleanStory(ctx: Ctx, profile: Profile, photos: Photo[], pixel: string, sans: string) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#33507e";
  ctx.font = `500 38px ${sans}`;
  ctx.fillText(fit(ctx, `mybside.in/${profile.username}`, 880), CARD_W / 2, 150);
  ctx.fillStyle = "#0d1c38";
  ctx.font = `600 112px ${pixel}`;
  ctx.fillText(fit(ctx, profile.display_name || profile.username, 900), CARD_W / 2, 285);
  if (profile.status_text) {
    ctx.fillStyle = "#3c5578";
    ctx.font = `40px ${sans}`;
    ctx.fillText(fit(ctx, profile.status_text, 880), CARD_W / 2, 355);
  }

  const song = profile.pinned_song;
  if (song) {
    shadow(ctx, true);
    rounded(ctx, 90, 430, 900, 560, 40, CHROME);
    shadow(ctx, false);
    ctx.textAlign = "left";
    ctx.fillStyle = "#0d1c38";
    ctx.font = `600 40px ${pixel}`;
    ctx.fillText("now playing", 140, 500);
    ["#fff", "#8fc4f4", "#2f86dd"].forEach((colour, i) => dot(ctx, 850 + i * 48, 486, 15, colour));
    const screen = ctx.createLinearGradient(115, 530, 965, 965);
    screen.addColorStop(0, "#143a78");
    screen.addColorStop(0.55, "#1d5cb4");
    screen.addColorStop(1, "#2a7ed0");
    ctx.fillStyle = screen;
    ctx.fillRect(115, 530, 850, 435);
    // The CD.
    const shine = typeof ctx.createConicGradient === "function" ? ctx.createConicGradient(0.35, 315, 748) : null;
    const hues = ["#f1f6fc", "#bfe0ff", "#cfd8ff", "#c4f0ee", "#f1f6cf", "#f1f6fc", "#bccbe6", "#bfe0ff", "#cfd8ff", "#f1f6fc"];
    hues.forEach((colour, i) => shine?.addColorStop(i / (hues.length - 1), colour));
    dot(ctx, 315, 748, 160, shine ?? "#cfd8ff");
    dot(ctx, 315, 748, 62, "rgba(255,255,255,0.7)");
    const art = song.art ? await load(song.art) : null;
    if (art) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(315, 748, 54, 0, Math.PI * 2);
      ctx.clip();
      cover(ctx, art, 261, 694, 108, 108);
      ctx.restore();
    } else dot(ctx, 315, 748, 40, "#143a78");
    ctx.fillStyle = "#fff";
    ctx.font = `600 66px ${pixel}`;
    ctx.fillText(fit(ctx, song.title, 420), 515, 735);
    ctx.fillStyle = "#e6f3ff";
    ctx.font = `38px ${sans}`;
    ctx.fillText(fit(ctx, song.artist, 420), 515, 800);
    ctx.textAlign = "center";
  }

  const first = [...photos].sort((a, b) => a.position - b.position)[0];
  const picture = first ? await load(first.image_url) : null;
  if (first && picture) {
    // With no song, the photo takes the player's room.
    const w = song ? 560 : 820;
    const h = song ? 430 : 880;
    ctx.save();
    ctx.translate(CARD_W / 2, song ? 1330 : 1000);
    ctx.rotate((-3 * Math.PI) / 180);
    sheetOfPaper(ctx, -w / 2 - 22, -h / 2 - 22, w + 44, h + 108, "#fff");
    ctx.filter = profile.photo_filter === "bw" ? "grayscale(1) contrast(1.1)" : "brightness(1.08) contrast(1.14) saturate(1.1)";
    cover(ctx, picture, -w / 2, -h / 2, w, h);
    ctx.filter = "none";
    ctx.textAlign = "center";
    ctx.fillStyle = "#1d3054";
    ctx.font = `34px ${sans}`;
    ctx.fillText(fit(ctx, first.caption, w), 0, h / 2 + 56);
    ctx.restore();
  }

  shadow(ctx, true);
  rounded(ctx, 140, 1660, 800, 132, 66, GLOSS);
  shadow(ctx, false);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = `600 50px ${sans}`;
  ctx.fillText("leave me a note", CARD_W / 2, 1744);
}

export async function drawStoryCard(canvas: HTMLCanvasElement, profile: Profile, photos: Photo[]) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");

  const { theme } = profile;
  const { serif, hand, mono } = await fonts(theme);
  await background(ctx, theme);
  if (theme === "y2k_daisy") return drawCleanStory(ctx, profile, photos, serif, mono);
  const ink = "#3b2a20";

  ctx.textAlign = "center";
  ctx.fillStyle = theme === "tokyo_zine" ? "#c2521f" : "#3b2a20";
  ctx.font = `${theme === "tokyo_zine" ? 104 : 88}px ${serif}`;
  ctx.fillText(fit(ctx, profile.display_name || profile.username, 640), CARD_W / 2, 205);
  ctx.font = `34px ${mono}`;
  ctx.fillStyle = "#3b2a20";
  ctx.fillText(`@${profile.username}`, CARD_W / 2, 265);

  const first = [...photos].sort((a, b) => a.position - b.position)[0];
  const picture = first ? await load(first.image_url) : null;

  if (theme === "summer_clothesline") {
    ctx.strokeStyle = "#a9855a";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-20, 345);
    ctx.quadraticCurveTo(CARD_W / 2, 455, CARD_W + 20, 345);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(CARD_W / 2, 815);
  ctx.rotate((-4 * Math.PI) / 180);
  sheetOfPaper(ctx, -350, -440, 700, 890, "#fbf8ef");
  if (picture) {
    const look = { warm: "sepia(0.12) contrast(1.06) saturate(1.1)", bw: "grayscale(1) contrast(1.1)", faded: "sepia(0.28) contrast(0.88) saturate(0.8)", none: "" };
    const filter = look[profile.photo_filter ?? (profile.analog_filter ? "warm" : "none")];
    if (filter) ctx.filter = filter;
    cover(ctx, picture, -310, -400, 620, 690);
    ctx.filter = "none";
  } else {
    ctx.fillStyle = "#4a3f36";
    ctx.fillRect(-310, -400, 620, 690);
  }
  ctx.fillStyle = "#3b2a20";
  ctx.font = `58px ${hand}`;
  ctx.fillText(fit(ctx, first?.caption || "say something here", 620), 0, 385);
  if (theme === "tokyo_zine") {
    ctx.fillStyle = "rgba(233,214,160,0.82)";
    ctx.fillRect(-120, -470, 240, 66);
  }
  ctx.restore();

  const topper =
    theme === "summer_clothesline" ? { src: clothespin(), x: CARD_W / 2 - 40, y: 310, w: 68, h: 184 }
    : theme === "tokyo_zine" ? null
    : { src: satinBow(), x: CARD_W / 2 - 180, y: 300, w: 300, h: 225 };
  if (topper) {
    const img = await load(uri(topper.src));
    if (img) { shadow(ctx, true); ctx.drawImage(img, topper.x, topper.y, topper.w, topper.h); shadow(ctx, false); }
  }

  const sticker = await load(uri(theme === "tokyo_zine" ? paperStar() : theme === "open_journal" ? waxSeal() : plumeria()));
  if (sticker) { shadow(ctx, true); ctx.drawImage(sticker, 830, 1180, 180, 180); shadow(ctx, false); }

  const song = profile.pinned_song;
  if (song) {
    ctx.save();
    ctx.translate(CARD_W / 2, 1445);
    ctx.rotate((1.5 * Math.PI) / 180);
    shadow(ctx, true);
    ctx.fillStyle = theme === "tokyo_zine" ? "#f0dcc0" : "#c9c7ae";
    ctx.beginPath();
    ctx.roundRect(-390, -110, 780, 220, 34);
    ctx.fill();
    shadow(ctx, false);
    const art = song.art ? await load(song.art) : null;
    if (art) cover(ctx, art, -360, -80, 160, 160);
    else {
      ctx.fillStyle = "#5f5446";
      ctx.fillRect(-360, -80, 160, 160);
      ctx.fillStyle = "#e9dfc8";
      ctx.beginPath(); ctx.arc(-280, 0, 46, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#33281f";
    ctx.font = `56px ${serif}`;
    ctx.fillText(fit(ctx, song.title, 500), -170, -10);
    ctx.font = `32px ${mono}`;
    ctx.fillText(fit(ctx, song.artist, 500), -170, 50);
    ctx.restore();
  }

  if (theme === "summer_clothesline") sheetOfPaper(ctx, 130, 1620, 820, 210, "#fbf7ea");
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `italic 64px ${serif}`;
  ctx.fillText("leave a note on my wall", CARD_W / 2, 1710);
  ctx.font = `38px ${mono}`;
  ctx.fillText(`mybside.in/${profile.username}`, CARD_W / 2, 1785);
}
