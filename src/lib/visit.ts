/**
 * What a visit notes: the kind of phone or computer, the browser and the site
 * the person came from. No IP address, place or name is read here.
 */
type Hints = { getHighEntropyValues(keys: string[]): Promise<{ model?: string }> };

/** Android phones tell Chrome their model. iPhones never do. */
async function deviceName(ua: string) {
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) {
    const hints = (navigator as Navigator & { userAgentData?: Hints }).userAgentData;
    let model = "";
    try {
      model = (await hints?.getHighEntropyValues(["model"]))?.model ?? "";
    } catch {
      model = "";
    }
    // Older browsers put the model in the address they send; newer ones put "K".
    const written = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/)?.[1]?.trim() ?? "";
    if (!model && !/^(K|Mobile|Tablet|wv)$|^[a-z]{2}-[a-z]{2}$/i.test(written)) model = written;
    return model ? `Android ${model}` : "Android";
  }
  if (/Windows/.test(ua)) return "Windows computer";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Linux/.test(ua)) return "Linux computer";
  return "Other";
}

/** Apps that open links inside themselves come first, as they also name a browser. */
const BROWSERS: [RegExp, string][] = [
  [/Instagram/, "Instagram app"], [/FBAN|FBAV/, "Facebook app"], [/Snapchat/, "Snapchat app"], [/LinkedInApp/, "LinkedIn app"],
  [/Twitter/, "X app"], [/EdgA?\/|EdgiOS/, "Edge"], [/OPR\/|OPiOS/, "Opera"], [/SamsungBrowser/, "Samsung Internet"],
  [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"],
];

function cameFrom() {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    return host === window.location.hostname.replace(/^www\./, "") ? "" : host;
  } catch {
    return "";
  }
}

export async function visitDetails() {
  const ua = navigator.userAgent;
  return {
    device: await deviceName(ua),
    browser: BROWSERS.find(([test]) => test.test(ua))?.[1] ?? "Other",
    referrer: cameFrom(),
  };
}
