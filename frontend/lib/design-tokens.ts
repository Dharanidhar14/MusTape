export const product = {
  name: "MusTape",
  tagline: "A keepsake for sound.",
  version: "4.0.0",
  footerLine: "The tape has reached its end.",
  footerEcho: "But memories rarely do.",
  repoUrl: "https://github.com/Dharanidhar14/MusTape"
} as const;

export type ShellThemeId = "ivory" | "smoked" | "oxblood" | "moss" | "midnight";

export type ShellThemeMeta = {
  id: ShellThemeId;
  name: string;
  tagline: string;
  swatch: string;
  shellBg: string;
  shellBorder: string;
  shellBevel: string;
  labelBg: string;
  labelInk: string;
  labelMuted: string;
  accent: string;
  screwColor: string;
  windowBg: string;
  coilColor: string;
  reelRing: string;
  reelSpoke: string;
  textOnShell: string;
};

export const shellThemes: Record<ShellThemeId, ShellThemeMeta> = {
  ivory: {
    id: "ivory",
    name: "Ivory Linen",
    tagline: "Warm archival paper",
    swatch: "#f3ead9",
    shellBg: "linear-gradient(155deg, #f8f2e7 0%, #eadec9 58%, #dfd0b6 100%)",
    shellBorder: "rgba(148, 122, 92, 0.42)",
    shellBevel: "inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -2px 6px rgba(96,74,52,0.16)",
    labelBg: "linear-gradient(180deg, #fffdf9 0%, #f5ecdc 100%)",
    labelInk: "#211c18",
    labelMuted: "#7a6652",
    accent: "#7a3e35",
    screwColor: "#9c8266",
    windowBg: "linear-gradient(180deg, #211a16 0%, #14100d 100%)",
    coilColor: "#4a2c22",
    reelRing: "#efe5d4",
    reelSpoke: "#8c7258",
    textOnShell: "#4d3e31"
  },
  smoked: {
    id: "smoked",
    name: "Smoked Acrylic",
    tagline: "90s translucent shell",
    swatch: "#3a3531",
    shellBg: "linear-gradient(155deg, rgba(66,59,54,0.92) 0%, rgba(36,31,28,0.96) 55%, rgba(22,19,17,0.98) 100%)",
    shellBorder: "rgba(218, 185, 142, 0.25)",
    shellBevel: "inset 0 1px 0 rgba(255,244,228,0.16), inset 0 -2px 8px rgba(0,0,0,0.48)",
    labelBg: "linear-gradient(180deg, #fbf4e8 0%, #eadac2 100%)",
    labelInk: "#1d1815",
    labelMuted: "#6c5947",
    accent: "#c2864b",
    screwColor: "#c8a97e",
    windowBg: "linear-gradient(180deg, rgba(16,13,11,0.94) 0%, rgba(9,8,7,0.98) 100%)",
    coilColor: "#5e3623",
    reelRing: "#e5d7c1",
    reelSpoke: "#a67746",
    textOnShell: "#d4c3af"
  },
  oxblood: {
    id: "oxblood",
    name: "Oxblood Velvet",
    tagline: "Deep wax-seal wine",
    swatch: "#622a2a",
    shellBg: "linear-gradient(155deg, #7a3535 0%, #572323 55%, #3d1818 100%)",
    shellBorder: "rgba(227, 182, 128, 0.34)",
    shellBevel: "inset 0 1px 0 rgba(255,222,204,0.22), inset 0 -2px 8px rgba(24,8,8,0.45)",
    labelBg: "linear-gradient(180deg, #fdf6ec 0%, #f1e1c8 100%)",
    labelInk: "#2c1414",
    labelMuted: "#7d5450",
    accent: "#b88246",
    screwColor: "#d5a76f",
    windowBg: "linear-gradient(180deg, #1b0d0d 0%, #100707 100%)",
    coilColor: "#46221c",
    reelRing: "#f4e6d2",
    reelSpoke: "#8f3c38",
    textOnShell: "#f0dcc8"
  },
  moss: {
    id: "moss",
    name: "Moss Botanical",
    tagline: "Rainy forest keepsake",
    swatch: "#4b5a42",
    shellBg: "linear-gradient(155deg, #5d6e52 0%, #414f38 56%, #2f3a29 100%)",
    shellBorder: "rgba(218, 210, 178, 0.32)",
    shellBevel: "inset 0 1px 0 rgba(240,247,232,0.2), inset 0 -2px 8px rgba(18,24,14,0.4)",
    labelBg: "linear-gradient(180deg, #fcfaf2 0%, #ede6d1 100%)",
    labelInk: "#1d241a",
    labelMuted: "#5e6a55",
    accent: "#9a6c3e",
    screwColor: "#c8b38a",
    windowBg: "linear-gradient(180deg, #141a12 0%, #0b0f0a 100%)",
    coilColor: "#3f291d",
    reelRing: "#ebe6d8",
    reelSpoke: "#566a49",
    textOnShell: "#e3e8dc"
  },
  midnight: {
    id: "midnight",
    name: "Midnight Brass",
    tagline: "Late-night studio deck",
    swatch: "#1b1d24",
    shellBg: "linear-gradient(155deg, #2a2e38 0%, #191b22 58%, #0f1116 100%)",
    shellBorder: "rgba(209, 166, 99, 0.38)",
    shellBevel: "inset 0 1px 0 rgba(255,244,218,0.14), inset 0 -2px 10px rgba(0,0,0,0.58)",
    labelBg: "linear-gradient(180deg, #f9f3e6 0%, #e7dac0 100%)",
    labelInk: "#161820",
    labelMuted: "#615b52",
    accent: "#c9954c",
    screwColor: "#d9b174",
    windowBg: "linear-gradient(180deg, #0b0c10 0%, #06070a 100%)",
    coilColor: "#4f3220",
    reelRing: "#efe4cf",
    reelSpoke: "#b78b4b",
    textOnShell: "#d9cfbe"
  }
};

export const shellThemeList: ShellThemeMeta[] = [
  shellThemes.ivory,
  shellThemes.smoked,
  shellThemes.oxblood,
  shellThemes.moss,
  shellThemes.midnight
];

export const motionTokens = {
  gentleEase: [0.22, 1, 0.36, 1] as const,
  durations: {
    fast: 0.24,
    calm: 0.5,
    reveal: 0.68,
    object: 0.78,
    drift: 7.5,
    reel: 6.5
  }
} as const;

export const typographyTokens = {
  heroTitle: "font-display text-[clamp(3.3rem,8vw,7.4rem)] leading-[0.9] tracking-[-0.025em] text-ink-900",
  receiverTitle: "break-words font-display text-[clamp(3.1rem,7.2vw,6.4rem)] leading-[0.92] tracking-[-0.025em] text-ink-900",
  sealedTitle: "mx-auto mt-5 max-w-3xl break-words font-display text-[clamp(2.8rem,6.5vw,5.6rem)] leading-[0.94] tracking-[-0.02em] text-ink-900",
  sectionTitle: "font-display text-[clamp(2.6rem,4.8vw,4.3rem)] leading-[1.0] tracking-[-0.02em] text-ink-900",
  cardTitle: "font-display text-3xl tracking-[-0.015em] text-ink-900",
  panelTitle: "font-display text-[1.9rem] leading-none text-ink-900",
  body: "leading-7 text-ink-500",
  bodyLarge: "text-lg leading-8 text-ink-500",
  eyebrow: "font-mono text-[0.72rem] uppercase tracking-[0.2em] text-ink-400",
  caption: "font-mono text-[0.7rem] uppercase tracking-[0.18em] text-ink-400",
  footerQuote: "font-display text-[clamp(2.9rem,6.6vw,6.6rem)] leading-[0.94] tracking-[-0.02em] text-paper-100"
} as const;

export const surfaceTokens = {
  panel: "rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.76)] shadow-insetpaper",
  object: "rounded-[2rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface))] shadow-object shadow-insetpaper",
  letter: "letter-card rounded-[1.7rem] border"
} as const;

export const buttonTokens = {
  base: "button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium",
  primary: "bg-rosewood px-6 text-paper-100 hover:bg-ink-900 disabled:cursor-not-allowed disabled:opacity-60",
  ink: "bg-ink-900 px-5 text-paper-100 hover:bg-rosewood disabled:cursor-not-allowed disabled:opacity-60",
  quiet: "border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.64)] px-6 text-ink-700 hover:border-brass hover:text-ink-900",
  link: "border border-[rgb(var(--border))] bg-[rgb(var(--surface))] px-4 text-ink-700 hover:border-brass"
} as const;
