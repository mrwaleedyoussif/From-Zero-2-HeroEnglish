"use client";

import { SkipForward, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HomeTexts } from "../copy";

/**
 * The opening: the Owner's logo video (public/brand/intro.mp4, and .webm for browsers without
 * MP4; ten seconds) plays by itself over the whole screen, then the page opens. There is no Start button. Browsers let a page
 * play sound by itself only for sites the visitor uses often; elsewhere the video starts
 * silent and a "Tap for sound" button turns the sound on. Skip is always there, and anyone
 * who asked for less motion goes straight in.
 */
export function Splash({
  texts,
  muted,
  leaving,
  onDone,
}: {
  texts: HomeTexts;
  /** The visitor switched sound off on this page. */
  muted: boolean;
  leaving: boolean;
  onDone: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [silent, setSilent] = useState(false);
  const other = texts.other.lang;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return onDone();
    v.muted = muted;
    v.play().catch(() => {
      // Sound was not allowed: play without it and offer the sound button.
      v.muted = true;
      setSilent(!muted);
      v.play().catch(() => onDone());
    });
    // The video does not need to load fully to start; if it never arrives, go in anyway.
    const late = window.setTimeout(() => v.paused && onDone(), 6000);
    return () => window.clearTimeout(late);
    // Started once; the sound choice is applied below without restarting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (video.current && muted) video.current.muted = true;
  }, [muted]);

  const soundOn = () => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    setSilent(false);
    void v.play().catch(() => {});
  };
  const label = (key: "skip" | "tapSound") => (
    <>
      {texts.main.copy[key]}
      <span lang={other} dir={other === "ar" ? "rtl" : "ltr"} className="opacity-80">
        {texts.other.copy[key]}
      </span>
    </>
  );
  const pill =
    "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-black/50 px-5 font-semibold text-white outline-none hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={texts.main.copy.brand}
      data-leaving={leaving}
      data-playing
      className="z2h-splash fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#050d16]"
    >
      <video
        ref={video}
        poster="/brand/intro-poster.webp"
        playsInline
        muted
        preload="auto"
        onEnded={onDone}
        aria-hidden
        className="h-full w-full object-contain"
      >
        {/* Two copies of the same video: each browser plays the first one it can. */}
        <source src="/brand/intro.mp4" type="video/mp4" />
        <source src="/brand/intro.webm" type="video/webm" onError={onDone} />
      </video>
      <div className="absolute end-4 bottom-6 z-10 flex flex-wrap justify-end gap-2">
        {silent && (
          <button type="button" onClick={soundOn} className={pill} data-intro-sound>
            <Volume2 aria-hidden className="size-5 text-sky-300" />
            {label("tapSound")}
          </button>
        )}
        <button type="button" autoFocus onClick={onDone} className={pill}>
          <SkipForward aria-hidden className="size-5 text-[#fda4af] rtl:-scale-x-100" />
          {label("skip")}
        </button>
      </div>
    </div>
  );
}
