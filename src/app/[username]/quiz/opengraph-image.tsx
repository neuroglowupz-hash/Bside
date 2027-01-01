import { ImageResponse } from "next/og";
import { isLive, supabase } from "@/lib/supabase";
import { USERNAME_RE } from "@/lib/username";

/** The picture WhatsApp, Instagram and others show under a quiz link. */
export const alt = "How well do you know me? A friend quiz on mybside.in";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

async function read(username: string): Promise<{ name: string; count: number }> {
  const none = { name: `@${username}`, count: 0 };
  if (!isLive || !USERNAME_RE.test(username)) return none;
  const db = supabase();
  const { data: profile } = await db.from("profiles").select("id,display_name").eq("username", username).maybeSingle();
  if (!profile) return none;
  const { data: questions } = await db.rpc("quiz_questions", { page: profile.id });
  return { name: profile.display_name || `@${username}`, count: Array.isArray(questions) ? questions.length : 0 };
}

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const { name, count } = await read(username).catch(() => ({ name: `@${username}`, count: 0 }));
  const long = name.length > 16;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 36, background: "#bfdfff" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#ffffff", borderRadius: 40, border: "4px solid #8fbde8", color: "#0f1a30", textAlign: "center", padding: "0 60px" }}>
          <div style={{ display: "flex", fontSize: 52 }}>How well do you know</div>
          <div style={{ display: "flex", fontSize: long ? 84 : 128, fontWeight: 700, color: "#1c55b8", margin: "8px 0 20px", lineHeight: 1.1 }}>{`${name}?`}</div>
          <div style={{ display: "flex", gap: 18, marginBottom: 34 }}>
            {["#1c55b8", "#e6f3ff", "#e6f3ff"].map((fill, i) => (
              <div key={i} style={{ display: "flex", width: 190, height: 62, borderRadius: 31, background: fill, color: "#ffffff", alignItems: "center", justifyContent: "center", fontSize: 40 }}>
                {i === 0 ? "?" : ""}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 40 }}>{count ? `${count} ${count === 1 ? "question" : "questions"}. One go. Tap to play.` : "Tap to play."}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#5a6b8c", marginTop: 14 }}>{`mybside.in/${username}/quiz`}</div>
        </div>
      </div>
    ),
    size,
  );
}
