# Caption poster plan

A bondage caption is a poster: one source photo and a story about that photo, set in type that stays at the size the user picked. The home grid shows a generated still. Opening the caption shows the same poster as HTML, so zoom stays sharp. Edit caption rebuilds the poster from the Caption Spec and the story.

The default options reproduce the “Classy Woman Captions” poster: a tall paper sheet, a large serif title, an optional second title line, a column of story lines, and a picture in the bottom-right corner. Every part of that poster is a choice. A different placement, padding, type size, face, alignment, or palette is another poster, drawn by the same renderer.

This replaces the current compositor. That compositor offers five templates, then locks the canvas near 1200×2400 and shrinks the story from 48px down to 16px until it fits. The preview guesses glyph widths, then Satori draws the real font, so the two layouts drift and text clips. Zooming the PNG only magnifies those small pixels. The new compositor keeps the choices and drops the shrink loop.

## What stays

From ADR 0004:

- Captions remain their own collection: `/create/caption`, rail section `/?view=captions`, `mediaType: "caption"`.
- The Caption Spec plus the story text are the source of truth. The PNG is a derived still.
- The original photo is stored on the spec (`sourcePublicId`, `sourceMediaUrl`), not as a second gallery asset.
- The home-grid cover is still one generated image. Captions keep their own Top 10 pool.
- The editor uses the site theme. The poster uses the stored palette (paper or ink), not the live theme.
- Save still runs through the server render route. The browser does not upload a hand-composited PNG as the only copy.

## Options

One renderer. The Caption Spec lists the choices, and the poster is whatever those choices compose. There is no second layout engine and no template that hardcodes its own boxes.

| Choice | Options | Default |
|---|---|---|
| Figure placement | Corner right, corner left, corner top-right, corner top-left, band top, band bottom, column left, column right, overlay, polaroid, none | Corner right |
| Figure scale | Small, medium, large | Medium |
| Padding | Tight, regular, wide | Regular |
| Title | Its own text. Empty omits the line | Empty |
| Second title line | Its own text. Empty omits the line | Empty |
| Title alignment | Left, center, right. Both title lines share it | Center |
| Body style | Prose, list | Prose |
| Body alignment | Left, center, right | Left |
| Type size | Small, regular, large. Title, second title line, and body stay in proportion | Regular |
| Face | Inter, Serif, Playfair, Georgia, Times New Roman, Arial, Courier New | Playfair |
| Palette | Paper, ink | Paper |

The story is the body. It is required, and it is stored on the Archive Item beside the spec, as it is today. The title and the second title line are optional fields on the spec. The first line of the story is never promoted into the title.

Figure scale applies to corner, band, and column placements. Overlay, polaroid, and none keep the stored scale and do not use it.

### How a placement composes

Design width stays 1080. Height follows the story at the chosen type size. The photo is `object-fit: cover` inside its rectangle.

| Placement | Sheet |
|---|---|
| Corner right, corner left | Title lines, then full-width body, then a bottom row: the remaining body in the open column and the figure in that bottom corner. A short story leaves the open column empty. |
| Corner top-right, corner top-left | Title lines, then a top row with the figure in that corner and the body beside it, then the rest of the body at full width. |
| Band top | Title lines, then the figure across the content width, then the body. |
| Band bottom | Title lines, then the body, then the figure across the content width. |
| Column left, column right | Title lines span the sheet. Under them, the figure is one full-height column and the body is the other. The sheet is at least as tall as the figure. |
| Overlay | The photo fills the sheet. Title lines and body sit in a panel along the bottom. The sheet is at least as tall as the source aspect. |
| Polaroid | A frame of the chosen padding, the photo inside it, then the title lines and the body underneath. |
| None | Title lines and body on the palette ground. No figure. |

A cutout or a text wrap around a silhouette is out of scope. Each placement above can be drawn the same way in CSS and in the PNG.

Corner copy wraps beside the figure. In the browser the figure is a float in that corner. Satori has no float, so the PNG measures lines and splits them explicitly. The preview and the PNG can differ by a line at that split. They share placement, padding, face, and type size. Clipped text is a failed render.

### Measures at 1×

The PNG is the same poster at 2× (2160px wide). Preview and the detail view scale the 1× layout to the viewport. Numbers below are 1× CSS pixels.

Padding and type size are steps. The renderer looks up the pixels. It does not search for a size that fits.

| Padding | Pixels, all sides | Title block to body | Gap beside a corner or column figure |
|---|---|---|---|
| Tight | 40 | 32 | 24 |
| Regular | 72 | 56 | 36 |
| Wide | 96 | 72 | 48 |

| Type size | Title and second title line | Title line height | Body | Body line height |
|---|---|---|---|---|
| Small | 48 | 1.08 | 22 | 1.55 |
| Regular | 72 | 1.08 | 30 | 1.55 |
| Large | 96 | 1.08 | 40 | 1.55 |

| Figure scale | Corner width | Corner max height | Band height | Column width |
|---|---|---|---|---|
| Small | 28% of the design width | 420 | 360 | 32% of the design width |
| Medium | 38% | 640 | 520 | 42% |
| Large | 50% | 860 | 720 | 50% |

The chosen type size stays put as the story grows. A 6,000-character story at the regular body size is roughly 5,000px tall at 1× and 10,000px tall at 2×. That is the expected poster. The first version does not paginate. If a render would exceed 16,000px at 2×, the editor refuses more text and asks for a shorter story. A later version can add a second page. The type size stays on the chosen step.

### Palettes

Paper matches the reference. Ink keeps the current dark sheet.

| | Paper | Ink |
|---|---|---|
| Ground | Vertical gradient, `#f6f0e6` at the top to `#e4c4ae` at the bottom | Flat `#121018` |
| Title, second title line, and body | `#3a2418` | `#f3eefc` |
| Overlay panel | `#f6f0e6` at 92% opacity | `#121018` at 82% opacity |
| Figure | The photo | The photo |

The ground is the palette. Outside the overlay placement, the photo does not sit behind the type.

### Type

The chosen face is used for the title, the second title line, and the body. The files already live in `app/lib/caption/fonts/`, and `captionSatoriFonts` already maps each menu name onto one of those files:

| Menu name | File |
|---|---|
| Inter | `inter-400.woff` (and `inter-700.woff` for bold) |
| Serif, Georgia | `source-serif-400.woff` |
| Playfair | `playfair-400.woff` |
| Times New Roman | `tinos-400.woff` |
| Arial | `arimo-400.woff` |
| Courier New | `cousine-400.woff` |

### Story text

- A blank line starts a new paragraph, with a gap of half a line.
- A single line break starts a new line in the same paragraph.
- Lines wrap inside the current column at the chosen size.
- List draws a disc before each non-empty line. Prose is flowing paragraphs.

## Where each surface gets its pixels

| Surface | What it shows |
|---|---|
| Create and edit | The HTML poster, live, as any option changes |
| Home grid | The 2× PNG, through the existing low-quality preview (`{uuid}-preview.webp`, or `/api/media/thumb` at 384px, quality 40) |
| Detail | The same HTML poster, fitted to the stage. Zoom scales that HTML. The figure’s photo uses the original file |
| Download and the stored gallery asset | The 2× PNG |

Detail no longer opens the PNG in the image zoom viewer. A bitmap caption cannot stay sharp past its pixel size, which is the zoom failure this plan exists to remove. The PNG remains the archive cover so the grid, sharing, and “one still per caption” stay intact.

The figure on the detail poster follows the image ladder already used for photos:

1. Paint the stored preview (or a small thumb) immediately.
2. Replace it with `sourceMediaUrl`, the original upload, as soon as that file has decoded.
3. Pinch and the zoom controls scale the whole poster, including that full-quality photo. Type is CSS, so it stays sharp at any scale.

The grid pin does not download the original. Pointer-down may prefetch `sourceMediaUrl` the same way a photo pin prefetches its original. A placement of `none` has no figure to upgrade.

## Caption Spec

Version 2. The story string stays on the Archive Item, next to the spec, as it does today.

```ts
type CaptionSpec = {
  version: 2;
  width: 1080; // design width, fixed
  palette: "paper" | "ink";
  fontFamily: CaptionFont; // the seven names already in the editor
  typeSize: "small" | "regular" | "large";
  padding: "tight" | "regular" | "wide";
  title: string;
  subtitle: string; // the second title line
  titleAlign: "left" | "center" | "right";
  bodyStyle: "prose" | "list";
  bodyAlign: "left" | "center" | "right";
  figurePlacement:
    | "corner-right"
    | "corner-left"
    | "corner-top-right"
    | "corner-top-left"
    | "band-top"
    | "band-bottom"
    | "column-left"
    | "column-right"
    | "overlay"
    | "polaroid"
    | "none";
  figureScale: "small" | "medium" | "large";
  sourcePublicId?: string;
  sourceMediaUrl?: string;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
};
```

`width` is the one canvas constant, so the 2× still is always 2160px wide. Height is a result of layout. Pixel sizes for padding, type, and the figure live in the measures tables, keyed by the named options.

Removed from the spec: `template`, `fontSize`, `padding` as a pixel count, `height`, `background`, `textColor`, `panelColor`. Placement, the named padding step, the named type size, and `palette` replace them. `fontFamily` stays.

`parseCaptionSpec` accepts a version 2 object. A version 1 object still opens in the editor:

| Old field | Poster |
|---|---|
| `template: "side-by-side"` | `figurePlacement: "column-left"` |
| `template: "image-top"` | `figurePlacement: "band-top"` |
| `template: "image-bottom"` | `figurePlacement: "band-bottom"` |
| `template: "text-overlay"` | `figurePlacement: "overlay"` |
| `template: "polaroid"` | `figurePlacement: "polaroid"` |
| `fontSize` 16–20 | `typeSize: "small"` |
| `fontSize` 21–32 | `typeSize: "regular"` |
| `fontSize` 33–48 | `typeSize: "large"` |
| `padding` 16–48 | `padding: "tight"` |
| `padding` 49–80 | `padding: "regular"` |
| `padding` 81–96 | `padding: "wide"` |
| `fontFamily` | The same face |
| Paper background | `palette: "paper"` |
| Any other background | `palette: "ink"` |
| Title, second title line | Empty |
| Body | `bodyStyle: "prose"`, `bodyAlign: "left"` |
| Figure scale | `medium` |
| Story | Unchanged |

Saving writes version 2 and replaces the PNG. Old PNGs stay on the grid until that save.

## One layout component

`CaptionPoster` is the only layout. Create, edit, detail, and the PNG renderer all use it. Props are the spec, the story, the figure image URL, and a scale.

The component reads `figurePlacement` and builds the regions in the placement table. An empty title omits that line. An empty second title line omits that line. `figurePlacement: "none"` omits the figure. The figure box uses `figureScale` for corner, band, and column.

Line breaking for the PNG uses the real font metrics (Satori’s own measurement, or `canvas.measureText` with the same font files). It does not use the glyph-width table in `geometry.ts`.

### PNG render

`generateCaptionImage` keeps its job: source image buffer, story, spec in; PNG buffer, width, and height out.

1. Parse the spec as version 2.
2. Prepare the figure with Sharp when the placement has a photo: rotate, cover-resize into the 2× figure box, PNG. Overlay uses the full sheet. Polaroid uses the frame inside the padding.
3. Render the poster with Satori at 2160px wide and a tall scratch height, using the chosen type size, padding, face, and placement, with every measure multiplied by 2.
4. Read the content height from the render, then render once more at that height (the current `refineCaptionHeight` idea, without a font-size search).
5. Rasterize with Sharp to a PNG.

The route stays `/api/caption/render`. Fonts stay on disk and in `outputFileTracingIncludes`.

## Editor

`/create/caption` and edit caption share one screen.

Fields:

- Source photo, required, except when figure placement is none. The same upload the create flow uses today.
- Title, optional, one field.
- Second title line, optional, one field, stored as `subtitle`.
- Story, required, the existing story field, up to 6,000 characters.
- Palette, face, type size, padding.
- Title alignment, body style, body alignment.
- Figure placement.
- Figure scale, shown for corner, band, and column placements.

The preview is `CaptionPoster` and updates as the user changes any field. The type-size control sets the step in the measures table. There is no fit loop.

Save is unchanged in shape: upload the source photo if it is new, send the story and the version 2 spec, replace the gallery still with the new PNG, store `sourcePublicId` on the spec.

## Detail

A caption item does not mount `ImageZoomViewer` on the PNG.

The stage is `CaptionPoster` fitted to the viewport (contain). Click, pinch, wheel, and the zoom buttons scale the poster from that fitted size, up to 5×, using the same control pattern as the photo viewer. Scaling is a CSS transform around the poster. Text and the figure stay sharp because the type is HTML and the figure swaps to the original photo.

The back button, details panel, edit link, and star button stay as they are. The details panel still shows the story text for reading and copying. The poster is the picture.

The home grid card is untouched: it already shows `thumbnailUrl` / the preview derivative.

## Code to replace

| Current | After |
|---|---|
| `app/lib/caption/geometry.ts` (`fitCaptionLayout`, glyph estimates, template boxes) | Delete. Measurement lives next to the poster renderer |
| `app/lib/caption/templates.tsx` (five templates, each with fixed boxes) | `CaptionPoster`, which branches on `figurePlacement` |
| `app/lib/caption/types.ts` | Version 2 spec and the option tables |
| `app/lib/caption/generate.ts` | Render the poster at 2× from the spec. Remove the shrink loop |
| `app/components/caption-preview.tsx` | Thin wrapper around `CaptionPoster` |
| `app/components/caption-editor.tsx` | The fields in the editor section |
| `app/components/item-detail.tsx` caption branch | HTML poster stage instead of `ImageGroupCarousel` on the still |

`CONTEXT.md` and ADR 0004 need a short update when this ships: the detail view shows the HTML poster, the grid shows the still, and the layout is the stored options.

## Build order

1. Version 2 spec, parser, option tables, and the v1 fallback table. No UI yet.
2. `CaptionPoster` in CSS, used by the create preview. Confirm each placement, and confirm a long story grows the sheet while the type stays on the chosen step.
3. Wire the editor fields: title, second title line, placement, scale, padding, type size, face, alignment, body style, palette.
4. Satori render at 2× from the same options. Compare a paper poster and an ink poster against the preview for two placements (a corner and a band).
5. Point the detail page at `CaptionPoster`, with the figure’s photo upgrading from preview to `sourceMediaUrl`, and with zoom scaling the HTML.
6. Re-save path: an old caption opens with the fallback mapping and writes a version 2 spec.

## Checks

- The default options show a paper sheet, Playfair at the regular step, regular padding, and the photo in the bottom-right corner.
- A short story (two lines) shows whatever title lines are filled in, the story, and the figure, without a large empty text panel.
- A long story (several thousand characters) keeps the chosen body size. The sheet gets taller. Nothing clips.
- Small, regular, and large type sizes match the measures table. Switching size does not trigger a shrink.
- Tight, regular, and wide padding match the measures table.
- Each figure placement composes as the placement table says. Small, medium, and large change the corner, band, and column boxes. Overlay, polaroid, and none ignore the scale.
- Paper and ink match the palette table.
- Each face in the menu renders with the file in the type table.
- List style adds a disc per non-empty line. Prose does not.
- An empty title hides the title line. An empty second title line hides that line. Filling either shows only that line.
- Title alignment and body alignment follow the spec.
- The grid pin loads the preview, not the 2× PNG and not the original photo.
- Opening the caption shows HTML text. Zooming in leaves the letters sharp. A placement that has a photo upgrades that photo to the original file.
- A version 1 spec opens in the editor through the fallback table and saves as version 2.
- Edit caption replaces the previous PNG.

## Out of scope

- Text wrap around a cutout or silhouette.
- A free pixel slider for type, padding, or figure size, and custom colors beyond paper and ink.
- A separate face for the title and the body.
- Multiple pages.
- Showing the PNG in the detail zoom viewer.
- Treating the caption as a photo or a story series.
