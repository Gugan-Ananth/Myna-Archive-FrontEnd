"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  buildCaptionLayout,
  captionFrame,
  storyBlocks,
  type CaptionLayout,
  type CaptionSourceSize,
  type MeasuredHeights,
} from "../lib/caption/measures";
import { CaptionMeasureSheet, CaptionPoster } from "../lib/caption/poster";
import { CAPTION_DESIGN_WIDTH, type CaptionSpec } from "../lib/caption/types";

function readHeights(node: HTMLDivElement | null): number[] {
  if (!node) return [];
  return Array.from(node.children).map((child) =>
    Math.ceil((child as HTMLElement).offsetHeight),
  );
}

function sameMeasured(a: MeasuredHeights | null, b: MeasuredHeights): boolean {
  if (!a) return false;
  if (a.title !== b.title || a.subtitle !== b.subtitle) return false;
  if (a.full.length !== b.full.length) return false;
  for (let index = 0; index < a.full.length; index += 1) {
    if (a.full[index] !== b.full[index]) return false;
  }
  if (a.narrow == null && b.narrow == null) return true;
  if (a.narrow == null || b.narrow == null) return false;
  if (a.narrow.length !== b.narrow.length) return false;
  for (let index = 0; index < a.narrow.length; index += 1) {
    if (a.narrow[index] !== b.narrow[index]) return false;
  }
  return true;
}

/**
 * Live poster at the 1080 design width.
 * `fit="container"` scales it to the parent. `fit="none"` leaves scaling to the caller.
 * Line heights are measured in a hidden column outside the CSS transform.
 */
export function CaptionPosterView({
  spec,
  story,
  figureUrl,
  sourceSize = null,
  showPlaceholder = false,
  fit = "container",
  onLayout,
}: {
  spec: CaptionSpec;
  story: string;
  figureUrl: string | null;
  sourceSize?: CaptionSourceSize;
  showPlaceholder?: boolean;
  fit?: "container" | "none";
  onLayout?: (layout: CaptionLayout) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const narrowRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;

  const [containerWidth, setContainerWidth] = useState(0);
  const [fontEpoch, setFontEpoch] = useState(0);
  const [measured, setMeasured] = useState<MeasuredHeights | null>(null);

  const frame = captionFrame(spec, 1, sourceSize);
  const blocks = storyBlocks(story);
  const layout = buildCaptionLayout({
    spec,
    story,
    source: sourceSize,
    scale: 1,
    measured,
  });

  useEffect(() => {
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) setFontEpoch((value) => value + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [spec.fontFamily]);

  useLayoutEffect(() => {
    if (fit !== "container") return;
    const node = frameRef.current;
    if (!node) return;
    const apply = () => setContainerWidth(node.clientWidth);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [fit]);

  useLayoutEffect(() => {
    if (blocks.length > 0 && !fullRef.current) return;
    if (frame.narrowWidth != null && blocks.length > 0 && !narrowRef.current) {
      return;
    }
    const next: MeasuredHeights = {
      full: readHeights(fullRef.current),
      narrow: frame.narrowWidth != null ? readHeights(narrowRef.current) : null,
      title: titleRef.current ? Math.ceil(titleRef.current.offsetHeight) : 0,
      subtitle: subtitleRef.current
        ? Math.ceil(subtitleRef.current.offsetHeight)
        : 0,
    };
    setMeasured((prev) => (sameMeasured(prev, next) ? prev : next));
  }, [
    story,
    spec.fontFamily,
    spec.typeSize,
    spec.padding,
    spec.bodyStyle,
    spec.bodyAlign,
    spec.title,
    spec.subtitle,
    spec.figurePlacement,
    spec.figureScale,
    frame.fullWidth,
    frame.narrowWidth,
    frame.bodySize,
    frame.titleSize,
    frame.blockGap,
    fontEpoch,
    blocks.length,
  ]);

  useEffect(() => {
    onLayoutRef.current?.(layout);
    // Notify when the sheet size changes. `layout` is a fresh object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- size fields are the signal
  }, [layout.width, layout.height, layout.rowHeight, layout.panelHeight]);

  const cssScale =
    fit === "none"
      ? 1
      : containerWidth > 0
        ? containerWidth / CAPTION_DESIGN_WIDTH
        : 1;
  const frameHeight = Math.max(1, Math.ceil(layout.height * cssScale));

  return (
    <div
      ref={frameRef}
      className="relative w-full overflow-hidden"
      style={
        fit === "none"
          ? { width: CAPTION_DESIGN_WIDTH, height: layout.height }
          : { height: frameHeight }
      }
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0"
        style={{ visibility: "hidden" }}
      >
        <CaptionMeasureSheet
          spec={spec}
          blocks={blocks}
          layout={layout}
          fullWidth={frame.fullWidth}
          narrowWidth={frame.narrowWidth}
          engine="css"
          titleRef={titleRef}
          subtitleRef={subtitleRef}
          fullRef={fullRef}
          narrowRef={narrowRef}
        />
      </div>
      <div
        style={{
          width: CAPTION_DESIGN_WIDTH,
          height: layout.height,
          transform: cssScale === 1 ? undefined : `scale(${cssScale})`,
          transformOrigin: "top left",
        }}
      >
        <CaptionPoster
          spec={spec}
          layout={layout}
          figureUrl={figureUrl}
          engine="css"
          showPlaceholder={showPlaceholder}
        />
      </div>
    </div>
  );
}
