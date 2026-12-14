# Implement full-resolution caption rendering in Myna Archive Backend

Work in the NestJS backend only. Inspect the current branch, repository instructions, archive-item DTOs, caption parser, media service, storage cleanup and tests first. Use a branch that contains the existing version 2 caption implementation. Preserve unrelated local changes. Implement and test the following contract for the updated frontend on `bug_fixes_zoom`.

## Save contract

Extend the existing authenticated `POST /api/v1/archive-items` and `PATCH /api/v1/archive-items/:id` handlers with an optional boolean `renderCaption`. When true, render and persist the still as part of the same save. Return the normal hydrated ArchiveItem JSON using the existing success status. The frontend waits for the result. Do not return a job ID, image bytes or base64.

Example POST body

```json
{
  "mediaType": "caption",
  "renderCaption": true,
  "name": "Evening walk",
  "tags": ["travel"],
  "rating": 5,
  "secondaryRating": 0,
  "bodyHtml": "First paragraph.\n\nSecond paragraph.",
  "captionSpec": {
    "version": 2,
    "width": 1080,
    "palette": "ocean",
    "fontFamily": "Playfair",
    "typeSize": "regular",
    "padding": "regular",
    "title": "Evening walk",
    "subtitle": "",
    "titleAlign": "center",
    "bodyStyle": "prose",
    "bodyAlign": "left",
    "figurePlacement": "column-left",
    "figureScale": "medium",
    "sourcePublicId": "myna-archive/example.jpg",
    "sourceWidth": 3024,
    "sourceHeight": 4032
  }
}
```

- PATCH sends the same fields except mediaType. Load and authorize the existing item and verify it is a caption. Description is optional for both operations.
- The browser uses the existing upload signature endpoint and uploads the original file directly to Bunny. It never sends a generated asset, a source URL or binary data in the save request. Accept missing assets for this flow. Reject conflicting client-supplied covers or use on other media types. Preserve the existing behavior when the flag is absent, including legacy caption clients and metadata-only PATCH requests.
- Treat bodyHtml as plain caption text with paragraph breaks. Validate the v2 fields against the frontend types, including 6,000 story characters and 400 characters per title line. Keep existing rating and tag rules.
- Require sourcePublicId for photo placements. For placement "none", accept an empty ID and null dimensions, skip photo rendering and preserve a valid attached original for future edits. Source dimensions are nullable hints. Determine actual oriented dimensions from the original when present.

## Storage and quality

1. Resolve sourcePublicId only through trusted Bunny storage configuration. Verify ownership or an authorized upload for this account. Reject invalid paths, unrelated objects and arbitrary URLs. Keep the existing 50 MiB default source limit and enforce decoded image limits. Never alter the original.
2. Match the current sibling frontend files `app/lib/caption/types.ts`, `measures.ts` and `poster.tsx` for layout, palette values and legacy normalization. Copy the required fonts from `app/lib/caption/fonts/` into the backend build. The previous renderer and font loader are available as references via `git -C ../Myna-Archive-FrontEnd show b32efde:app/lib/caption/generate.ts` and the same command for `app/lib/caption/fonts.ts`. Port what is needed into the backend. Do not depend on the sibling checkout at runtime.
3. Render lossless PNG at 2160 px wide (1080 design width at 2×), with dynamic height strictly below 16,000 px. Preserve sharp text. Do not shrink the whole poster to meet a byte budget or re-encode the source as JPEG/WebP. Use the full original, apply EXIF orientation, fit it proportionally inside the figure rectangle and center it without cropping or stretching. Keep text clear of the photo. The "overlay" ID now means the full photo with a panel below it. Support all placements, scales, alignments, fonts and all six palettes (paper, ink, sage, rose, ocean, plum).
4. Prefer Satori for measuring and drawing the text and background, then composite the photo separately with Sharp at the measured figure coordinates. Avoid embedding large base64 photos in SVG, which can exceed the XML parser limit. Keep memory and concurrency bounded. Package fonts for production and verify the deployed build can load them.
5. Write the generated PNG directly to Bunny under a fresh key. Store exactly one generated cover in assets with image metadata, dimensions and BlurHash per existing conventions. Store the original reference on captionSpec and hydrate sourceMediaUrl and dimensions in the response and subsequent reads. Preserve the story and layout for editing. Never route PNG bytes through Next.js.
6. Finish rendering and storage before replacing a previous cover. On failure, preserve the existing item and clean up newly generated orphan covers. Keep the source usable for retries. After a successful commit, clean up replaced assets only when unreferenced. Handle concurrent edits and existing deletion rules. Keep remote I/O outside long database transactions.

## Errors and acceptance tests

Return standard Nest JSON errors with a useful message. For excessive height return HTTP 400 with `{"statusCode":400,"code":"caption-too-tall","message":"This story is too long for one poster."}`. Distinguish invalid input, missing or unauthorized sources, oversized originals and storage failures. Never silently reduce quality.

Test create, edit with unchanged source, replacement, text-only with and without a retained photo, legacy saves, metadata-only edits, failure cleanup and retry. Include a high-detail original larger than 4.5 MB, a PNG output larger than 4.5 MB, EXIF rotation, marked image corners across all placements, all palettes, long stories and invalid IDs. Assert the generated width, full photo visibility, one cover, hydrated response and no binary response. Run backend lint, build and tests. Report changed files, any deployment settings or migrations, and actual test results. Deploy the compatible backend before switching the frontend.
