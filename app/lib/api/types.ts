import type {
  ArchiveItem,
  MediaAsset,
  ArchiveSection,
  CaptionSpec,
  MediaType,
  OriginalCharacter,
  StoryCharacter,
  StoryCharacterInput,
  TagSummary,
  TaxonomyCategoryDto,
  TaxonomyTagDto,
} from "../types";

export type {
  ArchiveItem,
  MediaAsset,
  ArchiveSection,
  CaptionSpec,
  MediaType,
  OriginalCharacter,
  StoryCharacter,
  StoryCharacterInput,
  TagSummary,
  TaxonomyCategoryDto,
  TaxonomyTagDto,
};

export type PaginatedArchiveItems = {
  data: ArchiveItem[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type TagsListResponse = {
  data: TagSummary[];
};

export type TaxonomyListResponse = {
  data: TaxonomyCategoryDto[];
};

export type TaxonomyCategoryResponse = {
  data: TaxonomyCategoryDto;
};

export type TaxonomyTagResponse = {
  data: {
    categorySlug: string;
    tag: TaxonomyTagDto;
  };
};

export type ReorderTaxonomyInput = {
  categorySlugs?: string[];
  tags?: Array<{ categorySlug: string; tagSlugs: string[] }>;
};

export type ReorderStoryChaptersInput = {
  chapterIds: string[];
};

export type ListArchiveItemsParams = {
  q?: string;
  tag?: string[];
  mediaType?: MediaType;
  section?: ArchiveSection;
  starred?: boolean;
  /** true = image groups; false = single images. Omit for all of `mediaType`. */
  imageGroup?: boolean;
  /** When true with mediaType=story, only series roots (not later chapters). */
  storyRoot?: boolean;
  page?: number;
  pageSize?: number;
};

export type ListTagSummariesParams = {
  mediaType?: MediaType;
  section?: ArchiveSection;
  imageGroup?: boolean;
};

export type PaginatedOriginalCharacters = {
  data: OriginalCharacter[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type ListOriginalCharactersParams = {
  q?: string;
  starred?: boolean;
  page?: number;
  pageSize?: number;
};

export type CreateOriginalCharacterInput = {
  name: string;
  age?: string;
  likes?: string;
  dislikes?: string;
  background?: string;
  additionalInfo?: string;
  publicId: string;
  resourceType: "image";
  width?: number;
  height?: number;
  blurHash?: string;
};

export type UpdateOriginalCharacterInput = {
  starred?: boolean;
  name?: string;
  age?: string;
  likes?: string;
  dislikes?: string;
  background?: string;
  additionalInfo?: string;
  publicId?: string;
  resourceType?: "image";
  width?: number;
  height?: number;
  blurHash?: string;
};

/** One asset on create finalize (URLs derived by Nest). */
export type CreateMediaAssetInput = {
  publicId: string;
  resourceType: "image" | "video";
  width?: number;
  height?: number;
  blurHash?: string;
};

export type CreateArchiveItemInput = {
  mediaType: MediaType;
  section?: ArchiveSection;
  name: string;
  tags: string[];
  rating: number;
  /** Optional display-only score. Defaults to 0. Not used for sort order. */
  secondaryRating?: number;
  description?: string;
  /** Written story HTML. Inline images bind to `assets` in document order. */
  bodyHtml?: string;
  /** Optional author name for written stories. */
  author?: string;
  /** Optional short story blurb for homepage cards. */
  summary?: string;
  /** Layout options. Required when `mediaType` is `caption`. */
  captionSpec?: CaptionSpec;
  /** Generate the sole cover from bodyHtml and captionSpec on the server. */
  renderCaption?: true;
  seriesId?: string;
  chapterNumber?: number;
  /**
   * Series title stored on the parent when this chapter converts a
   * standalone story into a series. Ignored when the parent already has one.
   */
  seriesName?: string;
  /** Series synopsis applied to the parent on first conversion. */
  seriesDescription?: string;
  /** Series cover applied to the parent on first conversion. */
  seriesCover?: CreateMediaAssetInput;
  /** Named speakers for this chapter. Portraits are not mixed into `assets`. */
  characters?: StoryCharacterInput[];
  /**
   * Preferred: ordered assets (image 1–10, comic 1–80, video exactly 1).
   * When set, top-level publicId/resourceType/dims are not required.
   */
  assets?: CreateMediaAssetInput[];
  /** Legacy single-asset finalize (when `assets` omitted). */
  publicId?: string;
  resourceType?: "image" | "video";
  width?: number;
  height?: number;
  blurHash?: string;
};

export type UpdateArchiveItemInput = {
  starred?: boolean;
  name?: string;
  description?: string;
  bodyHtml?: string;
  author?: string;
  summary?: string;
  captionSpec?: CaptionSpec;
  /** Replace the generated cover only after rendering succeeds. */
  renderCaption?: true;
  /** Series title. Only accepted on the series root. */
  seriesName?: string;
  /** Series synopsis. Only accepted on the series root. */
  seriesDescription?: string;
  /**
   * Replace the dedicated series cover. `null` clears it (the first
   * chapter cover is then used on the board). Omit to leave as-is.
   */
  seriesCover?: CreateMediaAssetInput | null;
  /** Replace story cover + body images (cover is the extra leading asset). */
  assets?: CreateMediaAssetInput[];
  /** Replace this chapter's named speakers. Omit to leave unchanged. */
  characters?: StoryCharacterInput[];
  tags?: string[];
  rating?: number;
  /** Optional display-only score. Not used for sort order. */
  secondaryRating?: number;
};

export type UploadSignatureInput = {
  mediaType: "image" | "video";
  mimeType: string;
  byteSize: number;
  fileName?: string;
};

/**
 * Credentials for direct browser → Bunny upload (Nest `/media/upload-signature`).
 *
 * - **image**: Edge Storage PUT (`uploadMethod: "PUT"`)
 * - **video**: Stream TUS resumable upload (`uploadMethod: "TUS"`)
 */
export type UploadSignature = {
  provider: "bunny";
  mediaType: "image" | "video";
  resourceType: "image" | "video";
  /** Storage path (image) or Stream video GUID (video). Use as create `publicId`. */
  publicId: string;
  uploadMethod: "PUT" | "TUS";
  chunkSize: number;
  maxBytes: number;

  // --- Image (Edge Storage) ---
  /** Full PUT URL including zone + path. */
  uploadUrl?: string;
  /** Storage zone AccessKey for the AccessKey header (single-user v1). */
  accessKey?: string;
  headers?: Record<string, string>;

  // --- Video (Stream TUS) ---
  tusEndpoint?: string;
  libraryId?: string;
  videoId?: string;
  /** UNIX seconds when the TUS signature expires. */
  expirationTime?: number;
  /** SHA256(libraryId + apiKey + expirationTime + videoId). */
  signature?: string;
};

/** Result of a successful direct Bunny upload (publicId comes from the signature). */
export type BunnyUploadResult = {
  publicId: string;
  resourceType: "image" | "video";
  bytes: number;
};
