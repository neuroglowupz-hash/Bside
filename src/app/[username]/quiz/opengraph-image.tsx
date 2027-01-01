import { ImageResponse } from "next/og";
import { isLive, supabase } from "@/lib/supabase";
import { USERNAME_RE } from "@/lib/username";

/** The picture WhatsApp, Instagram and others show under a quiz link. */
export const alt = "How well do you know me? A friend quiz on mybside.in";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

type Shown = { name: string; count: number; first?: { q: string; options: string[] } };

async function read(username: string): Promise<Shown> {
  const none = { name: `@${username}`, count: 0 };
  if (!isLive || !USERNAME_RE.test(username)) return none;
  const db = supabase();
  const { data: profile } = await db.from("profiles").select("id,display_name").eq("username", username).maybeSingle();
  if (!profile) return none;
  const { data: questions } = await db.rpc("quiz_questions", { page: profile.id });
  // The visitor's copy of the quiz: questions and options, never the answers.
  const list = Array.isArray(questions) ? (questions as NonNullable<Shown["first"]>[]) : [];
  return { name: profile.display_name || `@${username}`, count: list.length, first: list[0] };
}

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const { name, count, first } = await read(username).catch((): Shown => ({ name: `@${username}`, count: 0 }));
  const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
  const long = name.length > 16;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 36, background: "#bfdfff" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#ffffff", borderRadius: 40, border: "4px solid #8fbde8", color: "#0f1a30", textAlign: "center", padding: "0 60px" }}>
          <div style={{ display: "flex", fontSize: 52 }}>How well do you know</div>
          <div style={{ display: "flex", fontSize: long ? 84 : 128, fontWeight: 700, color: "#1c55b8", margin: "8px 0 20px", lineHeight: 1.1 }}>{`${name}?`}</div>
          {first && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 30 }}>
              <div style={{ display: "flex", fontSize: 38, marginBottom: 18 }}>{short(first.q, 52)}</div>
              <div style={{ display: "flex", gap: 16 }}>
                {first.options.slice(0, 3).map((option, i) => (
                  <div key={i} style={{ display: "flex", height: 66, padding: "0 30px", borderRadius: 33, background: "#e6f3ff", border: "3px solid #8fbde8", color: "#1c55b8", alignItems: "center", justifyContent: "center", fontSize: 30 }}>
                    {short(option, 16)}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: "flex", fontSize: 40 }}>{count ? `${count} ${count === 1 ? "question" : "questions"}. One go. Tap to play.` : "Tap to play."}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#5a6b8c", marginTop: 14 }}>{`mybside.in/${username}/quiz`}</div>
        </div>
      </div>
    ),
    size,
  );
}
