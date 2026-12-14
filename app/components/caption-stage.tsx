"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useI18n } from "../lib/i18n";
import {
  buildCaptionLayout,
  type CaptionLayout,
} from "../lib/caption/measures";
import { nextOptimizerSrc, originalMediaUrl } from "../lib/media-display";
import {
  CAPTION_DESIGN_WIDTH,
  placementNeedsPhoto,
  type CaptionSpec,
} from "../lib/caption/types";
import { CaptionPosterView } from "./caption-poster-view";

const MIN_EXTRA = 1;
const MAX_EXTRA = 5;
const BUTTON_STEP = 0.4;
const WHEEL_INTENSITY = 0.0022;

type Mode = "contain" | "fill";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Detail-view poster. Zoom scales the HTML sheet.
 * The generated PNG stays on the grid.
 */
export function CaptionStage({
  spec,
  story,
  sourceUrl,
  sourceWidth,
  sourceHeight,
  className = "",
}: {
  spec: CaptionSpec;
  story: string;
  sourceUrl: string;
  sourceWidth: number | null;
  sourceHeight: number | null;
  className?: string;
}) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<Mode>("contain");
  const extraRef = useRef(MIN_EXTRA);
  const widthBoundRef = useRef(false);
  const [mode, setMode] = useState<Mode>("contain");
  const [extra, setExtra] = useState(MIN_EXTRA);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [poster, setPoster] = useState(() => {
    const guess = buildCaptionLayout({
      spec,
      story,
      source:
        sourceWidth && sourceHeight
          ? { width: sourceWidth, height: sourceHeight }
          : null,
      scale: 1,
    });
    return { w: guess.width, h: guess.height };
  });
  const [figureUrl, setFigureUrl] = useState("");

  modeRef.current = mode;
  extraRef.current = extra;

  const needsFigure = placementNeedsPhoto(spec.figurePlacement) && Boolean(sourceUrl);
  const original = needsFigure ? originalMediaUrl(sourceUrl) : "";
  const thumb = original ? nextOptimizerSrc(original, 480, 40) : "";

  useEffect(() => {
    if (!original) {
      setFigureUrl("");
      return;
    }
    setFigureUrl(thumb);
    const image = new Image();
    const target = original;
    image.onload = () => setFigureUrl(target);
    image.src = target;
    return () => {
      image.onload = null;
    };
  }, [original, thumb]);

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const apply = () =>
      setStageSize({ w: node.clientWidth, h: node.clientHeight });
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const posterW = poster.w || CAPTION_DESIGN_WIDTH;
  const posterH = Math.max(1, poster.h);
  const containScale =
    stageSize.w > 0 && stageSize.h > 0
      ? Math.min(stageSize.w / posterW, stageSize.h / posterH)
      : 1;
  const fillScale = stageSize.w > 0 ? stageSize.w / posterW : 1;
  const widthBound = Math.abs(containScale - fillScale) < 0.01;
  widthBoundRef.current = widthBound;
  const baseScale = mode === "contain" ? containScale : fillScale;
  const displayScale = baseScale * extra;
  const displayW = posterW * displayScale;
  const displayH = posterH * displayScale;
  const fittedW = posterW * containScale;
  const zoomPercent = fittedW > 0 ? Math.round((displayW / fittedW) * 100) : 100;
  const center =
    extra === MIN_EXTRA &&
    displayW <= stageSize.w + 0.5 &&
    displayH <= stageSize.h + 0.5;

  const onLayout = useCallback((layout: CaptionLayout) => {
    setPoster((prev) =>
      prev.w === layout.width && prev.h === layout.height
        ? prev
        : { w: layout.width, h: layout.height },
    );
  }, []);

  const resetView = useCallback(() => {
    setMode("contain");
    setExtra(MIN_EXTRA);
    const stage = stageRef.current;
    if (stage) {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
  }, []);

  const zoomByStep = useCallback((delta: number) => {
    const bound = widthBoundRef.current;
    const currentMode = modeRef.current;
    const currentExtra = extraRef.current;
    if (delta > 0) {
      if (bound || currentMode === "fill") {
        setMode("fill");
        setExtra(clamp(currentExtra + BUTTON_STEP, MIN_EXTRA, MAX_EXTRA));
        return;
      }
      setMode("fill");
      setExtra(MIN_EXTRA);
      return;
    }
    if (currentExtra > MIN_EXTRA) {
      setExtra(clamp(currentExtra - BUTTON_STEP, MIN_EXTRA, MAX_EXTRA));
      return;
    }
    if (currentMode === "fill" && !bound) {
      setMode("contain");
      setExtra(MIN_EXTRA);
    }
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      const delta =
        event.deltaMode === 1
          ? event.deltaY * 16
          : event.deltaMode === 2
            ? event.deltaY * 800
            : event.deltaY;
      const factor = Math.exp(-delta * WHEEL_INTENSITY * 1.35);
      const bound = widthBoundRef.current;
      const currentMode = modeRef.current;
      const current = currentMode === "contain" ? MIN_EXTRA : extraRef.current;
      const next = clamp(current * factor, MIN_EXTRA, MAX_EXTRA);
      if (currentMode === "contain" && !bound) {
        if (factor > 1) {
          setMode("fill");
          setExtra(clamp(factor, MIN_EXTRA, MAX_EXTRA));
        }
        return;
      }
      if (next <= MIN_EXTRA && factor < 1 && !bound) {
        setMode("contain");
        setExtra(MIN_EXTRA);
        return;
      }
      if (next > MIN_EXTRA) setMode("fill");
      setExtra(next);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  const plusDisabled = extra >= MAX_EXTRA && (widthBound || mode === "fill");
  const minusDisabled = extra <= MIN_EXTRA && (mode === "contain" || widthBound);
  const zoomedOut = mode === "contain" && extra === MIN_EXTRA;

  return (
    <div className={["relative h-full w-full min-h-0 bg-neutral-950", className].join(" ")}>
      <div
        ref={stageRef}
        className={[
          "absolute inset-0 select-none",
          center
            ? "flex items-center justify-center overflow-hidden"
            : "overflow-auto overscroll-contain",
          zoomedOut ? "cursor-zoom-in" : "cursor-zoom-out",
        ].join(" ")}
        onClick={(event) => {
          if ((event.target as HTMLElement | null)?.closest("[data-caption-controls]")) {
            return;
          }
          if (mode === "fill" || extra > MIN_EXTRA) resetView();
          else {
            setMode("fill");
            setExtra(MIN_EXTRA);
          }
        }}
      >
        <div
          style={{
            width: displayW,
            height: displayH,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: posterW,
              height: posterH,
              transform: `scale(${displayScale})`,
              transformOrigin: "top left",
            }}
          >
            <CaptionPosterView
              spec={spec}
              story={story}
              figureUrl={figureUrl || null}
              sourceSize={
                sourceWidth && sourceHeight
                  ? { width: sourceWidth, height: sourceHeight }
                  : null
              }
              fit="none"
              onLayout={onLayout}
            />
          </div>
        </div>
      </div>
      <div
        data-caption-controls
        className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-black/55 px-1 py-1 shadow-lg ring-1 ring-white/10 backdrop-blur-md"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            zoomByStep(-BUTTON_STEP);
          }}
          disabled={minusDisabled}
          aria-label={t("zoomOut")}
          className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 disabled:opacity-35"
        >
          <MinusIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            resetView();
          }}
          aria-label={t("resetZoom")}
          title={t("resetZoom")}
          className="pointer-events-auto min-w-[3.25rem] px-2 text-center text-xs font-medium tabular-nums text-white/85"
        >
          {zoomPercent}%
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            zoomByStep(BUTTON_STEP);
          }}
          disabled={plusDisabled}
          aria-label={t("zoomIn")}
          className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 disabled:opacity-35"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function MinusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M5 12h14" />
    </svg>
  );
}
