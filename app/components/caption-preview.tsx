"use client";

import { useRef } from "react";
import type { CaptionLayout, CaptionSourceSize } from "../lib/caption/measures";
import type { CaptionSpec } from "../lib/caption/types";
import { CaptionPosterView } from "./caption-poster-view";

type CaptionPreviewProps = {
  imageUrl: string | null;
  story: string;
  spec: CaptionSpec;
  sourceSize?: CaptionSourceSize;
  onLayout?: (layout: CaptionLayout) => void;
};

/** Editor poster. The PNG is composed on save. */
export function CaptionPreview({
  imageUrl,
  story,
  spec,
  sourceSize = null,
  onLayout,
}: CaptionPreviewProps) {
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <CaptionPosterView
        spec={spec}
        story={story}
        figureUrl={imageUrl}
        sourceSize={sourceSize}
        showPlaceholder={!imageUrl && spec.figurePlacement !== "none"}
        fit="container"
        onLayout={(layout) => onLayoutRef.current?.(layout)}
      />
    </div>
  );
}
