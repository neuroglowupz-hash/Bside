"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, X } from "lucide-react";
import type { FullProfile } from "@/lib/types";
import { generateStoryCard, type StoryTemplate } from "@/lib/story-generator";

interface StoryModalProps {
  open: boolean;
  onClose: () => void;
  data: FullProfile;
}

export function StoryModal({ open, onClose, data }: StoryModalProps) {
  const [template, setTemplate] = useState<StoryTemplate>("scrapbook");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState(`bside-${data.profile.username}.png`);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGenerating(true);
    setImageUrl(null);

    generateStoryCard(data, template)
      .then((res) => {
        if (cancelled) return;
        setImageUrl(res.dataUrl);
        setFilename(res.filename);
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, template, data]);

  function handleDownload() {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleCopyLink() {
    const shareUrl = `https://bside.in/${data.profile.username}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Instagram Story Card Studio"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-2xl border border-[#222222] bg-[#111111] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.95)]"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-[22px] leading-none text-[#F4F4F4]">
                  Story Card Studio
                </h2>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                  9:16 · 1080×1920 png · {data.profile.theme}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#222222] text-[#A6A6A6] transition hover:border-[#3a3a3a] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 2 Template Switcher */}
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-[#222222] bg-[#0a0a0a] p-1">
              {(
                [
                  { id: "scrapbook", label: "Scrapbook Card" },
                  { id: "receipt", label: "Wall Receipt" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`rounded-[6px] py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] transition cursor-pointer ${
                    template === t.id
                      ? "bg-[#F4F4F4] text-[#070707] font-medium"
                      : "text-[#6E6E6E] hover:text-[#F4F4F4]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="mx-auto aspect-[9/16] max-h-[54dvh] overflow-hidden rounded-xl border border-[#222222] bg-[#070707]">
              {generating || !imageUrl ? (
                <div className="h-full w-full skeleton-shimmer flex items-center justify-center">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6E6E]">
                    developing print...
                  </span>
                </div>
              ) : (
                <img
                  src={imageUrl}
                  alt={`9:16 ${template} story card for @${data.profile.username}`}
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!imageUrl || generating}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#F4F4F4] text-[13px] font-medium text-[#070707] transition hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download Image
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#222222] bg-[#0a0a0a] px-3.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#A6A6A6] transition hover:border-[#3a3a3a] hover:text-white cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#86A78F]" />
                    copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    copy link
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
