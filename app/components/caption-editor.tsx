"use client";

import { useRouter } from "next/navigation";
import {
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ApiError,
  createArchiveItem,
  createUploadSignature,
  deleteArchiveItem,
  updateArchiveItem,
  type CreateMediaAssetInput,
} from "../lib/api";
import { captionSourceFromItem } from "../lib/caption/assets";
import {
  buildCaptionLayout,
  captionExportHeight,
  isCaptionExportTooTall,
  type CaptionLayout,
} from "../lib/caption/measures";
import {
  CAPTION_ALIGNS,
  CAPTION_BODY_STYLES,
  CAPTION_DESIGN_WIDTH,
  CAPTION_FIGURE_PLACEMENTS,
  CAPTION_FIGURE_SCALES,
  CAPTION_FONTS,
  CAPTION_PADDINGS,
  CAPTION_TITLE_MAX,
  CAPTION_TYPE_SIZES,
  MAX_CAPTION_STORY_CHARS,
  captionFontFamily,
  figureScaleApplies,
  parseCaptionSpec,
  captionPaletteId,
  placementNeedsPhoto,
  specWithPalette,
  type CaptionAlign,
  type CaptionBodyStyle,
  type CaptionFigurePlacement,
  type CaptionFigureScale,
  type CaptionFont,
  type CaptionPadding,
  type CaptionPaletteId,
  type CaptionSpec,
  type CaptionTypeSize,
} from "../lib/caption/types";
import {
  batchUploadPercent,
  isUploadAborted,
  uploadToBunny,
} from "../lib/bunny-upload";
import { suppressGlobalLoading } from "../lib/loading-events";
import { clearCreateFiles } from "../lib/pending-create-files";
import {
  captureImageDisplayMetadata,
  type DisplayMetadata,
} from "../lib/display-metadata";
import { useI18n, type MessageKey } from "../lib/i18n";
import {
  detectMediaType,
  filesFromClipboard,
  formatBytes,
  IMAGE_ACCEPT,
  maxBytesFor,
  normalizeMime,
} from "../lib/media-constraints";
import { originalMediaUrl } from "../lib/media-display";
import { CHOOSER_SCENE } from "../lib/stickers";
import type { ArchiveItem } from "../lib/types";
import { BackButton } from "./back-button";
import { CaptionPreview } from "./caption-preview";
import { CategoryTagPicker } from "./category-tag-picker";
import { ConfirmDialog } from "./confirm-dialog";
import { MediaLinkInput } from "./media-link-input";
import { RatingFields } from "./rating-input";
import { secondaryRatingOf } from "./rating-badge";
import { SceneFigure } from "./scene-figure";
import { StatusCallout } from "./status-callout";
import { UploadProgressOverlay } from "./upload-progress";
import { useStashedCreateFiles } from "./use-stashed-create-files";

type SubmitPhase =
  | "idle"
  | "composing"
  | "signing"
  | "uploading"
  | "saving"
  | "done"
  | "error";

type CaptionEditorProps = {
  item?: ArchiveItem;
};

const PLACEMENT_LABEL: Record<CaptionFigurePlacement, MessageKey> = {
  "corner-right": "captionPlaceCornerRight",
  "corner-left": "captionPlaceCornerLeft",
  "corner-top-right": "captionPlaceCornerTopRight",
  "corner-top-left": "captionPlaceCornerTopLeft",
  "band-top": "captionPlaceBandTop",
  "band-bottom": "captionPlaceBandBottom",
  "column-left": "captionPlaceColumnLeft",
  "column-right": "captionPlaceColumnRight",
  overlay: "captionPlaceOverlay",
  polaroid: "captionPlacePolaroid",
  none: "captionPlaceNone",
};

const ALIGN_LABEL: Record<CaptionAlign, MessageKey> = {
  left: "captionAlignLeft",
  center: "captionAlignCenter",
  right: "captionAlignRight",
};

const CHIP_ACTIVE =
  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors bg-primary text-primary-foreground shadow-sm";
const CHIP_IDLE =
  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors border border-border bg-surface text-foreground hover:bg-accent-soft hover:text-primary";

function OptionChips<T extends string>({
  legend,
  value,
  options,
  label,
  disabled,
  onPick,
}: {
  legend: string;
  value: T;
  options: readonly T[];
  label: (option: T) => string;
  disabled: boolean;
  onPick: (option: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = value === option;
          return (
            <button
              key={option}
              type="button"
              disabled={disabled}
              onClick={() => onPick(option)}
              className={active ? CHIP_ACTIVE : CHIP_IDLE}
            >
              {label(option)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const DROP_ZONE_CLASS = [
  "app-card app-card-interactive flex w-full max-w-xl flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-8 text-center shadow-sm transition-all sm:px-5 sm:py-10",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
].join(" ");

function sourceFromItem(item?: ArchiveItem): {
  publicId: string;
  previewUrl: string;
  width: number;
  height: number;
} {
  if (!item) return { publicId: "", previewUrl: "", width: 0, height: 0 };
  const source = captionSourceFromItem(item);
  return {
    publicId: source?.publicId ?? "",
    previewUrl: source?.mediaUrl ?? "",
    width: source?.width ?? 0,
    height: source?.height ?? 0,
  };
}

export function CaptionEditor({ item }: CaptionEditorProps) {
  const { t } = useI18n();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stashedFiles = useStashedCreateFiles("captions");
  const stashAppliedRef = useRef(false);
  const existing = sourceFromItem(item);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourcePreview, setSourcePreview] = useState(existing.previewUrl);
  const [sourcePublicId, setSourcePublicId] = useState(existing.publicId);
  const [sourceMeta, setSourceMeta] = useState<DisplayMetadata | null>(
    existing.publicId
      ? {
          width: existing.width,
          height: existing.height,
          blurHash: "",
        }
      : null,
  );
  const [story, setStory] = useState(item?.bodyHtml ?? "");
  const [spec, setSpec] = useState<CaptionSpec>(() =>
    parseCaptionSpec(item?.captionSpec ?? null),
  );
  const [composerOpen, setComposerOpen] = useState(() => Boolean(item));
  const [exportHeight, setExportHeight] = useState<number | null>(null);
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [rating, setRating] = useState(item?.rating ?? 5);
  const [ratingValid, setRatingValid] = useState(true);
  const [secondaryRating, setSecondaryRating] = useState(
    secondaryRatingOf(item?.secondaryRating),
  );
  const [secondaryRatingValid, setSecondaryRatingValid] = useState(true);
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [phase, setPhase] = useState<SubmitPhase>("idle");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadLabel, setUploadLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const savingBusy =
    phase === "composing" ||
    phase === "signing" ||
    phase === "uploading" ||
    phase === "saving";
  const busy = savingBusy || deleting;
  const hasSource = Boolean(sourceFile || sourcePublicId);
  const palette = captionPaletteId(spec);

  useEffect(() => {
    return () => {
      if (sourcePreview.startsWith("blob:")) URL.revokeObjectURL(sourcePreview);
    };
  }, [sourcePreview]);

  useEffect(() => {
    if (!savingBusy) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = t("leaveWhileUploading");
      return t("leaveWhileUploading");
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [savingBusy, t]);

  function setSourceFromFile(file: File) {
    if (sourcePreview.startsWith("blob:")) URL.revokeObjectURL(sourcePreview);
    const previewUrl = URL.createObjectURL(file);
    setSourceFile(file);
    setSourcePreview(previewUrl);
    setSourcePublicId("");
    setComposerOpen(true);
    void captureImageDisplayMetadata(file).then((meta) => {
      setSourceMeta(meta);
    });
  }

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const image = files.find((file) => detectMediaType(file) === "image");
    if (!image) {
      setError(t("cannotAddVideoHere"));
      return;
    }
    const mime = normalizeMime(image.type, image.name);
    if (image.size > maxBytesFor("image")) {
      setError(
        t("fileTooLarge", {
          size: formatBytes(image.size),
          type: t("image").toLowerCase(),
          limit: formatBytes(maxBytesFor("image")),
        }),
      );
      return;
    }
    if (!mime.startsWith("image/")) {
      setError(t("unsupportedFileType"));
      return;
    }
    setError(null);
    setSourceFromFile(image);
  }

  useLayoutEffect(() => {
    if (stashedFiles.length === 0) return;
    if (!stashAppliedRef.current) {
      stashAppliedRef.current = true;
      addFiles(stashedFiles);
    }
    const timer = window.setTimeout(() => clearCreateFiles("captions"), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stash hand-off
  }, [stashedFiles]);

  async function composePng(signal: AbortSignal): Promise<File> {
    const form = new FormData();
    form.set("story", story.trim());
    form.set("spec", JSON.stringify(spec));
    if (spec.figurePlacement !== "none") {
      if (sourceFile) {
        form.set("image", sourceFile);
      } else if (sourcePreview) {
        form.set("imageUrl", originalMediaUrl(sourcePreview));
      } else {
        throw new Error(t("captionNeedImage"));
      }
    }
    const response = await fetch("/api/caption/render", {
      method: "POST",
      body: form,
      signal,
    });
    if (!response.ok) {
      let message = t("captionComposeFailed");
      try {
        const body = (await response.json()) as {
          message?: string;
          code?: string;
        };
        if (body.code === "caption-too-tall") message = t("captionStoryTooTall");
        else if (body.message) message = body.message;
      } catch {
        /* keep fallback */
      }
      throw new Error(message);
    }
    const blob = await response.blob();
    return new File([blob], "caption.png", { type: "image/png" });
  }

  async function uploadImage(
    file: File,
    signal: AbortSignal,
    onProgress: (percent: number) => void,
  ): Promise<CreateMediaAssetInput> {
    const signature = await createUploadSignature({
      mediaType: "image",
      mimeType: file.type || "image/png",
      byteSize: file.size,
      fileName: file.name,
    });
    const uploaded = await uploadToBunny(file, signature, {
      signal,
      onProgress: (progress) => onProgress(progress.percent),
    });
    const meta = await captureImageDisplayMetadata(file);
    return {
      publicId: uploaded.publicId,
      resourceType: "image",
      width: meta?.width,
      height: meta?.height,
      blurHash: meta?.blurHash || undefined,
    };
  }

  const sourceSize =
    sourceMeta && sourceMeta.width > 0 && sourceMeta.height > 0
      ? { width: sourceMeta.width, height: sourceMeta.height }
      : null;
  const estimateHeight = captionExportHeight(
    buildCaptionLayout({
      spec,
      story,
      source: sourceSize,
      scale: 1,
    }),
    1,
  );
  const tooTall = isCaptionExportTooTall(exportHeight ?? estimateHeight);
  const needsPhoto = placementNeedsPhoto(spec.figurePlacement);
  const showComposer = composerOpen || hasSource;
  const showFigureScale = figureScaleApplies(spec.figurePlacement);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (placementNeedsPhoto(spec.figurePlacement) && !hasSource) {
      setError(t("captionNeedImage"));
      return;
    }
    if (tooTall) {
      setError(t("captionStoryTooTall"));
      return;
    }
    if (!story.trim()) {
      setError(t("captionNeedStory"));
      return;
    }
    if (story.trim().length > MAX_CAPTION_STORY_CHARS) {
      setError(
        t("captionStoryTooLong", {
          count: story.trim().length,
          max: MAX_CAPTION_STORY_CHARS,
        }),
      );
      return;
    }
    if (!name.trim()) {
      setError(t("nameRequired"));
      return;
    }
    if (tags.length === 0) {
      setError(t("addAtLeastOneTag"));
      return;
    }
    if (!ratingValid || !secondaryRatingValid) return;

    const controller = new AbortController();
    abortRef.current = controller;
    const releaseLoading = suppressGlobalLoading();
    setError(null);

    try {
      setPhase("composing");
      setUploadLabel(t("captionComposing"));
      setUploadPercent(8);
      const generated = await composePng(controller.signal);

      setPhase("signing");
      setUploadLabel(t("preparingUpload"));
      setUploadPercent(18);

      setPhase("uploading");
      let nextSourcePublicId = sourcePublicId;
      let nextSourceWidth = sourceMeta?.width || null;
      let nextSourceHeight = sourceMeta?.height || null;
      let composed: CreateMediaAssetInput;
      if (sourceFile) {
        setUploadLabel(t("uploadingMedia"));
        const source = await uploadImage(
          sourceFile,
          controller.signal,
          (percent) => {
            setUploadPercent(batchUploadPercent(0, 2, percent));
          },
        );
        nextSourcePublicId = source.publicId;
        nextSourceWidth = source.width ?? nextSourceWidth;
        nextSourceHeight = source.height ?? nextSourceHeight;
        composed = await uploadImage(
          generated,
          controller.signal,
          (percent) => {
            setUploadPercent(batchUploadPercent(1, 2, percent));
          },
        );
      } else {
        composed = await uploadImage(
          generated,
          controller.signal,
          (percent) => {
            setUploadPercent(percent);
          },
        );
      }

      if (placementNeedsPhoto(spec.figurePlacement) && !nextSourcePublicId) {
        throw new Error(t("captionNeedImage"));
      }

      setPhase("saving");
      setUploadLabel(t("savingToArchive"));
      setUploadPercent(100);
      const keepSourceUrl =
        !sourceFile &&
        nextSourcePublicId === existing.publicId &&
        Boolean(sourcePreview);
      const payload = {
        name: name.trim(),
        tags,
        rating,
        secondaryRating: secondaryRatingOf(secondaryRating),
        description: description.trim() || undefined,
        bodyHtml: story.trim(),
        captionSpec: {
          version: 2,
          width: CAPTION_DESIGN_WIDTH,
          palette: spec.palette,
          fontFamily: spec.fontFamily,
          typeSize: spec.typeSize,
          padding: spec.padding,
          title: spec.title,
          subtitle: spec.subtitle,
          titleAlign: spec.titleAlign,
          bodyStyle: spec.bodyStyle,
          bodyAlign: spec.bodyAlign,
          figurePlacement: spec.figurePlacement,
          figureScale: spec.figureScale,
          sourcePublicId: nextSourcePublicId,
          sourceMediaUrl: keepSourceUrl ? sourcePreview : "",
          sourceWidth: nextSourceWidth,
          sourceHeight: nextSourceHeight,
        } satisfies CaptionSpec,
        assets: [composed],
      };

      if (item) {
        await updateArchiveItem(item.id, payload);
        abortRef.current = null;
        router.push(`/item/${item.id}`);
        router.refresh();
        return;
      }

      await createArchiveItem(
        { mediaType: "caption", ...payload },
        { signal: controller.signal },
      );
      setPhase("done");
      abortRef.current = null;
      router.push("/?view=captions&created=1");
    } catch (err) {
      if (isUploadAborted(err) || controller.signal.aborted) {
        setPhase("idle");
        setUploadPercent(0);
        setUploadLabel("");
        setError(t("uploadCancelled"));
        abortRef.current = null;
        return;
      }
      setPhase("error");
      if (err instanceof ApiError) {
        setError(
          err.details.length > 1 ? err.details.join(" · ") : err.message,
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(t("somethingWentWrong"));
      }
      abortRef.current = null;
    } finally {
      releaseLoading();
    }
  }

  const canSubmit =
    Boolean(
      (!needsPhoto || hasSource) &&
        story.trim() &&
        name.trim() &&
        tags.length > 0 &&
        ratingValid &&
        secondaryRatingValid &&
        !tooTall,
    ) && !busy;

  function reportLayout(layout: CaptionLayout) {
    const next = captionExportHeight(layout, 1);
    setExportHeight((prev) => (prev === next ? prev : next));
  }

  async function confirmDelete() {
    if (!item || deleting || savingBusy) return;
    setDeleteOpen(false);
    setDeleting(true);
    setError(null);
    try {
      await deleteArchiveItem(item.id);
      router.push("/?view=captions");
      router.refresh();
    } catch (err) {
      setDeleting(false);
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : t("couldNotDelete"),
      );
    }
  }

  function onDropFile(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    if (busy) return;
    if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files);
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    if (busy) return;
    const files = filesFromClipboard(event.clipboardData);
    if (files.length === 0) return;
    event.preventDefault();
    addFiles(files);
  }

  const progressTitle =
    phase === "saving"
      ? t("savingToArchive")
      : phase === "composing"
        ? t("captionComposing")
        : uploadLabel ||
          (phase === "signing" ? t("preparingUpload") : t("uploadingMedia"));

  return (
    <div
      className="relative flex min-h-full flex-1 flex-col"
      onPaste={onPaste}
    >
      <div className="absolute left-3 top-3 z-20 sm:left-4 sm:top-4">
        <BackButton
          href={item ? `/item/${item.id}` : "/?view=captions"}
          className="shrink-0"
        />
      </div>
      <header className="mx-auto flex w-full max-w-7xl shrink-0 flex-col px-3 pt-14 pb-2 sm:px-4">
        <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          {t("navCaptions")}
        </h1>
        {showComposer ? (
          <p className="mt-0.5 text-sm text-foreground-muted">
            {item ? t("editCaption") : t("addACaption")}
          </p>
        ) : null}
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="sr-only"
        onChange={(event) => {
          if (event.target.files?.length) addFiles(event.target.files);
          event.target.value = "";
        }}
      />

      {!showComposer ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-3 pt-4 pb-16 sm:px-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              const next = event.relatedTarget as Node | null;
              if (!next || !event.currentTarget.contains(next)) {
                setDragOver(false);
              }
            }}
            onDrop={onDropFile}
            className={[
              DROP_ZONE_CLASS,
              dragOver
                ? "is-active scale-[1.01] border-primary shadow-md"
                : "border-border-strong hover:border-primary",
            ].join(" ")}
          >
            <SceneFigure sticker={CHOOSER_SCENE.caption} size="chooser" float />
            <span className="text-base font-medium text-foreground">
              {dragOver ? t("dropToUpload") : t("clickOrDragCaption")}
            </span>
            <span className="text-sm text-foreground-subtle">
              {t("acceptedImageFormats")}
            </span>
            <span className="text-xs text-foreground-subtle">
              {t("captionUploadHint")}
            </span>
          </button>
          <MediaLinkInput
            mediaType="image"
            label={`${t("uploadFromLink")} · ${t("image")}`}
            onFile={(file) => addFiles([file])}
            disabled={busy}
            className="mt-3 max-w-xl"
          />
          <button
            type="button"
            onClick={() => {
              setSpec((current) => ({ ...current, figurePlacement: "none" }));
              setComposerOpen(true);
            }}
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            {t("captionWithoutPhoto")}
          </button>
          {error ? (
            <div className="mt-4 max-w-xl">
              <StatusCallout title={error} compact />
            </div>
          ) : null}
          {item ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={busy}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-full border border-border px-6 text-sm font-medium text-foreground-muted transition-colors hover:border-danger/40 hover:bg-danger/5 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? t("deleting") : t("delete")}
            </button>
          ) : null}
        </div>
      ) : (
        <form
          onSubmit={(event) => void onSubmit(event)}
          className="mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col gap-3 px-3 pb-16 pt-1 sm:px-4"
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)] lg:gap-x-14 lg:gap-y-8">
            <div className="flex min-w-0 flex-col gap-2">
              <CaptionPreview
                imageUrl={sourcePreview || null}
                story={story}
                spec={spec}
                sourceSize={sourceSize}
                onLayout={reportLayout}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                  className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-accent-soft hover:text-primary disabled:opacity-50"
                >
                  {t("captionChangeSource")}
                </button>
              </div>
              {needsPhoto && !hasSource ? (
                <p className="text-sm text-danger">{t("captionNeedImage")}</p>
              ) : null}
            </div>

            <div className="flex min-w-0 flex-col gap-6">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
                  {t("captionTitle")}
                </span>
                <input
                  value={spec.title}
                  disabled={busy}
                  maxLength={CAPTION_TITLE_MAX}
                  onChange={(event) =>
                    setSpec((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder={t("captionTitlePlaceholder")}
                  className="h-10 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
                  {t("captionSubtitle")}
                </span>
                <input
                  value={spec.subtitle}
                  disabled={busy}
                  maxLength={CAPTION_TITLE_MAX}
                  onChange={(event) =>
                    setSpec((current) => ({
                      ...current,
                      subtitle: event.target.value,
                    }))
                  }
                  placeholder={t("captionSubtitlePlaceholder")}
                  className="h-10 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
                  {t("captionStory")}
                </span>
                <textarea
                  value={story}
                  disabled={busy}
                  onChange={(event) => setStory(event.target.value)}
                  rows={6}
                  maxLength={MAX_CAPTION_STORY_CHARS}
                  placeholder={t("captionStoryPlaceholder")}
                  className="min-h-[8rem] w-full min-w-0 resize-y rounded-2xl border border-border bg-background px-3 py-2 text-sm leading-relaxed wrap-anywhere text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                  style={{ fontFamily: captionFontFamily(spec.fontFamily) }}
                />
                <span className="text-xs text-foreground-subtle">
                  {t("storyBodyCharCount", {
                    count: story.trim().length,
                    max: MAX_CAPTION_STORY_CHARS,
                  })}
                </span>
                {tooTall ? (
                  <span className="text-sm text-danger">{t("captionStoryTooTall")}</span>
                ) : null}
              </label>

              <OptionChips
                legend={t("captionFigure")}
                value={spec.figurePlacement}
                options={CAPTION_FIGURE_PLACEMENTS}
                disabled={busy}
                label={(placement) => t(PLACEMENT_LABEL[placement])}
                onPick={(figurePlacement) =>
                  setSpec((current) => ({ ...current, figurePlacement }))
                }
              />
              {showFigureScale ? (
                <OptionChips
                  legend={t("captionFigureScale")}
                  value={spec.figureScale}
                  options={CAPTION_FIGURE_SCALES}
                  disabled={busy}
                  label={(scale) =>
                    t(
                      scale === "small"
                        ? "captionSizeSmall"
                        : scale === "large"
                          ? "captionSizeLarge"
                          : "captionSizeRegular",
                    )
                  }
                  onPick={(figureScale: CaptionFigureScale) =>
                    setSpec((current) => ({ ...current, figureScale }))
                  }
                />
              ) : null}
              <OptionChips
                legend={t("captionPadding")}
                value={spec.padding}
                options={CAPTION_PADDINGS}
                disabled={busy}
                label={(padding) =>
                  t(
                    padding === "tight"
                      ? "captionPaddingTight"
                      : padding === "wide"
                        ? "captionPaddingWide"
                        : "captionPaddingRegular",
                  )
                }
                onPick={(padding: CaptionPadding) =>
                  setSpec((current) => ({ ...current, padding }))
                }
              />
              <OptionChips
                legend={t("captionTypeSize")}
                value={spec.typeSize}
                options={CAPTION_TYPE_SIZES}
                disabled={busy}
                label={(size) =>
                  t(
                    size === "small"
                      ? "captionSizeSmall"
                      : size === "large"
                        ? "captionSizeLarge"
                        : "captionSizeRegular",
                  )
                }
                onPick={(typeSize: CaptionTypeSize) =>
                  setSpec((current) => ({ ...current, typeSize }))
                }
              />
              <OptionChips
                legend={t("captionTitleAlign")}
                value={spec.titleAlign}
                options={CAPTION_ALIGNS}
                disabled={busy}
                label={(align) => t(ALIGN_LABEL[align])}
                onPick={(titleAlign: CaptionAlign) =>
                  setSpec((current) => ({ ...current, titleAlign }))
                }
              />
              <OptionChips
                legend={t("captionBodyStyle")}
                value={spec.bodyStyle}
                options={CAPTION_BODY_STYLES}
                disabled={busy}
                label={(style) =>
                  t(style === "list" ? "captionBodyList" : "captionBodyProse")
                }
                onPick={(bodyStyle: CaptionBodyStyle) =>
                  setSpec((current) => ({ ...current, bodyStyle }))
                }
              />
              <OptionChips
                legend={t("captionBodyAlign")}
                value={spec.bodyAlign}
                options={CAPTION_ALIGNS}
                disabled={busy}
                label={(align) => t(ALIGN_LABEL[align])}
                onPick={(bodyAlign: CaptionAlign) =>
                  setSpec((current) => ({ ...current, bodyAlign }))
                }
              />

              <fieldset className="min-w-0">
                <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
                  {t("captionPalette")}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(["paper", "ink"] as CaptionPaletteId[]).map((id) => {
                    const active = palette === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setSpec((current) => specWithPalette(current, id))
                        }
                        className={[
                          "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "border border-border bg-surface text-foreground hover:bg-accent-soft hover:text-primary",
                        ].join(" ")}
                      >
                        {id === "paper"
                          ? t("captionPalettePaper")
                          : t("captionPaletteInk")}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-muted">
                  {t("captionFont")}
                </span>
                <div className="relative">
                  <select
                    value={spec.fontFamily}
                    disabled={busy}
                    onChange={(event) =>
                      setSpec((current) => ({
                        ...current,
                        fontFamily: event.target.value as CaptionFont,
                      }))
                    }
                    className="h-10 w-full appearance-none rounded-xl border border-border bg-background pl-3 pr-10 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                  >
                    {CAPTION_FONTS.map((font) => (
                      <option key={font} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
                  <svg
                    viewBox="0 0 24 24"
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </div>
              </label>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium uppercase tracking-wide text-foreground-muted">
                  {t("name")}
                </span>
                <input
                  value={name}
                  disabled={busy}
                  onChange={(event) => setName(event.target.value)}
                  className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-lg font-medium outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                  placeholder={t("nameThis", { media: t("navCaptions").toLowerCase() })}
                />
              </label>

              <div>
                <p className="mb-1 text-sm font-medium uppercase tracking-wide text-foreground-muted">
                  {t("tags")}{" "}
                  <span className="normal-case text-foreground-subtle">
                    {t("required")}
                  </span>
                </p>
                <CategoryTagPicker
                  value={tags}
                  onChange={setTags}
                  disabled={busy}
                />
              </div>

              <RatingFields
                rating={rating}
                onRatingChange={setRating}
                onRatingValidityChange={setRatingValid}
                secondaryRating={secondaryRating}
                onSecondaryRatingChange={setSecondaryRating}
                onSecondaryValidityChange={setSecondaryRatingValid}
                readOnly={busy}
              />

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium uppercase tracking-wide text-foreground-muted">
                  {t("description")}
                </span>
                <textarea
                  value={description}
                  disabled={busy}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                  placeholder={t("optionalNotes", {
                    media: t("navCaptions").toLowerCase(),
                  })}
                />
              </label>

              {error ? <StatusCallout title={error} compact /> : null}

              <div className="flex flex-col gap-2 pb-4">
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingBusy ? t("saving") : t("saveToArchive")}
                </button>
                {item ? (
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    disabled={busy}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground-muted transition-colors hover:border-danger/40 hover:bg-danger/5 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting ? t("deleting") : t("delete")}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </form>
      )}

      <UploadProgressOverlay
        open={savingBusy}
        title={progressTitle}
        percent={uploadPercent}
        onCancel={() => abortRef.current?.abort()}
      />
      {item ? (
        <ConfirmDialog
          open={deleteOpen}
          message={t("deleteConfirm", { name: name.trim() || item.name })}
          confirmLabel={t("delete")}
          busy={deleting}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  );
}
