"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Disc3,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Pin,
  Save,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  checkUsernameAvailability,
  getBackendMode,
  getOrCreateLocalEditableProfile,
  isLocalDemoSignedIn,
  saveLocalProfileChanges,
  setLocalDemoSignedIn,
  uploadMediaAsset,
} from "@/lib/data";
import { compressImageClientSide } from "@/lib/image-compress";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  BsideTheme,
  FullProfile,
  ScrapbookPhoto,
  WallEntry,
} from "@/lib/types";
import {
  COMMON_TIMEZONES,
  normalizeUsername,
  safeUrl,
  sanitizeDoodlePathData,
  THEME_OPTIONS,
  validateUsername,
} from "@/lib/validation";
import { AuthGate } from "./AuthGate";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { ProfileView } from "./ProfileView";
import { StoryModal } from "./StoryModal";

export function EditorDashboard() {
  const searchParams = useSearchParams();
  const claimedParam = searchParams.get("claim") || undefined;
  const backendMode = getBackendMode();

  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [data, setData] = useState<FullProfile | null>(null);
  const [savedUsername, setSavedUsername] = useState<string>("");

  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [compressionStats, setCompressionStats] = useState<Record<string, string>>({});
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  // oEmbed track lookup state
  const [fetchingOembed, setFetchingOembed] = useState(false);
  const [oembedMsg, setOembedMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Username live check
  const [handleStatus, setHandleStatus] = useState<"idle" | "checking" | "ok" | "taken" | "bad">("idle");
  const [handleMsg, setHandleMsg] = useState("");

  // Story Card Studio modal
  const [storyOpen, setStoryOpen] = useState(false);

  // Initialize auth & load profile
  useEffect(() => {
    let active = true;

    async function init() {
      if (backendMode === "supabase") {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return;
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          setSignedIn(false);
          setAuthReady(true);
          return;
        }

        setUserId(user.id);
        setSignedIn(true);

        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (profileRow) {
          const [{ data: photos }, { data: entries }] = await Promise.all([
            supabase
              .from("scrapbook_photos")
              .select("*")
              .eq("profile_id", user.id)
              .order("position", { ascending: true }),
            supabase
              .from("wall_entries")
              .select("*")
              .eq("profile_id", user.id)
              .order("is_pinned", { ascending: false })
              .order("created_at", { ascending: false }),
          ]);

          if (!active) return;
          setData({
            profile: {
              ...profileRow,
              timezone: profileRow.timezone || "Asia/Kolkata",
              theme: (profileRow.theme as BsideTheme) || "obsidian",
              wall_auto_approve: profileRow.wall_auto_approve ?? true,
            },
            photos: (photos || []) as ScrapbookPhoto[],
            entries: (entries || []) as WallEntry[],
          });
          setSavedUsername(profileRow.username);
        } else {
          let detectedTz = "Asia/Kolkata";
          try {
            detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
          } catch {
            detectedTz = "Asia/Kolkata";
          }

          const fallbackHandle =
            (claimedParam && normalizeUsername(claimedParam)) ||
            normalizeUsername(user.email?.split("@")[0] || "member").slice(0, 16) ||
            `user${Math.floor(Math.random() * 9000 + 1000)}`;

          setData({
            profile: {
              id: user.id,
              username: fallbackHandle,
              display_name: user.user_metadata?.full_name || fallbackHandle,
              avatar_url: user.user_metadata?.avatar_url || null,
              status_text: "just arrived",
              timezone: detectedTz,
              theme: "obsidian",
              monochrome_mode: true,
              pinned_song: null,
              socials: {},
              wall_auto_approve: true,
              created_at: new Date().toISOString(),
            },
            photos: [],
            entries: [],
          });
          setSavedUsername("");
        }

        setAuthReady(true);
      } else {
        const demoSigned = isLocalDemoSignedIn() || Boolean(claimedParam);
        if (demoSigned) {
          setLocalDemoSignedIn(true);
          const loaded = await getOrCreateLocalEditableProfile(claimedParam);
          if (!active) return;
          setData(loaded);
          setUserId(loaded.profile.id);
          setSavedUsername(loaded.profile.username);
          setSignedIn(true);
        }
        setAuthReady(true);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [backendMode, claimedParam]);

  // Live check username when edited
  useEffect(() => {
    if (!data) return;
    const current = normalizeUsername(data.profile.username);
    if (!current || current === savedUsername) {
      setHandleStatus("idle");
      setHandleMsg("");
      return;
    }

    let cancelled = false;
    setHandleStatus("checking");
    const timer = window.setTimeout(async () => {
      const check = await checkUsernameAvailability(current, data.profile.id);
      if (cancelled) return;
      if (check.error) {
        setHandleStatus("bad");
        setHandleMsg(check.error);
      } else if (check.available) {
        setHandleStatus("ok");
        setHandleMsg(`@${check.normalized} is available`);
      } else {
        setHandleStatus("taken");
        setHandleMsg(`@${check.normalized} is taken`);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [data?.profile.username, data?.profile.id, savedUsername, data]);

  async function handleDemoEnter() {
    setLocalDemoSignedIn(true);
    const loaded = await getOrCreateLocalEditableProfile(claimedParam);
    setData(loaded);
    setUserId(loaded.profile.id);
    setSavedUsername(loaded.profile.username);
    setSignedIn(true);
  }

  async function handleSignOut() {
    if (backendMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      await supabase?.auth.signOut();
    } else {
      setLocalDemoSignedIn(false);
    }
    setSignedIn(false);
    setData(null);
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !data) return;
    setUploadingSlot("avatar");
    setSaveNote(null);

    try {
      const compressed = await compressImageClientSide(file, {
        maxWidth: 400,
        quality: 0.78,
        maxBytes: 75 * 1024,
      });
      const url = await uploadMediaAsset({
        userId: userId || data.profile.id,
        folder: "avatars",
        blob: compressed.blob,
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
      });

      setData((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, avatar_url: url } } : prev
      );
      setCompressionStats((prev) => ({
        ...prev,
        avatar: `${compressed.sizeKB}KB ${compressed.mimeType.includes("webp") ? "WebP" : "JPEG"}`,
      }));
    } catch (err) {
      setSaveNote({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not upload avatar",
      });
    } finally {
      setUploadingSlot(null);
      e.target.value = "";
    }
  }

  async function handlePhotoUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    replaceIndex?: number
  ) {
    const file = e.target.files?.[0];
    if (!file || !data) return;

    if (replaceIndex === undefined && data.photos.length >= 3) {
      setSaveNote({ kind: "err", text: "max 3 polaroids allowed." });
      return;
    }

    const slotKey = replaceIndex !== undefined ? `photo-${replaceIndex}` : "photo-new";
    setUploadingSlot(slotKey);
    setSaveNote(null);

    try {
      // Max 900px width, WebP at 0.78 quality, target < 100KB
      const compressed = await compressImageClientSide(file, {
        maxWidth: 900,
        quality: 0.78,
        maxBytes: 100 * 1024,
      });

      const url = await uploadMediaAsset({
        userId: userId || data.profile.id,
        folder: "scrapbook",
        blob: compressed.blob,
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
      });

      setData((prev) => {
        if (!prev) return prev;
        const nextPhotos = [...prev.photos];
        if (replaceIndex !== undefined && nextPhotos[replaceIndex]) {
          nextPhotos[replaceIndex] = {
            ...nextPhotos[replaceIndex],
            image_url: url,
          };
        } else {
          nextPhotos.push({
            id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            profile_id: prev.profile.id,
            image_url: url,
            caption: "",
            position: nextPhotos.length + 1,
          });
        }
        return {
          ...prev,
          photos: nextPhotos.slice(0, 3).map((p, i) => ({ ...p, position: i + 1 })),
        };
      });

      setCompressionStats((prev) => ({
        ...prev,
        [slotKey]: `${compressed.sizeKB}KB (${compressed.width}×${compressed.height} WebP)`,
      }));
    } catch (err) {
      setSaveNote({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not process image",
      });
    } finally {
      setUploadingSlot(null);
      e.target.value = "";
    }
  }

  function movePhoto(index: number, delta: -1 | 1) {
    setData((prev) => {
      if (!prev) return prev;
      const target = index + delta;
      if (target < 0 || target >= prev.photos.length) return prev;
      const next = [...prev.photos];
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...prev,
        photos: next.map((p, i) => ({ ...p, position: i + 1 })),
      };
    });
  }

  function deletePhoto(index: number) {
    setData((prev) => {
      if (!prev) return prev;
      const next = prev.photos
        .filter((_, idx) => idx !== index)
        .map((p, i) => ({ ...p, position: i + 1 }));
      return { ...prev, photos: next };
    });
  }

  async function handleFetchOembed() {
    const rawUrl = data?.profile.pinned_song?.url || "";
    const cleaned = safeUrl(rawUrl);
    if (!cleaned) {
      setOembedMsg({ kind: "err", text: "paste a Spotify or YouTube URL first." });
      return;
    }

    setFetchingOembed(true);
    setOembedMsg(null);
    try {
      const res = await fetch(`/api/oembed?url=${encodeURIComponent(cleaned)}`);
      const payload = (await res.json()) as {
        title?: string;
        artist?: string;
        cover_url?: string;
        url?: string;
        error?: string;
      };

      if (!res.ok) {
        setOembedMsg({
          kind: "err",
          text: payload.error || "could not fetch track details.",
        });
        return;
      }

      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                pinned_song: {
                  title: payload.title || prev.profile.pinned_song?.title || "",
                  artist: payload.artist || prev.profile.pinned_song?.artist || "",
                  url: payload.url || cleaned,
                  cover_url: payload.cover_url || prev.profile.pinned_song?.cover_url,
                },
              },
            }
          : prev
      );
      setOembedMsg({
        kind: "ok",
        text: `filled: ${payload.title} — ${payload.artist}`,
      });
    } catch {
      setOembedMsg({
        kind: "err",
        text: "provider unreachable — type title manually.",
      });
    } finally {
      setFetchingOembed(false);
    }
  }

  async function handleSaveAll() {
    if (!data) return;
    setSaveNote(null);

    const check = validateUsername(data.profile.username);
    if (!check.valid) {
      setSaveNote({ kind: "err", text: check.error || "invalid username" });
      return;
    }

    setSaving(true);
    try {
      const normalizedData: FullProfile = {
        ...data,
        profile: {
          ...data.profile,
          username: check.normalized,
          display_name: data.profile.display_name.slice(0, 40),
          status_text: data.profile.status_text.slice(0, 60),
        },
        photos: data.photos.slice(0, 3).map((p, i) => ({
          ...p,
          caption: p.caption.slice(0, 40),
          position: i + 1,
        })),
      };

      if (backendMode === "supabase") {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) throw new Error("Supabase unavailable");

        const { error: profErr } = await supabase.from("profiles").upsert({
          id: normalizedData.profile.id,
          username: normalizedData.profile.username,
          display_name: normalizedData.profile.display_name,
          avatar_url: normalizedData.profile.avatar_url,
          status_text: normalizedData.profile.status_text,
          timezone: normalizedData.profile.timezone,
          theme: normalizedData.profile.theme,
          monochrome_mode: normalizedData.profile.monochrome_mode,
          pinned_song: normalizedData.profile.pinned_song,
          socials: normalizedData.profile.socials,
          wall_auto_approve: normalizedData.profile.wall_auto_approve,
        });

        if (profErr) throw new Error(profErr.message);

        await supabase
          .from("scrapbook_photos")
          .delete()
          .eq("profile_id", normalizedData.profile.id);

        if (normalizedData.photos.length > 0) {
          const { error: photoErr } = await supabase.from("scrapbook_photos").insert(
            normalizedData.photos.map((p, i) => ({
              profile_id: normalizedData.profile.id,
              image_url: p.image_url,
              caption: p.caption,
              position: i + 1,
            }))
          );
          if (photoErr) throw new Error(photoErr.message);
        }

        setData(normalizedData);
        setSavedUsername(check.normalized);
        setSaveNote({
          kind: "ok",
          text: `saved — live at bside.in/${check.normalized}`,
        });
      } else {
        const result = await saveLocalProfileChanges(savedUsername, normalizedData);
        if (!result.success) {
          setSaveNote({ kind: "err", text: result.error || "could not save" });
          return;
        }
        setData(normalizedData);
        setSavedUsername(check.normalized);
        setSaveNote({
          kind: "ok",
          text: `saved locally — live at /${check.normalized}`,
        });
      }
    } catch (err) {
      setSaveNote({
        kind: "err",
        text: err instanceof Error ? err.message : "save failed",
      });
    } finally {
      setSaving(false);
    }
  }

  async function togglePinEntry(entry: WallEntry) {
    if (!data) return;
    const nextPinned = !entry.is_pinned;
    const updated = {
      ...data,
      entries: data.entries.map((e) =>
        e.id === entry.id ? { ...e, is_pinned: nextPinned } : e
      ),
    };
    setData(updated);

    if (backendMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      await supabase
        ?.from("wall_entries")
        .update({ is_pinned: nextPinned })
        .eq("id", entry.id);
    } else {
      await saveLocalProfileChanges(savedUsername || data.profile.username, updated);
    }
  }

  async function toggleApproveEntry(entry: WallEntry) {
    if (!data) return;
    const nextApproved = !entry.is_approved;
    const updated = {
      ...data,
      entries: data.entries.map((e) =>
        e.id === entry.id ? { ...e, is_approved: nextApproved } : e
      ),
    };
    setData(updated);

    if (backendMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      await supabase
        ?.from("wall_entries")
        .update({ is_approved: nextApproved })
        .eq("id", entry.id);
    } else {
      await saveLocalProfileChanges(savedUsername || data.profile.username, updated);
    }
  }

  async function deleteEntry(entryId: string) {
    if (!data) return;
    const updated = {
      ...data,
      entries: data.entries.filter((e) => e.id !== entryId),
    };
    setData(updated);

    if (backendMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      await supabase?.from("wall_entries").delete().eq("id", entryId);
    } else {
      await saveLocalProfileChanges(savedUsername || data.profile.username, updated);
    }
  }

  async function handleCopyBioLink() {
    if (!data) return;
    const url = `${window.location.origin}/${data.profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleAutoDetectTimezone() {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setData((prev) =>
          prev ? { ...prev, profile: { ...prev.profile, timezone: detected } } : prev
        );
      }
    } catch {
      // Ignore
    }
  }

  if (!authReady) {
    return <ProfileSkeleton />;
  }

  if (!signedIn || !data) {
    return (
      <AuthGate
        mode={backendMode}
        claimedUsername={claimedParam}
        onDemoEnter={handleDemoEnter}
      />
    );
  }

  const livePath = `/${savedUsername || data.profile.username}`;
  const timezoneChoices = COMMON_TIMEZONES.includes(data.profile.timezone)
    ? COMMON_TIMEZONES
    : [data.profile.timezone, ...COMMON_TIMEZONES];

  return (
    <div className="min-h-dvh flex flex-col bg-[#070707] text-[#F4F4F4]">
      {/* Sticky Minimal Studio Bar */}
      <header className="sticky top-0 z-40 border-b border-[#1A1A1A] bg-[#070707]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="text-[15px] font-semibold tracking-[-0.03em] text-[#F4F4F4]"
            >
              bside
            </Link>
            <span className="hidden sm:inline text-[#2A2A2A]">/</span>
            <Link
              href={livePath}
              className="hidden sm:inline-flex items-center gap-1 truncate font-mono text-[11px] text-[#A6A6A6] transition hover:text-white"
            >
              @{data.profile.username}
              <ArrowUpRight className="h-3 w-3" />
            </Link>
            {backendMode === "demo" && (
              <span className="hidden md:inline rounded border border-[#1F1F1F] bg-[#111111] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#6E6E6E]">
                local studio
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1F1F1F] bg-[#111111] px-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#D4D4D4] transition hover:border-[#323232] hover:text-white cursor-pointer"
            >
              <Share2 className="h-3 w-3" />
              <span className="hidden sm:inline">Share to Story</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F4F4F4] px-3.5 text-[12px] font-medium text-[#070707] transition hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1F1F1F] text-[#6E6E6E] transition hover:border-[#323232] hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile Pill Toggle: Edit | Preview */}
        <div className="flex justify-center border-t border-[#141414] py-2 lg:hidden">
          <div className="inline-flex rounded-lg border border-[#1F1F1F] bg-[#111111] p-0.5">
            <button
              type="button"
              onClick={() => setMobileTab("edit")}
              className={`rounded-[6px] px-5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] transition cursor-pointer ${
                mobileTab === "edit"
                  ? "bg-[#F4F4F4] text-[#070707] font-medium"
                  : "text-[#6E6E6E]"
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className={`rounded-[6px] px-5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] transition cursor-pointer ${
                mobileTab === "preview"
                  ? "bg-[#F4F4F4] text-[#070707] font-medium"
                  : "text-[#6E6E6E]"
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </header>

      {/* Save toast */}
      {saveNote && (
        <div className="mx-auto mt-3 w-full max-w-6xl px-4 sm:px-6">
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2 font-mono text-[11px] ${
              saveNote.kind === "ok"
                ? "border-[#2a332d] bg-[#111512] text-[#B8D4BF]"
                : "border-[#332a2a] bg-[#141111] text-[#D4B8B8]"
            }`}
          >
            <span>{saveNote.text}</span>
            {saveNote.kind === "ok" && (
              <Link
                href={livePath}
                className="underline underline-offset-4 hover:text-white"
              >
                view live →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_430px] lg:py-8">
        {/* LEFT: EDITOR MODULES */}
        <div
          className={`space-y-5 ${
            mobileTab === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Bio Link Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1F1F1F] bg-[#111111] p-3.5">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                public link
              </p>
              <p className="truncate font-mono text-[12px] text-[#F4F4F4]">
                bside.in/{data.profile.username}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyBioLink}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[10.5px] text-[#A6A6A6] transition hover:border-[#323232] hover:text-white cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3 w-3 text-[#86A78F]" />
                    copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    copy
                  </>
                )}
              </button>
              <Link
                href={livePath}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[10.5px] text-[#A6A6A6] transition hover:border-[#323232] hover:text-white"
              >
                open
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* 01 · IDENTITY & THEME */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              01 · identity &amp; theme
            </h2>

            {/* 3 Locked Curated Themes */}
            <div className="mt-4">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                locked theme
              </p>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((t) => {
                  const active = data.profile.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setData((prev) =>
                          prev
                            ? {
                                ...prev,
                                profile: { ...prev.profile, theme: t.id },
                              }
                            : prev
                        )
                      }
                      className={`group rounded-lg border p-2.5 text-left transition cursor-pointer ${
                        active
                          ? "border-[#F4F4F4] bg-[#171717]"
                          : "border-[#1F1F1F] bg-[#0c0c0c] hover:border-[#323232]"
                      }`}
                    >
                      <div
                        className="mb-2 flex h-7 w-full items-center justify-between rounded border px-1.5"
                        style={{
                          backgroundColor: t.swatchBg,
                          borderColor: t.swatchBorder,
                        }}
                      >
                        <span
                          className="h-3 w-6 rounded-[2px]"
                          style={{ backgroundColor: t.swatchSurface }}
                        />
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: t.swatchAccent }}
                        />
                      </div>
                      <p className="text-[12px] font-medium text-[#F4F4F4]">
                        {t.name}
                      </p>
                      <p className="truncate font-mono text-[9.5px] text-[#6E6E6E]">
                        {t.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#2A2A2A] bg-[#0a0a0a] flex items-center justify-center">
                {data.profile.avatar_url ? (
                  <img
                    src={data.profile.avatar_url}
                    alt="Avatar preview"
                    className={`h-full w-full object-cover ${
                      data.profile.monochrome_mode ? "photo-mono" : "photo-natural"
                    }`}
                  />
                ) : (
                  <span className="font-serif text-xl text-[#6E6E6E]">
                    {(data.profile.display_name || data.profile.username)
                      .slice(0, 1)
                      .toUpperCase()}
                  </span>
                )}
              </div>

              <div>
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A2A2A] bg-[#0a0a0a] px-3 font-mono text-[10.5px] text-[#E5E5E5] transition hover:border-[#404040]">
                  {uploadingSlot === "avatar" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Upload className="h-3 w-3" />
                  )}
                  <span>Upload avatar</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {compressionStats.avatar && (
                  <p className="mt-1 font-mono text-[10px] text-[#6E6E6E]">
                    {compressionStats.avatar}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  username
                </label>
                <div className="flex items-center rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 focus-within:border-[#3A3A3A]">
                  <span className="font-mono text-[12px] text-[#555555]">@</span>
                  <input
                    type="text"
                    value={data.profile.username}
                    onChange={(e) =>
                      setData((prev) =>
                        prev
                          ? {
                              ...prev,
                              profile: {
                                ...prev.profile,
                                username: normalizeUsername(e.target.value),
                              },
                            }
                          : prev
                      )
                    }
                    maxLength={20}
                    className="h-10 w-full bg-transparent pl-1 font-mono text-[12px] text-[#F4F4F4] focus:outline-none"
                  />
                </div>
                {handleMsg && (
                  <p
                    className={`mt-1 font-mono text-[10px] ${
                      handleStatus === "ok" ? "text-[#9BC0A4]" : "text-[#A6A6A6]"
                    }`}
                  >
                    {handleMsg}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  display name
                </label>
                <input
                  type="text"
                  value={data.profile.display_name}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              display_name: e.target.value.slice(0, 40),
                            },
                          }
                        : prev
                    )
                  }
                  maxLength={40}
                  placeholder="Your name"
                  className="h-10 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 text-[13px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                    status line
                  </label>
                  <span className="font-mono text-[10px] text-[#555555]">
                    {data.profile.status_text.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  value={data.profile.status_text}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              status_text: e.target.value.slice(0, 60),
                            },
                          }
                        : prev
                    )
                  }
                  maxLength={60}
                  placeholder="listening to the rain"
                  className="h-10 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[11.5px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                    timezone
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoDetectTimezone}
                    className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#A6A6A6] underline underline-offset-2 hover:text-white cursor-pointer"
                  >
                    detect
                  </button>
                </div>
                <select
                  value={data.profile.timezone}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: { ...prev.profile, timezone: e.target.value },
                          }
                        : prev
                    )
                  }
                  aria-label="Timezone"
                  className="h-10 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[11.5px] text-[#F4F4F4] focus:border-[#3A3A3A] focus:outline-none"
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 02 · SCRAPBOOK */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  02 · scrapbook ({data.photos.length}/3)
                </h2>
                <p className="mt-1 text-[12px] text-[#6E6E6E]">
                  Client-side Canvas compression: max 900px, WebP 0.78, target &lt;100KB.
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2.5">
                <span className="font-mono text-[10.5px] text-[#A6A6A6]">
                  Film Filter
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={data.profile.monochrome_mode}
                  onClick={() =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              monochrome_mode: !prev.profile.monochrome_mode,
                            },
                          }
                        : prev
                    )
                  }
                  className={`relative h-5 w-9 rounded-full border transition cursor-pointer ${
                    data.profile.monochrome_mode
                      ? "border-[#F4F4F4] bg-[#F4F4F4]"
                      : "border-[#323232] bg-[#0a0a0a]"
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      data.profile.monochrome_mode
                        ? "translate-x-[17px] bg-[#070707]"
                        : "translate-x-[2px] bg-[#6E6E6E]"
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="mt-4 space-y-2.5">
              {data.photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="flex items-start gap-3 rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] p-2.5"
                >
                  <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded bg-[#161616]">
                    <img
                      src={photo.image_url}
                      alt={photo.caption || `Polaroid ${idx + 1}`}
                      className={`h-full w-full object-cover ${
                        data.profile.monochrome_mode ? "photo-mono" : "photo-natural"
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      type="text"
                      value={photo.caption}
                      onChange={(e) =>
                        setData((prev) => {
                          if (!prev) return prev;
                          const next = [...prev.photos];
                          next[idx] = {
                            ...next[idx],
                            caption: e.target.value.slice(0, 40),
                          };
                          return { ...prev, photos: next };
                        })
                      }
                      maxLength={40}
                      placeholder="DEC 26 · late drive"
                      className="h-8 w-full rounded border border-[#1F1F1F] bg-[#111111] px-2.5 font-mono text-[11px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[#1F1F1F] bg-[#111111] px-2 font-mono text-[10px] text-[#A6A6A6] transition hover:text-white">
                        {uploadingSlot === `photo-${idx}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Upload className="h-3 w-3" />
                        )}
                        replace
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handlePhotoUpload(e, idx)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => movePhoto(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1F1F1F] bg-[#111111] text-[#A6A6A6] disabled:opacity-30 hover:text-white cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePhoto(idx, 1)}
                        disabled={idx === data.photos.length - 1}
                        aria-label="Move down"
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1F1F1F] bg-[#111111] text-[#A6A6A6] disabled:opacity-30 hover:text-white cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePhoto(idx)}
                        aria-label="Delete photo"
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1F1F1F] bg-[#111111] text-[#6E6E6E] hover:text-white cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      {compressionStats[`photo-${idx}`] && (
                        <span className="font-mono text-[9.5px] text-[#6E6E6E]">
                          {compressionStats[`photo-${idx}`]}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {data.photos.length < 3 && (
                <label className="flex h-20 w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#2A2A2A] bg-[#0a0a0a] text-center transition hover:border-[#444]">
                  {uploadingSlot === "photo-new" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#A6A6A6]" />
                  ) : (
                    <>
                      <Upload className="h-4 w-4 text-[#6E6E6E]" />
                      <span className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#A6A6A6]">
                        add polaroid ({data.photos.length}/3)
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e)}
                    className="sr-only"
                  />
                </label>
              )}
              {compressionStats["photo-new"] && (
                <p className="font-mono text-[10px] text-[#6E6E6E]">
                  Last upload: {compressionStats["photo-new"]}
                </p>
              )}
            </div>
          </section>

          {/* 03 · PINNED TRACK (oEmbed auto-fill) */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              03 · pinned track (free oembed)
            </h2>

            <div className="mt-4">
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                spotify or youtube url
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={data.profile.pinned_song?.url || ""}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              pinned_song: {
                                title: prev.profile.pinned_song?.title || "",
                                artist: prev.profile.pinned_song?.artist || "",
                                url: e.target.value,
                                cover_url: prev.profile.pinned_song?.cover_url,
                              },
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="https://open.spotify.com/track/..."
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[11.5px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleFetchOembed}
                  disabled={fetchingOembed}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#2A2A2A] bg-[#161616] px-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#F4F4F4] transition hover:border-[#404040] disabled:opacity-50 cursor-pointer"
                >
                  {fetchingOembed ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Fetch
                </button>
              </div>
              {oembedMsg && (
                <p
                  className={`mt-1.5 font-mono text-[10.5px] ${
                    oembedMsg.kind === "ok" ? "text-[#9BC0A4]" : "text-[#A6A6A6]"
                  }`}
                >
                  {oembedMsg.text}
                </p>
              )}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  title
                </label>
                <input
                  type="text"
                  value={data.profile.pinned_song?.title || ""}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              pinned_song: {
                                title: e.target.value,
                                artist: prev.profile.pinned_song?.artist || "",
                                url: prev.profile.pinned_song?.url || "",
                                cover_url: prev.profile.pinned_song?.cover_url,
                              },
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="Space Song"
                  className="h-10 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 text-[13px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  artist
                </label>
                <input
                  type="text"
                  value={data.profile.pinned_song?.artist || ""}
                  onChange={(e) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              pinned_song: {
                                title: prev.profile.pinned_song?.title || "",
                                artist: e.target.value,
                                url: prev.profile.pinned_song?.url || "",
                                cover_url: prev.profile.pinned_song?.cover_url,
                              },
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="Beach House"
                  className="h-10 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 text-[13px] text-[#F4F4F4] placeholder:text-[#555555] focus:border-[#3A3A3A] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 04 · SOCIALS */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              04 · links
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["instagram", "Instagram URL"],
                  ["spotify", "Spotify URL"],
                  ["x", "X / Twitter URL"],
                  ["youtube", "YouTube URL"],
                  ["letterboxd", "Letterboxd URL"],
                  ["custom", "Custom URL"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                    {label}
                  </label>
                  <input
                    type="url"
                    value={data.profile.socials?.[key] || ""}
                    onChange={(e) =>
                      setData((prev) =>
                        prev
                          ? {
                              ...prev,
                              profile: {
                                ...prev.profile,
                                socials: {
                                  ...prev.profile.socials,
                                  [key]: e.target.value,
                                },
                              },
                            }
                          : prev
                      )
                    }
                    placeholder="https://..."
                    className="h-9 w-full rounded-lg border border-[#1F1F1F] bg-[#0a0a0a] px-3 font-mono text-[11px] text-[#F4F4F4] placeholder:text-[#444] focus:border-[#3A3A3A] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 05 · WALL MODERATION */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  05 · wall moderation ({data.entries.length})
                </h2>
                <p className="mt-1 text-[12px] text-[#6E6E6E]">
                  Pin favorite notes, songs, or doodles to the top.
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2.5">
                <span className="font-mono text-[10.5px] text-[#A6A6A6]">
                  {data.profile.wall_auto_approve
                    ? "Auto-publish"
                    : "Approve first"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={data.profile.wall_auto_approve}
                  onClick={() =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            profile: {
                              ...prev.profile,
                              wall_auto_approve: !prev.profile.wall_auto_approve,
                            },
                          }
                        : prev
                    )
                  }
                  className={`relative h-5 w-9 rounded-full border transition cursor-pointer ${
                    data.profile.wall_auto_approve
                      ? "border-[#F4F4F4] bg-[#F4F4F4]"
                      : "border-[#323232] bg-[#0a0a0a]"
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      data.profile.wall_auto_approve
                        ? "translate-x-[17px] bg-[#070707]"
                        : "translate-x-[2px] bg-[#6E6E6E]"
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="mt-4 divide-y divide-[#1A1A1A] rounded-lg border border-[#1F1F1F] bg-[#0a0a0a]">
              {data.entries.length === 0 ? (
                <p className="px-4 py-6 text-center font-mono text-[11px] text-[#6E6E6E]">
                  no wall signatures yet.
                </p>
              ) : (
                data.entries.map((entry) => {
                  const safeDoodle =
                    entry.entry_type === "doodle"
                      ? sanitizeDoodlePathData(entry.doodle_svg)
                      : null;

                  return (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 px-3.5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        {entry.entry_type === "doodle" && safeDoodle ? (
                          <div className="max-w-[200px] rounded border border-[#1F1F1F] bg-[#111111] px-2 py-1">
                            <svg viewBox="0 0 240 90" className="block h-10 w-full">
                              <path
                                d={safeDoodle}
                                fill="none"
                                stroke="#F4F4F4"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                        ) : entry.entry_type === "song" ? (
                          <p className="inline-flex items-center gap-1.5 text-[12.5px] text-[#F4F4F4]">
                            <Disc3 className="h-3.5 w-3.5 shrink-0 text-[#A6A6A6]" />
                            <span className="truncate">{entry.content}</span>
                          </p>
                        ) : (
                          <p className="text-[12.5px] text-[#F4F4F4] break-words">
                            &ldquo;{entry.content}&rdquo;
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[10px] text-[#6E6E6E]">
                          — {entry.author_name} · {entry.entry_type}
                          {!entry.is_approved && " · pending"}
                          {entry.is_pinned && " · pinned"}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => togglePinEntry(entry)}
                          aria-label={entry.is_pinned ? "Unpin" : "Pin to top"}
                          className={`flex h-7 w-7 items-center justify-center rounded border transition cursor-pointer ${
                            entry.is_pinned
                              ? "border-[#F4F4F4] bg-[#F4F4F4] text-[#070707]"
                              : "border-[#1F1F1F] bg-[#111111] text-[#6E6E6E] hover:text-white"
                          }`}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleApproveEntry(entry)}
                          aria-label={entry.is_approved ? "Hide" : "Approve"}
                          className={`flex h-7 w-7 items-center justify-center rounded border transition cursor-pointer ${
                            entry.is_approved
                              ? "border-[#1F1F1F] bg-[#111111] text-[#A6A6A6] hover:text-white"
                              : "border-[#404040] bg-[#1c1c1c] text-[#F4F4F4]"
                          }`}
                        >
                          {entry.is_approved ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEntry(entry.id)}
                          aria-label="Delete"
                          className="flex h-7 w-7 items-center justify-center rounded border border-[#1F1F1F] bg-[#111111] text-[#6E6E6E] transition hover:border-[#323232] hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 06 · 9:16 STORY CARD STUDIO */}
          <section className="rounded-xl border border-[#1F1F1F] bg-[#111111] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  06 · story card studio
                </h2>
                <p className="mt-1 text-[12.5px] text-[#A6A6A6]">
                  Generate 9:16 PNGs in 2 templates:{" "}
                  <span className="text-[#F4F4F4]">Scrapbook Card</span> or{" "}
                  <span className="text-[#F4F4F4]">Wall Receipt</span> (with doodles).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStoryOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F4F4F4] px-4 text-[13px] font-medium text-[#070707] transition hover:bg-white cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Open Story Studio
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT: STICKY REAL-TIME ARTIFACT PREVIEW */}
        <aside className={`${mobileTab === "edit" ? "hidden lg:block" : "block"}`}>
          <div className="lg:sticky lg:top-[76px]">
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6E6E]">
                live preview · {data.profile.theme}
              </span>
              <span className="font-mono text-[10px] text-[#6E6E6E]">
                bside.in/{data.profile.username}
              </span>
            </div>
            <div className="max-h-[calc(100dvh-116px)] overflow-y-auto no-scrollbar rounded-2xl">
              <ProfileView
                data={{
                  ...data,
                  entries: data.entries.filter((e) => e.is_approved),
                }}
                isFramedCard
                interactiveWall={false}
                showFooter
              />
            </div>
          </div>
        </aside>
      </main>

      <StoryModal
        open={storyOpen}
        onClose={() => setStoryOpen(false)}
        data={data}
      />
    </div>
  );
}
