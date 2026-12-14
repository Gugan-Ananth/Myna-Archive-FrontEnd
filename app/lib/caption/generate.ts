import type { ReactNode } from "react";
import { captionSatoriFonts } from "./fonts";
import {
  buildCaptionLayout,
  captionFrame,
  isCaptionExportTooTall,
  storyBlocks,
  type CaptionSourceSize,
  type MeasuredHeights,
} from "./measures";
import { CaptionMeasureSheet, CaptionPoster } from "./poster";
import {
  CAPTION_EXPORT_SCALE,
  CAPTION_MAX_EXPORT_HEIGHT,
  normalizeCaptionStory,
  parseCaptionSpec,
  type CaptionSpec,
} from "./types";

async function loadSharp() {
  return (await import("sharp")).default;
}

async function loadSatori() {
  return (await import("satori")).default;
}

export type GenerateCaptionInput = {
  image: Buffer | null;
  story: string;
  spec: CaptionSpec | unknown;
};

export type GenerateCaptionResult = {
  png: Buffer;
  width: number;
  height: number;
};

export class CaptionTooTallError extends Error {
  readonly code = "caption-too-tall";

  constructor() {
    super("This story is too long for one poster.");
    this.name = "CaptionTooTallError";
  }
}

type SatoriNode = {
  width: number;
  height: number;
  props?: Record<string, unknown> | null;
};

type SatoriFont = Awaited<ReturnType<typeof captionSatoriFonts>>[number];

type SatoriRender = (
  element: ReactNode,
  options: {
    width: number;
    height: number;
    fonts: SatoriFont[];
    onNodeDetected?: (node: SatoriNode) => void;
  },
) => Promise<string>;

async function prepareImage(
  input: Buffer,
  width: number,
  height: number,
): Promise<string> {
  const sharp = await loadSharp();
  const resized = await sharp(input)
    .rotate()
    .resize(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)), {
      fit: "cover",
      position: "centre",
    })
    .png()
    .toBuffer();
  return `data:image/png;base64,${resized.toString("base64")}`;
}

function attr(props: Record<string, unknown>, name: string): unknown {
  return props[name];
}

function blockIndex(value: unknown): number {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isInteger(parsed)) return parsed;
  }
  return -1;
}

async function measureStory(
  satori: SatoriRender,
  fonts: SatoriFont[],
  spec: CaptionSpec,
  story: string,
  source: CaptionSourceSize,
): Promise<MeasuredHeights> {
  const frame = captionFrame(spec, CAPTION_EXPORT_SCALE, source);
  const blocks = storyBlocks(story);
  const lineCount = blocks.filter((block) => block.kind === "line").length;
  const full = blocks.map(() => 0);
  const narrow = frame.narrowWidth != null ? blocks.map(() => 0) : null;
  let title = 0;
  let subtitle = 0;
  let sawLine = false;
  let sawTitle = false;
  let sawSubtitle = false;

  if (lineCount === 0 && !spec.title && !spec.subtitle) {
    return { full, narrow, title, subtitle };
  }

  const probe = buildCaptionLayout({
    spec,
    story,
    source,
    scale: CAPTION_EXPORT_SCALE,
    measured: null,
  });
  const probeWidth = frame.fullWidth + (frame.narrowWidth ?? 0);

  await satori(
    CaptionMeasureSheet({
      spec,
      blocks,
      layout: probe,
      fullWidth: frame.fullWidth,
      narrowWidth: frame.narrowWidth,
      engine: "satori",
    }),
    {
      width: Math.max(1, probeWidth),
      height: CAPTION_MAX_EXPORT_HEIGHT,
      fonts,
      onNodeDetected(node) {
        const props = node.props ?? {};
        const height = Number(node.height);
        const finite = Number.isFinite(height) && height > 0;
        if (attr(props, "data-caption-title") != null) {
          sawTitle = true;
          if (finite) title = height;
        }
        if (attr(props, "data-caption-subtitle") != null) {
          sawSubtitle = true;
          if (finite) subtitle = height;
        }
        const index = blockIndex(attr(props, "data-caption-block"));
        const scope = attr(props, "data-caption-scope");
        if (index < 0 || index >= blocks.length) return;
        if (blocks[index]?.kind !== "line") return;
        if (scope !== "full" && scope !== "narrow") return;
        sawLine = true;
        const target = scope === "full" ? full : narrow;
        if (target && finite) target[index] = height;
      },
    },
  );

  if (lineCount > 0 && !sawLine) {
    throw new Error("Could not compose this caption.");
  }
  if (spec.title && !sawTitle) {
    throw new Error("Could not compose this caption.");
  }
  if (spec.subtitle && !sawSubtitle) {
    throw new Error("Could not compose this caption.");
  }
  const tooTallLine = [...full, ...(narrow ?? [])].some((height) =>
    isCaptionExportTooTall(height),
  );
  if (tooTallLine) throw new CaptionTooTallError();
  return { full, narrow, title, subtitle };
}

export async function generateCaptionImage(
  input: GenerateCaptionInput,
): Promise<GenerateCaptionResult> {
  const spec = parseCaptionSpec(input.spec);
  const story = normalizeCaptionStory(input.story);
  const sharp = await loadSharp();
  const satori = (await loadSatori()) as unknown as SatoriRender;
  let source: CaptionSourceSize = null;
  if (input.image) {
    const meta = await sharp(input.image).rotate().metadata();
    if (meta.width && meta.height) {
      source = { width: meta.width, height: meta.height };
    }
  } else if (spec.sourceWidth && spec.sourceHeight) {
    source = { width: spec.sourceWidth, height: spec.sourceHeight };
  }

  const fonts = await captionSatoriFonts(spec.fontFamily);
  const measured = await measureStory(satori, fonts, spec, story, source);
  const layout = buildCaptionLayout({
    spec,
    story,
    source,
    scale: CAPTION_EXPORT_SCALE,
    measured,
  });
  if (isCaptionExportTooTall(layout.height)) throw new CaptionTooTallError();

  let figureUrl: string | null = null;
  if (input.image && layout.figure) {
    figureUrl = await prepareImage(
      input.image,
      layout.figure.width,
      layout.figure.height,
    );
  }

  const svg = await satori(
    CaptionPoster({
      spec,
      layout,
      figureUrl,
      engine: "satori",
    }),
    {
      width: layout.width,
      height: layout.height,
      fonts,
    },
  );

  const png = await sharp(Buffer.from(svg))
    .png({ compressionLevel: 8 })
    .toBuffer();
  return { png, width: layout.width, height: layout.height };
}
