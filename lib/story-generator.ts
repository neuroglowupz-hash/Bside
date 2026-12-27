import type { BsideTheme, FullProfile } from "./types";
import { sanitizeDoodlePathData } from "./validation";

export type StoryTemplate = "scrapbook" | "receipt";

interface ThemePalette {
  bg: string;
  surface: string;
  border: string;
  ink: string;
  secondary: string;
  muted: string;
  frameBg: string;
  frameInk: string;
  filter: string;
}

const PALETTES: Record<BsideTheme, ThemePalette> = {
  obsidian: {
    bg: "#070707",
    surface: "#111111",
    border: "#232323",
    ink: "#F4F4F4",
    secondary: "#A6A6A6",
    muted: "#6E6E6E",
    frameBg: "#ECEAE4",
    frameInk: "#171717",
    filter: "grayscale(100%) contrast(1.12) brightness(0.95)",
  },
  darkroom: {
    bg: "#0C0A09",
    surface: "#161311",
    border: "#2D251F",
    ink: "#F2ECE4",
    secondary: "#D6B28D",
    muted: "#8A7C70",
    frameBg: "#DFD7CC",
    frameInk: "#231B15",
    filter: "grayscale(100%) sepia(24%) contrast(1.14) brightness(0.94)",
  },
  archive: {
    bg: "#F4F2ED",
    surface: "#EAE6DF",
    border: "#CFC9BE",
    ink: "#111111",
    secondary: "#3F3C37",
    muted: "#6F6A61",
    frameBg: "#FFFFFF",
    frameInk: "#171717",
    filter: "grayscale(100%) contrast(1.1) brightness(1.0)",
  },
};

function loadImageWithCors(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  filterStr: string | null
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.save();
  if (filterStr) ctx.filter = filterStr;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function applyFilmGrain(ctx: CanvasRenderingContext2D, W: number, H: number, isLight: boolean) {
  ctx.save();
  ctx.globalAlpha = isLight ? 0.025 : 0.032;
  for (let i = 0; i < 4200; i++) {
    const gx = Math.random() * W;
    const gy = Math.random() * H;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#000000";
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

/**
 * Generates crisp 1080x1920 9:16 Instagram Story PNGs with 2 curated templates:
 * 1. "scrapbook" — Top Polaroid, pinned song pill, bside.in/username, "sign my wall / drop a song"
 * 2. "receipt"   — Liner-notes Wall Receipt rendering the latest 3 notes / songs / real SVG doodles
 */
export async function generateStoryCard(
  data: FullProfile,
  template: StoryTemplate = "scrapbook"
): Promise<{
  dataUrl: string;
  blob: Blob | null;
  filename: string;
}> {
  const W = 1080;
  const H = 1920;
  const theme: BsideTheme = data.profile.theme || "obsidian";
  const pal = PALETTES[theme];

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Background
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient vignette
  const pad = 64;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // Corner registration ticks
  const tick = 22;
  ctx.strokeStyle = pal.muted;
  ctx.lineWidth = 2;
  const corners = [
    [pad, pad, 1, 1],
    [W - pad, pad, -1, 1],
    [pad, H - pad, 1, -1],
    [W - pad, H - pad, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // Wordmark header
  ctx.fillStyle = pal.ink;
  ctx.font = "600 42px Inter, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("bside", pad + 44, pad + 92);

  ctx.fillStyle = pal.muted;
  ctx.font = "400 26px 'JetBrains Mono', ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText(
    template === "receipt" ? "WALL RECEIPT" : "SCRAPBOOK CARD",
    W - pad - 44,
    pad + 88
  );

  if (template === "scrapbook") {
    const topPhoto = data.photos[0];
    const cardW = 736;
    const framePad = 36;
    const photoW = cardW - framePad * 2;
    const photoH = 740;
    const bottomMargin = 148;
    const cardH = framePad + photoH + bottomMargin;

    ctx.save();
    ctx.translate(W / 2, H * 0.435);
    ctx.rotate((-2.1 * Math.PI) / 180);

    ctx.shadowColor = theme === "archive" ? "rgba(0,0,0,0.16)" : "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 58;
    ctx.shadowOffsetY = 26;

    ctx.fillStyle = pal.frameBg;
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const px = -cardW / 2 + framePad;
    const py = -cardH / 2 + framePad;
    ctx.fillStyle = "#161616";
    ctx.fillRect(px, py, photoW, photoH);

    const imgSrc = topPhoto?.image_url || data.profile.avatar_url;
    if (imgSrc) {
      const img = await loadImageWithCors(imgSrc);
      if (img) {
        drawCoverImage(
          ctx,
          img,
          px,
          py,
          photoW,
          photoH,
          data.profile.monochrome_mode ? pal.filter : null
        );
      }
    } else {
      ctx.fillStyle = "#333333";
      ctx.font = "400 180px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        (data.profile.display_name || data.profile.username).slice(0, 1).toUpperCase(),
        0,
        py + photoH / 2
      );
      ctx.textBaseline = "alphabetic";
    }

    ctx.strokeStyle = "rgba(0,0,0,0.14)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, photoW, photoH);

    const caption = (
      topPhoto?.caption?.trim() ||
      data.profile.status_text?.trim() ||
      `@${data.profile.username}`
    ).toUpperCase();

    ctx.fillStyle = pal.frameInk;
    ctx.font = "400 28px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(caption.slice(0, 34), px, py + photoH + 86);

    ctx.fillStyle = "#737373";
    ctx.font = "400 22px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText("01 / 03", px + photoW, py + photoH + 84);

    ctx.restore();

    // Pinned song pill
    if (data.profile.pinned_song?.title) {
      const trackText = `${data.profile.pinned_song.title} — ${data.profile.pinned_song.artist}`;
      const pillY = H * 0.77;
      ctx.fillStyle = pal.surface;
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 2;
      const pillW = Math.min(820, Math.max(460, trackText.length * 17 + 150));
      const pillH = 74;
      const pillX = (W - pillW) / 2;

      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 12);
      ctx.fill();
      ctx.stroke();

      const bars = [14, 26, 18, 30, 12];
      ctx.fillStyle = pal.secondary;
      bars.forEach((bh, i) => {
        ctx.fillRect(pillX + 34 + i * 9, pillY + pillH / 2 - bh / 2, 4, bh);
      });

      ctx.fillStyle = pal.ink;
      ctx.font = "400 24px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(trackText.slice(0, 34), W / 2 + 28, pillY + 46);
    }

    // Bottom prompt
    ctx.fillStyle = pal.ink;
    ctx.font = "400 72px 'Instrument Serif', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("sign my wall / drop a song", W / 2, H - 248);

    ctx.fillStyle = pal.secondary;
    ctx.font = "400 32px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`bside.in/${data.profile.username}`, W / 2, H - 178);
  } else {
    // TEMPLATE 2: WALL RECEIPT
    const receiptX = 128;
    const receiptW = W - receiptX * 2;
    const receiptY = 290;
    const receiptH = 1140;

    ctx.fillStyle = pal.surface;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2;
    ctx.fillRect(receiptX, receiptY, receiptW, receiptH);
    ctx.strokeRect(receiptX, receiptY, receiptW, receiptH);

    // Receipt header
    ctx.fillStyle = pal.ink;
    ctx.font = "400 62px 'Instrument Serif', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(
      data.profile.display_name || `@${data.profile.username}`,
      W / 2,
      receiptY + 104
    );

    ctx.fillStyle = pal.muted;
    ctx.font = "400 24px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(
      `@${data.profile.username}  ·  ${data.entries.length} SIGNATURES`,
      W / 2,
      receiptY + 150
    );

    // Dashed divider
    ctx.save();
    ctx.strokeStyle = pal.border;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(receiptX + 52, receiptY + 195);
    ctx.lineTo(receiptX + receiptW - 52, receiptY + 195);
    ctx.stroke();
    ctx.restore();

    const latest = data.entries.filter((e) => e.is_approved).slice(0, 3);
    let cursorY = receiptY + 250;

    if (latest.length === 0) {
      ctx.fillStyle = pal.muted;
      ctx.font = "400 28px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("no signatures yet — be the first.", W / 2, cursorY + 200);
    } else {
      for (let i = 0; i < latest.length; i++) {
        const entry = latest[i];
        const blockH = 225;

        // Entry index + type
        ctx.fillStyle = pal.muted;
        ctx.font = "400 20px 'JetBrains Mono', ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(
          `0${i + 1} · ${entry.entry_type.toUpperCase()}`,
          receiptX + 56,
          cursorY
        );

        ctx.textAlign = "right";
        ctx.fillText(`— ${entry.author_name}`, receiptX + receiptW - 56, cursorY);

        const safeDoodle =
          entry.entry_type === "doodle"
            ? sanitizeDoodlePathData(entry.doodle_svg)
            : null;

        if (safeDoodle && typeof Path2D !== "undefined") {
          ctx.save();
          ctx.translate(receiptX + 56, cursorY + 26);
          const scaleX = (receiptW - 112) / 240;
          const scaleY = 128 / 90;
          const s = Math.min(scaleX, scaleY);
          const offsetX = (receiptW - 112 - 240 * s) / 2;
          ctx.translate(offsetX, 0);
          ctx.scale(s, s);
          const path = new Path2D(safeDoodle);
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 2.6;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.stroke(path);
          ctx.restore();
        } else {
          ctx.fillStyle = pal.ink;
          ctx.font =
            entry.entry_type === "song"
              ? "400 30px 'JetBrains Mono', ui-monospace, monospace"
              : "400 34px Inter, -apple-system, sans-serif";
          ctx.textAlign = "left";
          const displayText =
            entry.entry_type === "song" ? `♪ ${entry.content}` : `“${entry.content}”`;
          const lines = wrapText(ctx, displayText, receiptW - 112, 2);
          lines.forEach((line, li) => {
            ctx.fillText(line, receiptX + 56, cursorY + 68 + li * 48);
          });
        }

        if (i < latest.length - 1) {
          ctx.save();
          ctx.strokeStyle = pal.border;
          ctx.setLineDash([4, 8]);
          ctx.beginPath();
          ctx.moveTo(receiptX + 56, cursorY + blockH - 42);
          ctx.lineTo(receiptX + receiptW - 56, cursorY + blockH - 42);
          ctx.stroke();
          ctx.restore();
        }

        cursorY += blockH;
      }
    }

    // Barcode-style subtle receipt footer lines
    const barY = receiptY + receiptH - 120;
    ctx.fillStyle = pal.muted;
    for (let x = receiptX + 180; x < receiptX + receiptW - 180; x += 12) {
      const w = (x * 7) % 5 === 0 ? 4 : 2;
      ctx.fillRect(x, barY, w, 46);
    }

    ctx.fillStyle = pal.ink;
    ctx.font = "400 64px 'Instrument Serif', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("leave a mark", W / 2, H - 248);

    ctx.fillStyle = pal.secondary;
    ctx.font = "400 30px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`→ bside.in/${data.profile.username}`, W / 2, H - 178);
  }

  applyFilmGrain(ctx, W, H, theme === "archive");

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );

  return {
    dataUrl,
    blob,
    filename: `bside-${data.profile.username}-${template}.png`,
  };
}
