# Myna Archive (frontend)

Personal image archive — store, display, and search images you love. Companion API: **Myna-Archive-Backend**.

## Language

**Image preview**:
A stored WebP still under 1 MB (`thumbnailUrl`, `{uuid}-preview.webp`) used on grids. The original upload stays on `mediaUrl` for the detail view.
_Avoid_: treating Optimizer query-string thumbs as a separate file

**Archive Item**:
A single archived media entry (image, video, story, comic, or caption) with metadata.
_Avoid_: post, asset (unless talking about a binary file)

**Rating**:
A decimal score 0.0–10.0 on an Archive Item. Higher ranks first on the home grid.
_Avoid_: confusing with Secondary rating or a category star

**Secondary rating**:
An optional decimal score 0.0–10.0 on an Archive Item. Display-only; never used to sort or order. Missing values read as 0.
_Avoid_: using it as a sort key; confusing with Rating or a category star

**Bondage caption**:
An Archive Item that composites a source image with a written story. Poster options (figure placement, scale, padding, type size, alignment, palette, and the rest) live on the Caption Spec. The home grid shows the generated still. Opening the caption shows the same poster as HTML. The story and the original photo pointer live in the database so Edit can rebuild the poster and replace the still.
_Avoid_: meme, overlay (unless naming the overlay placement), treating the PNG as the only source of truth, storing the original photo as a second gallery asset

**Story series**:
A written story with one or more chapters. The series root (chapter 1) is the work shown on the Stories board. Later chapters hang off `seriesId`. A series has its own title (`seriesName`), cover (`seriesCover`), and description (`seriesDescription`) on the root — not the first chapter's copy. The board card uses that series cover (or the first chapter's cover, or the story cover template) and the mean of every chapter rating. The Stories board lists works by that mean, highest first. It names the series and chapter count; it does not list chapter titles. Opening a multi-chapter series lists the chapters before the reader. Dragging a chapter card changes its number; the others shift so numbers stay consecutive. Series identity stays on the series root even if that row is no longer chapter 1. Each chapter card and the chapter reader use that chapter's own cover, or the story cover template when the chapter has no image. Series details are edited on a dedicated series screen. Linking a new chapter to a standalone story (a chapter that is not yet a series) asks for series title, cover, and description.
_Avoid_: book, volume (unless naming a field); treating chapter 1 title/cover/summary as the series identity once a dedicated series title exists

**Story character**:
A named speaker in a written story chapter, with an optional portrait shown beside dialogue in the reader. Detected from `Name: "dialogue"` in the chapter body. Stored on the Archive Item, not as an Original Character.
_Avoid_: OC, cast, actor

**Dialogue**:
Quoted speech in a story chapter, rendered as a chat bubble. Consecutive lines from the same story character stay on the same side.
_Avoid_: quote (the stored markup), message (unless describing the chat layout)

**Story sound**:
A marked span of story text that plays a catalog clip (rope, chain, gag, …) when the reader clicks it. The words stay in place; a light highlight marks that it is playable.
_Avoid_: interaction, cue, hotspot, sound effect (unless talking about the clip file)

**Original Character**:
A standalone OC sheet in the OC collection — not a story character.
_Avoid_: using OC for speakers inside a story
