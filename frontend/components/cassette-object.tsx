"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Disc3, RotateCw } from "lucide-react";
import type { PointerEvent } from "react";
import { motionTokens, shellThemes, type ShellThemeId } from "@/lib/design-tokens";

type CassetteObjectProps = {
  title: string;
  recipient: string;
  shellTheme?: ShellThemeId;
  active: boolean;
  progress?: number; // 0..1 shifts magnetic tape from left reel to right reel
  side?: "A" | "B";
  songCount: number;
  activeIndex: number;
  thumbnailUrl?: string;
  canFlip?: boolean;
  onFlip?: () => void;
  dateLabel?: string;
  className?: string;
};

export function CassetteObject({
  title,
  recipient,
  shellTheme = "ivory",
  active,
  progress = 0.28,
  side = "A",
  songCount,
  activeIndex,
  thumbnailUrl,
  canFlip = false,
  onFlip,
  dateLabel,
  className = ""
}: CassetteObjectProps) {
  const theme = shellThemes[shellTheme] || shellThemes.ivory;
  const shouldReduceMotion = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), { stiffness: 180, damping: 24 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-8, 8]), { stiffness: 180, damping: 24 });

  const clamped = Math.max(0.05, Math.min(0.95, progress));
  const leftCoilScale = 1 - clamped * 0.32;
  const rightCoilScale = 0.68 + clamped * 0.32;

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    if (shouldReduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function handleLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  const displayDate =
    dateLabel ||
    new Date().toLocaleDateString("en-US", {
      month: "short",
      year: "numeric"
    });

  return (
    <div
      className={`perspective-stage select-none ${className}`}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <motion.div
        style={shouldReduceMotion ? undefined : { rotateX, rotateY }}
        className="preserve-3d relative mx-auto w-full max-w-[34rem]"
      >
        <motion.div
          animate={{ rotateY: side === "B" ? 180 : 0 }}
          transition={{ duration: 0.72, ease: motionTokens.gentleEase }}
          className="preserve-3d relative w-full"
        >
          {/* Shared physical cassette face — Front (Side A) */}
          <CassetteFace
            side="A"
            title={title}
            recipient={recipient}
            theme={theme}
            active={active && side === "A"}
            leftCoilScale={leftCoilScale}
            rightCoilScale={rightCoilScale}
            songCount={songCount}
            activeIndex={activeIndex}
            thumbnailUrl={thumbnailUrl}
            displayDate={displayDate}
            canFlip={canFlip}
            onFlip={onFlip}
          />
          {/* Back face (Side B) rotated 180deg */}
          <CassetteFace
            side="B"
            title={title}
            recipient={recipient}
            theme={theme}
            active={active && side === "B"}
            leftCoilScale={rightCoilScale}
            rightCoilScale={leftCoilScale}
            songCount={songCount}
            activeIndex={activeIndex}
            thumbnailUrl={thumbnailUrl}
            displayDate={displayDate}
            canFlip={canFlip}
            onFlip={onFlip}
            isBack
          />
        </motion.div>
      </motion.div>
    </div>
  );
}

function CassetteFace({
  side,
  title,
  recipient,
  theme,
  active,
  leftCoilScale,
  rightCoilScale,
  songCount,
  activeIndex,
  thumbnailUrl,
  displayDate,
  canFlip,
  onFlip,
  isBack = false
}: {
  side: "A" | "B";
  title: string;
  recipient: string;
  theme: (typeof shellThemes)[ShellThemeId];
  active: boolean;
  leftCoilScale: number;
  rightCoilScale: number;
  songCount: number;
  activeIndex: number;
  thumbnailUrl?: string;
  displayDate: string;
  canFlip: boolean;
  onFlip?: () => void;
  isBack?: boolean;
}) {
  return (
    <div
      style={{
        background: theme.shellBg,
        borderColor: theme.shellBorder,
        boxShadow: `${theme.shellBevel}, 0 28px 55px -16px rgba(20,14,10,0.34), 0 8px 20px -8px rgba(20,14,10,0.2)`,
        transform: isBack ? "rotateY(180deg)" : undefined
      }}
      className={`backface-hidden relative aspect-[1.58/1] w-full overflow-hidden rounded-[1.25rem] border p-4 sm:p-5 ${
        isBack ? "absolute inset-0" : ""
      }`}
    >
      {/* Subtle sheen */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: "linear-gradient(115deg, rgba(255,255,255,0.16) 0%, transparent 36%, transparent 68%, rgba(255,255,255,0.06) 100%)"
        }}
      />

      {/* Four corner screws */}
      {["left-2.5 top-2.5", "right-2.5 top-2.5", "left-2.5 bottom-2.5", "right-2.5 bottom-2.5"].map((pos) => (
        <span
          key={pos}
          aria-hidden
          style={{ borderColor: theme.screwColor }}
          className={`absolute ${pos} grid h-3 w-3 place-items-center rounded-full border bg-black/20`}
        >
          <span style={{ background: theme.screwColor }} className="h-[1px] w-1.5 rotate-45 opacity-80" />
        </span>
      ))}

      {/* Inner paper J-card sticker label */}
      <div
        style={{
          background: theme.labelBg,
          color: theme.labelInk
        }}
        className="jcard-ruled relative flex h-[76%] flex-col justify-between rounded-[0.75rem] border border-black/15 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] sm:px-5 sm:py-3"
      >
        {/* Top stripe + handwritten title */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                style={{ background: theme.accent }}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[0.25rem] font-mono text-[0.68rem] font-semibold text-[#fdf9f2]"
              >
                {side}
              </span>
              <span
                style={{ color: theme.labelMuted }}
                className="truncate font-mono text-[0.62rem] uppercase tracking-[0.2em]"
              >
                {displayDate} · {songCount} {songCount === 1 ? "trace" : "traces"}
              </span>
            </div>
            <p className="mt-1 truncate font-hand text-[1.45rem] font-semibold leading-none sm:text-[1.85rem]">
              {title || "Untitled tape"}
            </p>
            <p style={{ color: theme.labelMuted }} className="truncate font-mono text-[0.63rem] uppercase tracking-[0.14em]">
              For {recipient || "Someone dear"}
            </p>
          </div>

          {/* Mini album cover thumbnail or flip trigger */}
          <div className="flex shrink-0 items-center gap-1.5">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt=""
                className="h-10 w-10 rounded-[0.4rem] border border-black/15 object-cover shadow-sm sm:h-11 sm:w-11"
              />
            ) : (
              <span
                style={{ borderColor: `${theme.accent}55`, color: theme.accent }}
                className="grid h-10 w-10 place-items-center rounded-[0.4rem] border bg-black/[0.03] sm:h-11 sm:w-11"
              >
                <Disc3 className={`h-4 w-4 ${active ? "animate-spin" : ""}`} style={{ animationDuration: "6s" }} />
              </span>
            )}
          </div>
        </div>

        {/* Accent rule */}
        <div
          aria-hidden
          style={{ background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent}33)` }}
          className="h-[3px] w-full rounded-full"
        />

        {/* Central acrylic reel window */}
        <div
          style={{ background: theme.windowBg }}
          className="relative mx-auto flex h-[38%] w-[86%] items-center justify-between overflow-hidden rounded-[0.55rem] border border-white/10 px-3 shadow-[inset_0_3px_10px_rgba(0,0,0,0.75)] sm:px-5"
        >
          {/* Magnetic tape bridge across window */}
          <span
            aria-hidden
            style={{ background: theme.coilColor }}
            className="pointer-events-none absolute inset-x-6 top-1/2 h-[6px] -translate-y-1/2 opacity-60"
          />

          <CassetteSpool active={active} direction="left" coilScale={leftCoilScale} theme={theme} />

          {/* Center tick gauge */}
          <div className="relative z-10 flex flex-col items-center gap-1">
            <div className="flex gap-1 opacity-50">
              {[0, 1, 2, 3, 4].map((tick) => (
                <span key={tick} className="h-2 w-[1px] bg-[#efe5d4]" />
              ))}
            </div>
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-[#efe5d4]/75">
              {String(Math.max(1, activeIndex + 1)).padStart(2, "0")}/{String(Math.max(1, songCount)).padStart(2, "0")}
            </span>
          </div>

          <CassetteSpool active={active} direction="right" coilScale={rightCoilScale} theme={theme} />

          {/* Window glass reflection */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "linear-gradient(160deg, rgba(255,255,255,0.12) 0%, transparent 42%)" }}
          />
        </div>
      </div>

      {/* Bottom molded trapezoid base + flip control */}
      <div className="relative mt-2.5 flex h-[18%] items-center justify-between px-4 sm:px-6">
        <span style={{ color: theme.textOnShell }} className="font-mono text-[0.58rem] uppercase tracking-[0.22em] opacity-75">
          HI-FI · C-90
        </span>

        {/* Classic cassette bottom holes */}
        <div aria-hidden className="flex items-center gap-4">
          <span className="h-2.5 w-2.5 rounded-full border border-white/10 bg-black/45 shadow-inner" />
          <span className="h-3 w-3 rounded-[0.25rem] border border-white/10 bg-black/50 shadow-inner" />
          <span className="h-2.5 w-2.5 rounded-full border border-white/10 bg-black/45 shadow-inner" />
        </div>

        {canFlip && onFlip ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFlip();
            }}
            style={{ color: theme.textOnShell, borderColor: `${theme.textOnShell}44` }}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] transition hover:bg-black/15"
          >
            <RotateCw className="h-2.5 w-2.5" />
            Flip {side === "A" ? "B" : "A"}
          </button>
        ) : (
          <span style={{ color: theme.textOnShell }} className="font-mono text-[0.58rem] uppercase tracking-[0.2em] opacity-65">
            MusTape
          </span>
        )}
      </div>
    </div>
  );
}

function CassetteSpool({
  active,
  direction,
  coilScale,
  theme
}: {
  active: boolean;
  direction: "left" | "right";
  coilScale: number;
  theme: (typeof shellThemes)[ShellThemeId];
}) {
  return (
    <div className="relative z-10 grid h-12 w-12 place-items-center sm:h-14 sm:w-14">
      {/* Magnetic tape coil growing/shrinking proportionally with track progress */}
      <motion.div
        aria-hidden
        animate={{ scale: coilScale }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        style={{
          background: theme.coilColor,
          boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.06)"
        }}
        className="absolute inset-0 rounded-full"
      />
      {/* Spinning toothed hub */}
      <motion.div
        aria-hidden
        animate={{ rotate: active ? (direction === "left" ? -360 : 360) : 0 }}
        transition={
          active
            ? { duration: motionTokens.durations.reel, repeat: Infinity, ease: "linear" }
            : { duration: 0.35, ease: "easeOut" }
        }
        style={{ background: theme.reelRing }}
        className="relative grid h-8 w-8 place-items-center rounded-full shadow-inner sm:h-9 sm:w-9"
      >
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <span
            key={deg}
            style={{
              background: theme.reelSpoke,
              transform: `rotate(${deg}deg) translateY(-9px)`
            }}
            className="absolute h-2 w-1 rounded-[1px]"
          />
        ))}
        <span className="h-3.5 w-3.5 rounded-full bg-black/80" />
      </motion.div>
    </div>
  );
}
