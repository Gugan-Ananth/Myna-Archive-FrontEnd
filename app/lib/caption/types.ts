export const CAPTION_FIGURE_PLACEMENTS = [
  "corner-right",
  "corner-left",
  "corner-top-right",
  "corner-top-left",
  "band-top",
  "band-bottom",
  "column-left",
  "column-right",
  "overlay",
  "polaroid",
  "none",
] as const;

export type CaptionFigurePlacement =
  (typeof CAPTION_FIGURE_PLACEMENTS)[number];

export const CAPTION_FIGURE_SCALES = ["small", "medium", "large"] as const;
export type CaptionFigureScale = (typeof CAPTION_FIGURE_SCALES)[number];

export const CAPTION_PADDINGS = ["tight", "regular", "wide"] as const;
export type CaptionPadding = (typeof CAPTION_PADDINGS)[number];

export const CAPTION_TYPE_SIZES = ["small", "regular", "large"] as const;
export type CaptionTypeSize = (typeof CAPTION_TYPE_SIZES)[number];

export const CAPTION_ALIGNS = ["left", "center", "right"] as const;
export type CaptionAlign = (typeof CAPTION_ALIGNS)[number];

export const CAPTION_BODY_STYLES = ["prose", "list"] as const;
export type CaptionBodyStyle = (typeof CAPTION_BODY_STYLES)[number];

export const CAPTION_FONTS = [
  "Inter",
  "Serif",
  "Playfair",
  "Georgia",
  "Times New Roman",
  "Arial",
  "Courier New",
] as const;
export type CaptionFont = (typeof CAPTION_FONTS)[number];

export function isCaptionFont(value: unknown): value is CaptionFont {
  return (
    typeof value === "string" &&
    (CAPTION_FONTS as readonly string[]).includes(value)
  );
}

export const CAPTION_ASSET_COUNT = 1;
export const MAX_CAPTION_STORY_CHARS = 6_000;
export const CAPTION_DESIGN_WIDTH = 1080;
export const CAPTION_EXPORT_SCALE = 2;
export const CAPTION_MAX_EXPORT_HEIGHT = 16_000;
export const CAPTION_MIN_TEXT_COLUMN = 160;
export const CAPTION_TITLE_MAX = 400;

export function normalizeCaptionStory(story: string): string {
  return story.replace(/\r\n/g, "\n").trim();
}

export const CAPTION_PALETTE_IDS = ["paper", "ink", "sage", "rose", "ocean", "plum"] as const;
export type CaptionPaletteId = (typeof CAPTION_PALETTE_IDS)[number];

export const CAPTION_PALETTES: Record<
  CaptionPaletteId,
  { text: string; ground: string; panel: string; swatch: string }
> = {
  paper: {
    swatch: "#e4cfc0",
    text: "#3a2418",
    ground: "linear-gradient(to bottom, #f6f0e6, #e4c4ae)",
    panel: "rgba(246, 240, 230, 0.92)",
  },
  ink: {
    swatch: "#2a2433",
    text: "#f3eefc",
    ground: "#121018",
    panel: "rgba(18, 16, 24, 0.82)",
  },
  sage: {
    text: "#183b30",
    ground: "linear-gradient(to bottom, #eff6e9, #bed7c6)",
    panel: "#e4f0dd",
    swatch: "#bed7c6",
  },
  rose: {
    text: "#582539",
    ground: "linear-gradient(to bottom, #fff2ed, #efc4ce)",
    panel: "#fce5e5",
    swatch: "#efc4ce",
  },
  ocean: {
    text: "#e1faff",
    ground: "linear-gradient(to bottom, #17495e, #0b2039)",
    panel: "#102d45",
    swatch: "#17495e",
  },
  plum: {
    text: "#fff0fa",
    ground: "linear-gradient(to bottom, #532d55, #241329)",
    panel: "#351e3e",
    swatch: "#532d55",
  },
};

export type CaptionSpec = {
  version: 2;
  width: typeof CAPTION_DESIGN_WIDTH;
  palette: CaptionPaletteId;
  fontFamily: CaptionFont;
  typeSize: CaptionTypeSize;
  padding: CaptionPadding;
  title: string;
  subtitle: string;
  titleAlign: CaptionAlign;
  bodyStyle: CaptionBodyStyle;
  bodyAlign: CaptionAlign;
  figurePlacement: CaptionFigurePlacement;
  figureScale: CaptionFigureScale;
  /** Bunny Storage path of the original photo. Empty when the poster has no figure. */
  sourcePublicId: string;
  /** Derived by the backend for display. Never submitted for rendering. */
  sourceMediaUrl?: string;
  sourceWidth: number | null;
  sourceHeight: number | null;
};

export const DEFAULT_CAPTION_SPEC: CaptionSpec = {
  version: 2,
  width: CAPTION_DESIGN_WIDTH,
  palette: "paper",
  fontFamily: "Playfair",
  typeSize: "regular",
  padding: "regular",
  title: "",
  subtitle: "",
  titleAlign: "center",
  bodyStyle: "prose",
  bodyAlign: "left",
  figurePlacement: "corner-right",
  figureScale: "medium",
  sourcePublicId: "",
  sourceMediaUrl: "",
  sourceWidth: null,
  sourceHeight: null,
};

const V1_TEMPLATES = [
  "side-by-side",
  "image-top",
  "image-bottom",
  "text-overlay",
  "polaroid",
] as const;

type V1Template = (typeof V1_TEMPLATES)[number];

const V1_PLACEMENT: Record<V1Template, CaptionFigurePlacement> = {
  "side-by-side": "column-left",
  "image-top": "band-top",
  "image-bottom": "band-bottom",
  "text-overlay": "overlay",
  polaroid: "polaroid",
};

const PAPER_BACKGROUNDS = new Set(["#faf8ff", "#f6f0e6"]);

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" &&
    (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function parseTitle(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, CAPTION_TITLE_MAX);
}

function parseSourcePublicId(value: unknown): string {
  if (typeof value !== "string") return "";
  const id = value.trim();
  if (!id || id.includes("..") || id.length > 500) return "";
  return id;
}

function parseSourceMediaUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const url = value.trim();
  if (!url || url.length > 2000) return "";
  return url;
}

function parseOptionalDim(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(n, 20_000);
}

function typeSizeFromFont(size: number): CaptionTypeSize {
  if (size <= 20) return "small";
  if (size <= 32) return "regular";
  return "large";
}

function paddingFromPx(px: number): CaptionPadding {
  if (px <= 48) return "tight";
  if (px <= 80) return "regular";
  return "wide";
}

function paletteFromBackground(value: unknown): CaptionPaletteId {
  if (typeof value !== "string") return "ink";
  return PAPER_BACKGROUNDS.has(value.trim().toLowerCase()) ? "paper" : "ink";
}

function isV1Record(input: Record<string, unknown>): boolean {
  if (input.version === 2) return false;
  if (typeof input.figurePlacement === "string" && input.version !== 1) {
    return false;
  }
  if (input.version === 1) return true;
  return (
    typeof input.template === "string" &&
    (V1_TEMPLATES as readonly string[]).includes(input.template)
  );
}

function sourceFields(input: Record<string, unknown>): Pick<
  CaptionSpec,
  "sourcePublicId" | "sourceMediaUrl" | "sourceWidth" | "sourceHeight"
> {
  return {
    sourcePublicId: parseSourcePublicId(input.sourcePublicId),
    sourceMediaUrl: parseSourceMediaUrl(input.sourceMediaUrl),
    sourceWidth: parseOptionalDim(input.sourceWidth),
    sourceHeight: parseOptionalDim(input.sourceHeight),
  };
}

function parseV1(input: Record<string, unknown>): CaptionSpec {
  const template = oneOf(
    input.template,
    V1_TEMPLATES,
    "side-by-side",
  );
  const fontSize = Math.round(Number(input.fontSize) || 24);
  const padding = Math.round(Number(input.padding) || 40);
  return {
    ...DEFAULT_CAPTION_SPEC,
    fontFamily: isCaptionFont(input.fontFamily)
      ? input.fontFamily
      : DEFAULT_CAPTION_SPEC.fontFamily,
    typeSize: typeSizeFromFont(fontSize),
    padding: paddingFromPx(padding),
    palette: paletteFromBackground(input.background),
    figurePlacement: V1_PLACEMENT[template],
    ...sourceFields(input),
  };
}

function parseV2(input: Record<string, unknown>): CaptionSpec {
  return {
    version: 2,
    width: CAPTION_DESIGN_WIDTH,
    palette: oneOf(input.palette, CAPTION_PALETTE_IDS, "paper"),
    fontFamily: isCaptionFont(input.fontFamily)
      ? input.fontFamily
      : DEFAULT_CAPTION_SPEC.fontFamily,
    typeSize: oneOf(input.typeSize, CAPTION_TYPE_SIZES, "regular"),
    padding: oneOf(input.padding, CAPTION_PADDINGS, "regular"),
    title: parseTitle(input.title),
    subtitle: parseTitle(input.subtitle),
    titleAlign: oneOf(input.titleAlign, CAPTION_ALIGNS, "center"),
    bodyStyle: oneOf(input.bodyStyle, CAPTION_BODY_STYLES, "prose"),
    bodyAlign: oneOf(input.bodyAlign, CAPTION_ALIGNS, "left"),
    figurePlacement: oneOf(
      input.figurePlacement,
      CAPTION_FIGURE_PLACEMENTS,
      "corner-right",
    ),
    figureScale: oneOf(input.figureScale, CAPTION_FIGURE_SCALES, "medium"),
    ...sourceFields(input),
  };
}

export function parseCaptionSpec(raw: unknown): CaptionSpec {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_CAPTION_SPEC };
  }
  const input = raw as Record<string, unknown>;
  if (isV1Record(input)) return parseV1(input);
  return parseV2(input);
}

export function captionPaletteId(spec: CaptionSpec): CaptionPaletteId {
  return spec.palette;
}

export function specWithPalette(
  spec: CaptionSpec,
  palette: CaptionPaletteId,
): CaptionSpec {
  return { ...spec, palette };
}

export function figureScaleApplies(
  placement: CaptionFigurePlacement,
): boolean {
  return (
    placement.startsWith("corner-") ||
    placement.startsWith("band-") ||
    placement.startsWith("column-")
  );
}

export function placementNeedsPhoto(
  placement: CaptionFigurePlacement,
): boolean {
  return placement !== "none";
}

/** CSS stack for the live poster. Matches the story editor where names overlap. */
export function captionFontFamily(family: CaptionFont): string {
  switch (family) {
    case "Playfair":
    case "Serif":
      return 'var(--font-playfair), "Playfair", Georgia, serif';
    case "Georgia":
      return "Georgia, serif";
    case "Times New Roman":
      return '"Times New Roman", Times, serif';
    case "Arial":
      return "Arial, Helvetica, sans-serif";
    case "Courier New":
      return '"Courier New", Courier, monospace';
    default:
      return "var(--font-jost), ui-sans-serif, sans-serif";
  }
}

/** Satori registered family for the composed still. */
export const CAPTION_SATORI_FONT = "CaptionText";
