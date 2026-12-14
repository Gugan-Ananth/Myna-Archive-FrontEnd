import type { CSSProperties, ReactNode, Ref } from "react";
import {
  figureOnLeft,
  isTopCorner,
  type CaptionLayout,
  type StoryBlock,
} from "./measures";
import {
  CAPTION_PALETTES,
  CAPTION_SATORI_FONT,
  captionFontFamily,
  type CaptionSpec,
} from "./types";

export type PosterEngine = "css" | "satori";

type PosterProps = {
  spec: CaptionSpec;
  layout: CaptionLayout;
  figureUrl: string | null;
  engine: PosterEngine;
  /** Editor-only stand-in when the source photo is not chosen yet. */
  showPlaceholder?: boolean;
};

const PLACEHOLDER = { paper: "#e4cfc0", ink: "#2a2433" } as const;

function fontFamily(spec: CaptionSpec, engine: PosterEngine): string {
  return engine === "satori"
    ? CAPTION_SATORI_FONT
    : captionFontFamily(spec.fontFamily);
}

function groundStyle(spec: CaptionSpec): CSSProperties {
  const ground = CAPTION_PALETTES[spec.palette].ground;
  if (ground.startsWith("linear-gradient")) {
    return { backgroundColor: "#f6f0e6", backgroundImage: ground };
  }
  return { backgroundColor: ground };
}

function Spacer({ width, height }: { width: number; height: number }) {
  if (width <= 0 || height <= 0) return null;
  return <div style={{ width, height, flexShrink: 0 }} />;
}

function discWidthOf(bodySize: number): number {
  return Math.max(1, Math.round(bodySize * 0.9));
}

/**
 * Satori's line breaker ignores `word-break: break-word`. A zero-width space
 * in a token wider than the column lets the PNG wrap instead of clipping.
 * The live poster keeps native break-word, so the two may differ by a line.
 */
function softBreaks(text: string, width: number, fontSize: number): string {
  const chunk = Math.max(1, Math.floor(width / Math.max(1, fontSize)) - 1);
  return text.replace(/\S+/g, (token) => {
    if (token.length <= chunk) return token;
    let out = "";
    for (let index = 0; index < token.length; index += chunk) {
      if (index > 0) out += "\u200b";
      out += token.slice(index, index + chunk);
    }
    return out;
  });
}

export function TitleLine({
  text,
  width,
  spec,
  layout,
  engine,
  role,
  lineRef,
}: {
  text: string;
  width: number;
  spec: CaptionSpec;
  layout: Pick<CaptionLayout, "titleSize" | "titleLineHeight">;
  engine: PosterEngine;
  role: "title" | "subtitle";
  lineRef?: Ref<HTMLDivElement>;
}): ReactNode {
  if (!text) return null;
  return (
    <div
      ref={lineRef}
      {...(role === "title"
        ? { "data-caption-title": "1" }
        : { "data-caption-subtitle": "1" })}
      style={{
        width,
        flexShrink: 0,
        color: CAPTION_PALETTES[spec.palette].text,
        fontFamily: fontFamily(spec, engine),
        fontSize: layout.titleSize,
        lineHeight: layout.titleLineHeight,
        textAlign: spec.titleAlign,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
    >
      {engine === "satori" ? softBreaks(text, width, layout.titleSize) : text}
    </div>
  );
}

function TitleStack({
  spec,
  layout,
  engine,
}: {
  spec: CaptionSpec;
  layout: CaptionLayout;
  engine: PosterEngine;
}): ReactNode {
  if (!spec.title && !spec.subtitle) return null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: layout.contentWidth,
        flexShrink: 0,
      }}
    >
      <TitleLine
        text={spec.title}
        width={layout.contentWidth}
        spec={spec}
        layout={layout}
        engine={engine}
        role="title"
      />
      <TitleLine
        text={spec.subtitle}
        width={layout.contentWidth}
        spec={spec}
        layout={layout}
        engine={engine}
        role="subtitle"
      />
    </div>
  );
}

export function StoryColumn({
  blocks,
  width,
  spec,
  layout,
  engine,
  scope,
  startIndex = 0,
  columnRef,
}: {
  blocks: StoryBlock[];
  width: number;
  spec: CaptionSpec;
  layout: Pick<CaptionLayout, "bodySize" | "bodyLineHeight" | "blockGap">;
  engine: PosterEngine;
  scope?: "full" | "narrow";
  startIndex?: number;
  columnRef?: Ref<HTMLDivElement>;
}): ReactNode {
  if (blocks.length === 0 || width <= 0) return null;
  const list = spec.bodyStyle === "list";
  const disc = discWidthOf(layout.bodySize);
  const textWidth = list ? Math.max(1, width - disc) : width;
  const color = CAPTION_PALETTES[spec.palette].text;
  const lineText = (value: string) =>
    engine === "satori" ? softBreaks(value, textWidth, layout.bodySize) : value;
  const textStyle: CSSProperties = {
    width: textWidth,
    flexShrink: 0,
    color,
    fontFamily: fontFamily(spec, engine),
    fontSize: layout.bodySize,
    lineHeight: layout.bodyLineHeight,
    textAlign: spec.bodyAlign,
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  };

  return (
    <div
      ref={columnRef}
      data-caption-scope={scope}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        width,
        flexShrink: 0,
      }}
    >
      {blocks.map((block, index) => (
        <div
          key={`${scope ?? "sheet"}-${startIndex + index}`}
          data-caption-block={startIndex + index}
          data-caption-scope={scope}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            width,
            flexShrink: 0,
            height: block.kind === "gap" ? layout.blockGap : undefined,
          }}
        >
          {block.kind === "line" ? (
            list ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "flex-start",
                  width,
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: disc,
                    flexShrink: 0,
                    color,
                    fontFamily: fontFamily(spec, engine),
                    fontSize: layout.bodySize,
                    lineHeight: layout.bodyLineHeight,
                  }}
                >
                  •
                </div>
                <div style={textStyle}>{lineText(block.text)}</div>
              </div>
            ) : (
              <div style={textStyle}>{lineText(block.text)}</div>
            )
          ) : null}
        </div>
      ))}
    </div>
  );
}

function FigureBox({
  box,
  url,
  spec,
  showPlaceholder,
}: {
  box: { width: number; height: number };
  url: string | null;
  spec: CaptionSpec;
  showPlaceholder: boolean;
}): ReactNode {
  const style: CSSProperties = {
    display: "flex",
    width: box.width,
    height: box.height,
    overflow: "hidden",
    flexShrink: 0,
    backgroundColor:
      !url && showPlaceholder ? PLACEHOLDER[spec.palette] : undefined,
  };
  if (!url) return <div style={style} />;
  return (
    <div style={style}>
      {/* satori paints <img>; the live poster uses the same element. */}
      <img
        src={url}
        alt=""
        width={box.width}
        height={box.height}
        style={{
          width: box.width,
          height: box.height,
          objectFit: "cover",
        }}
      />
    </div>
  );
}

function PaddedColumn({
  layout,
  children,
}: {
  layout: CaptionLayout;
  children: ReactNode;
}): ReactNode {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        width: layout.width,
        flexShrink: 0,
      }}
    >
      <Spacer width={layout.width} height={layout.padding} />
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          width: layout.width,
          flexShrink: 0,
        }}
      >
        <Spacer width={layout.padding} height={1} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            width: layout.contentWidth,
            flexShrink: 0,
          }}
        >
          {children}
        </div>
        <Spacer width={layout.padding} height={1} />
      </div>
      <Spacer width={layout.width} height={layout.padding} />
    </div>
  );
}

function BesideRow({
  spec,
  layout,
  figureUrl,
  engine,
  showPlaceholder,
  align,
}: {
  spec: CaptionSpec;
  layout: CaptionLayout;
  figureUrl: string | null;
  engine: PosterEngine;
  showPlaceholder: boolean;
  align: "flex-start" | "flex-end";
}): ReactNode {
  if (!layout.figure) return null;
  const text = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: layout.besideWidth,
        flexShrink: 0,
        alignSelf: "flex-start",
      }}
    >
      <StoryColumn
        blocks={layout.beside}
        width={layout.besideWidth}
        spec={spec}
        layout={layout}
        engine={engine}
      />
    </div>
  );
  const figure = (
    <div style={{ display: "flex", alignSelf: align, flexShrink: 0 }}>
      <FigureBox
        box={layout.figure}
        url={figureUrl}
        spec={spec}
        showPlaceholder={showPlaceholder}
      />
    </div>
  );
  const gap = <Spacer width={layout.figureGap} height={1} />;
  const left = figureOnLeft(spec.figurePlacement);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: align,
        width: layout.contentWidth,
        height: layout.rowHeight,
        flexShrink: 0,
      }}
    >
      {left ? figure : text}
      {gap}
      {left ? text : figure}
    </div>
  );
}

/**
 * One poster for the editor, the detail view, and the PNG.
 * Callers pass a layout measured outside this tree.
 */
export function CaptionPoster({
  spec,
  layout,
  figureUrl,
  engine,
  showPlaceholder = false,
}: PosterProps): ReactNode {
  const placement = spec.figurePlacement;
  const titles = (
    <TitleStack spec={spec} layout={layout} engine={engine} />
  );
  const titleGap = <Spacer width={layout.contentWidth} height={layout.titleToNext} />;
  const story = (blocks: StoryBlock[], width: number) => (
    <StoryColumn
      blocks={blocks}
      width={width}
      spec={spec}
      layout={layout}
      engine={engine}
    />
  );

  if (placement === "overlay") {
    return (
      <div
        style={{
          position: "relative",
          width: layout.width,
          height: layout.height,
          overflow: "hidden",
          ...groundStyle(spec),
        }}
      >
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 0,
            left: 0,
            width: layout.width,
            height: layout.height,
          }}
        >
          {layout.figure ? (
            <FigureBox
              box={layout.figure}
              url={figureUrl}
              spec={spec}
              showPlaceholder={showPlaceholder}
            />
          ) : null}
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: Math.max(0, layout.height - layout.panelHeight),
            width: layout.width,
            height: layout.panelHeight,
            backgroundColor: CAPTION_PALETTES[spec.palette].panel,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <PaddedColumn layout={layout}>
            {titles}
            {titleGap}
            {story(layout.below, layout.contentWidth)}
          </PaddedColumn>
        </div>
      </div>
    );
  }

  let flow: ReactNode[];
  if (placement.startsWith("corner-") && isTopCorner(placement)) {
    flow = [
      titles,
      titleGap,
      <BesideRow
        key="beside"
        spec={spec}
        layout={layout}
        figureUrl={figureUrl}
        engine={engine}
        showPlaceholder={showPlaceholder}
        align="flex-start"
      />,
      story(layout.below, layout.contentWidth),
    ];
  } else if (placement.startsWith("corner-")) {
    flow = [
      titles,
      titleGap,
      story(layout.above, layout.contentWidth),
      <BesideRow
        key="beside"
        spec={spec}
        layout={layout}
        figureUrl={figureUrl}
        engine={engine}
        showPlaceholder={showPlaceholder}
        align="flex-end"
      />,
    ];
  } else if (placement === "band-top") {
    flow = [
      titles,
      titleGap,
      layout.figure ? (
        <FigureBox
          key="figure"
          box={layout.figure}
          url={figureUrl}
          spec={spec}
          showPlaceholder={showPlaceholder}
        />
      ) : null,
      <Spacer
        key="figure-gap"
        width={layout.contentWidth}
        height={layout.figureGapAfter}
      />,
      story(layout.below, layout.contentWidth),
    ];
  } else if (placement === "band-bottom") {
    flow = [
      titles,
      titleGap,
      story(layout.above, layout.contentWidth),
      <Spacer
        key="figure-gap"
        width={layout.contentWidth}
        height={layout.figureGapBefore}
      />,
      layout.figure ? (
        <FigureBox
          key="figure"
          box={layout.figure}
          url={figureUrl}
          spec={spec}
          showPlaceholder={showPlaceholder}
        />
      ) : null,
    ];
  } else if (placement.startsWith("column-")) {
    flow = [
      titles,
      titleGap,
      <BesideRow
        key="beside"
        spec={spec}
        layout={layout}
        figureUrl={figureUrl}
        engine={engine}
        showPlaceholder={showPlaceholder}
        align="flex-start"
      />,
    ];
  } else if (placement === "polaroid") {
    flow = [
      layout.figure ? (
        <FigureBox
          key="figure"
          box={layout.figure}
          url={figureUrl}
          spec={spec}
          showPlaceholder={showPlaceholder}
        />
      ) : null,
      <Spacer
        key="figure-gap"
        width={layout.contentWidth}
        height={layout.figureGapAfter}
      />,
      titles,
      titleGap,
      story(layout.below, layout.contentWidth),
    ];
  } else {
    flow = [titles, titleGap, story(layout.below, layout.contentWidth)];
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        width: layout.width,
        height: layout.height,
        overflow: "hidden",
        ...groundStyle(spec),
      }}
    >
      <PaddedColumn layout={layout}>{flow}</PaddedColumn>
    </div>
  );
}

/** Side-by-side columns so Satori and the hidden DOM measurer share wrap widths. */
export function CaptionMeasureSheet({
  spec,
  blocks,
  layout,
  fullWidth,
  narrowWidth,
  engine,
  titleRef,
  subtitleRef,
  fullRef,
  narrowRef,
}: {
  spec: CaptionSpec;
  blocks: StoryBlock[];
  layout: CaptionLayout;
  fullWidth: number;
  narrowWidth: number | null;
  engine: PosterEngine;
  titleRef?: Ref<HTMLDivElement>;
  subtitleRef?: Ref<HTMLDivElement>;
  fullRef?: Ref<HTMLDivElement>;
  narrowRef?: Ref<HTMLDivElement>;
}): ReactNode {
  const rowWidth = fullWidth + (narrowWidth ?? 0);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "flex-start",
        width: Math.max(1, rowWidth),
      }}
    >
      <TitleLine
        text={spec.title}
        width={fullWidth}
        spec={spec}
        layout={layout}
        engine={engine}
        role="title"
        lineRef={titleRef}
      />
      <TitleLine
        text={spec.subtitle}
        width={fullWidth}
        spec={spec}
        layout={layout}
        engine={engine}
        role="subtitle"
        lineRef={subtitleRef}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          width: Math.max(1, rowWidth),
          flexShrink: 0,
        }}
      >
        <StoryColumn
          blocks={blocks}
          width={fullWidth}
          spec={spec}
          layout={layout}
          engine={engine}
          scope="full"
          columnRef={fullRef}
        />
        {narrowWidth != null ? (
          <StoryColumn
            blocks={blocks}
            width={narrowWidth}
            spec={spec}
            layout={layout}
            engine={engine}
            scope="narrow"
            columnRef={narrowRef}
          />
        ) : null}
      </div>
    </div>
  );
}
