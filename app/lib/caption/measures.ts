import {
  CAPTION_DESIGN_WIDTH,
  CAPTION_EXPORT_SCALE,
  CAPTION_MAX_EXPORT_HEIGHT,
  CAPTION_MIN_TEXT_COLUMN,
  normalizeCaptionStory,
  type CaptionFigurePlacement,
  type CaptionFigureScale,
  type CaptionPadding,
  type CaptionSpec,
  type CaptionTypeSize,
} from "./types";

/** A story line, or the half-line gap a blank line leaves between paragraphs. */
export type StoryBlock = { kind: "line"; text: string } | { kind: "gap" };

export type CaptionSourceSize = { width: number; height: number } | null;

export type MeasuredHeights = {
  /** Pixel heights parallel to the story blocks. Gaps are ignored. */
  full: number[];
  /** Same blocks at the narrow column. Null when the placement has no narrow column. */
  narrow: number[] | null;
  title: number;
  subtitle: number;
};

export type CaptionLayout = {
  width: number;
  height: number;
  padding: number;
  contentWidth: number;
  titleGap: number;
  figureGap: number;
  titleSize: number;
  bodySize: number;
  titleLineHeight: number;
  bodyLineHeight: number;
  blockGap: number;
  titleToNext: number;
  figureGapBefore: number;
  figureGapAfter: number;
  above: StoryBlock[];
  beside: StoryBlock[];
  below: StoryBlock[];
  besideWidth: number;
  rowHeight: number;
  figure: { width: number; height: number } | null;
  panelHeight: number;
};

type Step = { padding: number; titleGap: number; figureGap: number };

const PADDING: Record<CaptionPadding, Step> = {
  tight: { padding: 40, titleGap: 32, figureGap: 24 },
  regular: { padding: 72, titleGap: 56, figureGap: 36 },
  wide: { padding: 96, titleGap: 72, figureGap: 48 },
};

const TITLE_LH = 1.08;
const BODY_LH = 1.55;

const TYPE: Record<
  CaptionTypeSize,
  { title: number; body: number }
> = {
  small: { title: 48, body: 22 },
  regular: { title: 72, body: 30 },
  large: { title: 96, body: 40 },
};

type FigureStep = {
  cornerFrac: number;
  cornerMaxH: number;
  bandH: number;
  columnFrac: number;
};

const FIGURE: Record<CaptionFigureScale, FigureStep> = {
  small: { cornerFrac: 0.28, cornerMaxH: 420, bandH: 360, columnFrac: 0.32 },
  medium: { cornerFrac: 0.38, cornerMaxH: 640, bandH: 520, columnFrac: 0.42 },
  large: { cornerFrac: 0.5, cornerMaxH: 860, bandH: 720, columnFrac: 0.5 },
};

const CHAR_EM = 0.55;
const POLAROID_MAX_H = 860;
const FALLBACK_ASPECT = 4 / 3;

export type CaptionFrame = {
  sheetWidth: number;
  padding: number;
  contentWidth: number;
  titleGap: number;
  figureGap: number;
  titleSize: number;
  bodySize: number;
  titleLineHeight: number;
  bodyLineHeight: number;
  blockGap: number;
  discWidth: number;
  fullWidth: number;
  narrowWidth: number | null;
  /** Known before text measurement. Column height is only the minimum. */
  figure: { width: number; height: number } | null;
  columnMinHeight: number;
};

function px(value: number): number {
  return Math.round(value);
}

function sourceAspect(source: CaptionSourceSize): number {
  if (source && source.width > 0 && source.height > 0) {
    return source.height / source.width;
  }
  return FALLBACK_ASPECT;
}

export function storyBlocks(story: string): StoryBlock[] {
  const lines = normalizeCaptionStory(story).split("\n");
  const blocks: StoryBlock[] = [];
  for (const line of lines) {
    if (line.trim() === "") {
      if (blocks.length > 0 && blocks[blocks.length - 1]?.kind !== "gap") {
        blocks.push({ kind: "gap" });
      }
      continue;
    }
    blocks.push({ kind: "line", text: line });
  }
  while (blocks[0]?.kind === "gap") blocks.shift();
  while (blocks[blocks.length - 1]?.kind === "gap") blocks.pop();
  return blocks;
}

export function placementNeedsNarrow(
  placement: CaptionFigurePlacement,
): boolean {
  return (
    placement.startsWith("corner-") || placement.startsWith("column-")
  );
}

export function isTopCorner(placement: CaptionFigurePlacement): boolean {
  return placement === "corner-top-right" || placement === "corner-top-left";
}

export function figureOnLeft(placement: CaptionFigurePlacement): boolean {
  return (
    placement === "corner-left" ||
    placement === "corner-top-left" ||
    placement === "column-left"
  );
}

export function captionFrame(
  spec: CaptionSpec,
  scale: number,
  source: CaptionSourceSize,
): CaptionFrame {
  const step = PADDING[spec.padding];
  const type = TYPE[spec.typeSize];
  const figure = FIGURE[spec.figureScale];
  const sheetWidth = px(CAPTION_DESIGN_WIDTH * scale);
  const padding = px(step.padding * scale);
  const titleGap = px(step.titleGap * scale);
  const figureGap = px(step.figureGap * scale);
  const titleSize = px(type.title * scale);
  const bodySize = px(type.body * scale);
  const contentWidth = Math.max(1, sheetWidth - padding * 2);
  const blockGap = px(0.5 * bodySize * BODY_LH);
  const discWidth = px(bodySize * 0.9);
  const minText = px(CAPTION_MIN_TEXT_COLUMN * scale);
  const columnMinHeight = px(figure.cornerMaxH * scale);
  const aspect = sourceAspect(source);
  const maxFigure = Math.max(1, contentWidth - figureGap - minText);

  let narrowWidth: number | null = null;
  let figureBox: { width: number; height: number } | null = null;

  if (spec.figurePlacement.startsWith("corner-")) {
    const width = Math.max(
      1,
      Math.min(px(CAPTION_DESIGN_WIDTH * figure.cornerFrac * scale), maxFigure),
    );
    const height = Math.max(
      1,
      Math.min(columnMinHeight, px(width * aspect)),
    );
    figureBox = { width, height };
    narrowWidth = Math.max(1, contentWidth - width - figureGap);
  } else if (spec.figurePlacement.startsWith("band-")) {
    figureBox = { width: contentWidth, height: px(figure.bandH * scale) };
  } else if (spec.figurePlacement.startsWith("column-")) {
    const width = Math.max(
      1,
      Math.min(px(CAPTION_DESIGN_WIDTH * figure.columnFrac * scale), maxFigure),
    );
    figureBox = { width, height: columnMinHeight };
    narrowWidth = Math.max(1, contentWidth - width - figureGap);
  } else if (spec.figurePlacement === "polaroid") {
    const cap = px(POLAROID_MAX_H * scale);
    figureBox = {
      width: contentWidth,
      height: Math.max(1, Math.min(cap, px(contentWidth * aspect))),
    };
  }

  return {
    sheetWidth,
    padding,
    contentWidth,
    titleGap,
    figureGap,
    titleSize,
    bodySize,
    titleLineHeight: TITLE_LH,
    bodyLineHeight: BODY_LH,
    blockGap,
    discWidth,
    fullWidth: contentWidth,
    narrowWidth: placementNeedsNarrow(spec.figurePlacement) ? narrowWidth : null,
    figure: figureBox,
    columnMinHeight,
  };
}

function estimateWrapped(
  text: string,
  width: number,
  fontSize: number,
  lineHeight: number,
  inset: number,
): number {
  const usable = Math.max(1, width - inset);
  const charW = Math.max(1, fontSize * CHAR_EM);
  const perLine = Math.max(1, Math.floor(usable / charW));
  const lines = Math.max(1, Math.ceil(Math.max(1, text.length) / perLine));
  return Math.ceil(lines * fontSize * lineHeight);
}

function resolveLines(
  blocks: StoryBlock[],
  provided: number[] | null,
  width: number,
  frame: CaptionFrame,
  list: boolean,
): number[] {
  const inset = list ? frame.discWidth : 0;
  return blocks.map((block, index) => {
    if (block.kind === "gap") return 0;
    const given = provided?.[index];
    if (given && given > 0) return Math.ceil(given);
    return estimateWrapped(
      block.text,
      width,
      frame.bodySize,
      frame.bodyLineHeight,
      inset,
    );
  });
}

function blockSize(
  block: StoryBlock,
  lineHeight: number,
  gap: number,
): number {
  return block.kind === "gap" ? gap : lineHeight;
}

function sumRange(
  blocks: StoryBlock[],
  heights: number[],
  from: number,
  to: number,
  gap: number,
): number {
  let total = 0;
  for (let index = from; index < to; index += 1) {
    const block = blocks[index];
    if (!block) continue;
    total += blockSize(block, heights[index] ?? 0, gap);
  }
  return total;
}

/**
 * Bottom corners keep a short story full width, with an empty column beside
 * the figure. A longer story puts only the trailing blocks that fit in the
 * figure height into that column. One oversized line still goes there.
 */
function splitBottom(
  blocks: StoryBlock[],
  full: number[],
  narrow: number[],
  figureHeight: number,
  gap: number,
): number {
  if (blocks.length === 0) return 0;
  const fullHeight = sumRange(blocks, full, 0, blocks.length, gap);
  if (fullHeight <= figureHeight) return blocks.length;
  let used = 0;
  let start = blocks.length;
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!block) continue;
    const height = blockSize(block, narrow[index] ?? 0, gap);
    if (used === 0 && height > figureHeight) {
      start = index;
      break;
    }
    if (used + height > figureHeight) break;
    used += height;
    start = index;
  }
  while (start < blocks.length && blocks[start]?.kind === "gap") start += 1;
  return start;
}

function splitTop(
  blocks: StoryBlock[],
  narrow: number[],
  figureHeight: number,
  gap: number,
): number {
  if (blocks.length === 0) return 0;
  const narrowHeight = sumRange(blocks, narrow, 0, blocks.length, gap);
  if (narrowHeight <= figureHeight) return blocks.length;
  let used = 0;
  let end = 0;
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (!block) continue;
    const height = blockSize(block, narrow[index] ?? 0, gap);
    if (used === 0 && height > figureHeight) {
      end = index + 1;
      break;
    }
    if (used + height > figureHeight) break;
    used += height;
    end = index + 1;
  }
  while (end > 0 && blocks[end - 1]?.kind === "gap") end -= 1;
  return end;
}

function titleBlockHeight(
  spec: CaptionSpec,
  frame: CaptionFrame,
  measured: MeasuredHeights | null,
): { title: number; subtitle: number; total: number } {
  const title = spec.title
    ? measured?.title && measured.title > 0
      ? Math.ceil(measured.title)
      : estimateWrapped(
          spec.title,
          frame.fullWidth,
          frame.titleSize,
          frame.titleLineHeight,
          0,
        )
    : 0;
  const subtitle = spec.subtitle
    ? measured?.subtitle && measured.subtitle > 0
      ? Math.ceil(measured.subtitle)
      : estimateWrapped(
          spec.subtitle,
          frame.fullWidth,
          frame.titleSize,
          frame.titleLineHeight,
          0,
        )
    : 0;
  return { title, subtitle, total: title + subtitle };
}

function baseLayout(
  frame: CaptionFrame,
  above: StoryBlock[],
  beside: StoryBlock[],
  below: StoryBlock[],
  besideWidth: number,
  rowHeight: number,
  figure: { width: number; height: number } | null,
  extras: {
    height: number;
    titleToNext: number;
    figureGapBefore: number;
    figureGapAfter: number;
    panelHeight: number;
  },
): CaptionLayout {
  return {
    width: frame.sheetWidth,
    height: Math.ceil(extras.height),
    padding: frame.padding,
    contentWidth: frame.contentWidth,
    titleGap: frame.titleGap,
    figureGap: frame.figureGap,
    titleSize: frame.titleSize,
    bodySize: frame.bodySize,
    titleLineHeight: frame.titleLineHeight,
    bodyLineHeight: frame.bodyLineHeight,
    blockGap: frame.blockGap,
    titleToNext: extras.titleToNext,
    figureGapBefore: extras.figureGapBefore,
    figureGapAfter: extras.figureGapAfter,
    above,
    beside,
    below,
    besideWidth,
    rowHeight,
    figure,
    panelHeight: extras.panelHeight,
  };
}

export function buildCaptionLayout(input: {
  spec: CaptionSpec;
  story: string;
  source: CaptionSourceSize;
  scale: number;
  measured?: MeasuredHeights | null;
}): CaptionLayout {
  const frame = captionFrame(input.spec, input.scale, input.source);
  const blocks = storyBlocks(input.story);
  const list = input.spec.bodyStyle === "list";
  const measured = input.measured ?? null;
  const full = resolveLines(
    blocks,
    measured?.full ?? null,
    frame.fullWidth,
    frame,
    list,
  );
  const narrow = resolveLines(
    blocks,
    measured?.narrow ?? null,
    frame.narrowWidth ?? frame.fullWidth,
    frame,
    list,
  );
  const titles = titleBlockHeight(input.spec, frame, measured);
  const gap = frame.blockGap;
  const placement = input.spec.figurePlacement;
  const pad = frame.padding;

  if (placement.startsWith("corner-") && frame.figure) {
    const figure = frame.figure;
    if (isTopCorner(placement)) {
      const end = splitTop(blocks, narrow, figure.height, gap);
      const beside = blocks.slice(0, end);
      const below = blocks.slice(end);
      const besideHeight = sumRange(blocks, narrow, 0, end, gap);
      const belowHeight = sumRange(blocks, full, end, blocks.length, gap);
      const rowHeight = Math.max(besideHeight, figure.height);
      const titleToNext = titles.total > 0 ? frame.titleGap : 0;
      const height = pad + titles.total + titleToNext + rowHeight + belowHeight + pad;
      return baseLayout(frame, [], beside, below, frame.narrowWidth ?? 0, rowHeight, figure, {
        height,
        titleToNext,
        figureGapBefore: 0,
        figureGapAfter: 0,
        panelHeight: 0,
      });
    }
    const aboveEnd = splitBottom(blocks, full, narrow, figure.height, gap);
    const above = blocks.slice(0, aboveEnd);
    const beside = blocks.slice(aboveEnd);
    const aboveHeight = sumRange(blocks, full, 0, aboveEnd, gap);
    const besideHeight = sumRange(blocks, narrow, aboveEnd, blocks.length, gap);
    const rowHeight = Math.max(besideHeight, figure.height);
    const titleToNext = titles.total > 0 ? frame.titleGap : 0;
    const height = pad + titles.total + titleToNext + aboveHeight + rowHeight + pad;
    return baseLayout(
      frame,
      above,
      beside,
      [],
      frame.narrowWidth ?? 0,
      rowHeight,
      figure,
      {
        height,
        titleToNext,
        figureGapBefore: 0,
        figureGapAfter: 0,
        panelHeight: 0,
      },
    );
  }

  if (placement.startsWith("column-") && frame.figure) {
    const besideHeight = sumRange(blocks, narrow, 0, blocks.length, gap);
    const rowHeight = Math.max(besideHeight, frame.columnMinHeight);
    const figure = { width: frame.figure.width, height: rowHeight };
    const titleToNext = titles.total > 0 ? frame.titleGap : 0;
    const height = pad + titles.total + titleToNext + rowHeight + pad;
    return baseLayout(frame, [], blocks, [], frame.narrowWidth ?? 0, rowHeight, figure, {
      height,
      titleToNext,
      figureGapBefore: 0,
      figureGapAfter: 0,
      panelHeight: 0,
    });
  }

  if (placement === "band-top" && frame.figure) {
    const bodyHeight = sumRange(blocks, full, 0, blocks.length, gap);
    const titleToNext = titles.total > 0 ? frame.titleGap : 0;
    const figureGapAfter = bodyHeight > 0 ? frame.figureGap : 0;
    const height =
      pad + titles.total + titleToNext + frame.figure.height + figureGapAfter + bodyHeight + pad;
    return baseLayout(frame, [], [], blocks, 0, 0, frame.figure, {
      height,
      titleToNext,
      figureGapBefore: 0,
      figureGapAfter,
      panelHeight: 0,
    });
  }

  if (placement === "band-bottom" && frame.figure) {
    const bodyHeight = sumRange(blocks, full, 0, blocks.length, gap);
    const titleToNext = titles.total > 0 && bodyHeight > 0 ? frame.titleGap : titles.total > 0 ? frame.titleGap : 0;
    const figureGapBefore = bodyHeight > 0 ? frame.figureGap : 0;
    const height =
      pad + titles.total + titleToNext + bodyHeight + figureGapBefore + frame.figure.height + pad;
    return baseLayout(frame, blocks, [], [], 0, 0, frame.figure, {
      height,
      titleToNext,
      figureGapBefore,
      figureGapAfter: 0,
      panelHeight: 0,
    });
  }

  if (placement === "polaroid" && frame.figure) {
    const bodyHeight = sumRange(blocks, full, 0, blocks.length, gap);
    const figureGapAfter = titles.total > 0 || bodyHeight > 0 ? frame.figureGap : 0;
    const titleToNext = titles.total > 0 && bodyHeight > 0 ? frame.titleGap : 0;
    const height =
      pad +
      frame.figure.height +
      figureGapAfter +
      titles.total +
      titleToNext +
      bodyHeight +
      pad;
    return baseLayout(frame, [], [], blocks, 0, 0, frame.figure, {
      height,
      titleToNext,
      figureGapBefore: 0,
      figureGapAfter,
      panelHeight: 0,
    });
  }

  if (placement === "overlay") {
    const bodyHeight = sumRange(blocks, full, 0, blocks.length, gap);
    const titleToNext = titles.total > 0 && bodyHeight > 0 ? frame.titleGap : 0;
    const panelHeight = pad + titles.total + titleToNext + bodyHeight + pad;
    // Reserve a separate panel so even a long story leaves the entire photo visible.
    const photoHeight = Math.max(1, Math.min(
      px(frame.sheetWidth * sourceAspect(input.source)),
      px(2 * frame.sheetWidth),
    ));
    const height = photoHeight + panelHeight;
    return baseLayout(
      frame,
      [],
      [],
      blocks,
      0,
      0,
      { width: frame.sheetWidth, height: photoHeight },
      {
        height,
        titleToNext,
        figureGapBefore: 0,
        figureGapAfter: 0,
        panelHeight,
      },
    );
  }

  const bodyHeight = sumRange(blocks, full, 0, blocks.length, gap);
  const titleToNext = titles.total > 0 && bodyHeight > 0 ? frame.titleGap : 0;
  const height = pad + titles.total + titleToNext + bodyHeight + pad;
  return baseLayout(frame, [], [], blocks, 0, 0, null, {
    height,
    titleToNext,
    figureGapBefore: 0,
    figureGapAfter: 0,
    panelHeight: 0,
  });
}

export function captionExportHeight(layout: CaptionLayout, scale: number): number {
  return Math.ceil(layout.height * (CAPTION_EXPORT_SCALE / scale));
}

export function isCaptionExportTooTall(exportPixels: number): boolean {
  return exportPixels >= CAPTION_MAX_EXPORT_HEIGHT;
}
