# Daily Briefing design system

## Audience and product direction

The initial audience is India-based students, early-career professionals, and technology readers who want a reliable, concise view of the news before or during a busy day. Secondary audiences include founders, business readers, and general news readers. The interface should make source attribution and user control easy to scan, while keeping the reading experience calm and editorial.

The visual direction uses a warm paper canvas, evergreen as the trust and focus colour, and restrained saffron as a signal for highlights. The palette supports long reading sessions and an India-first product identity without relying on colour alone to communicate state.

## Colour tokens

| Token | Light theme | Purpose |
| --- | --- | --- |
| `--color-brand` | `#28543F` | Primary actions, selected category |
| `--color-brand-strong` | `#1E4332` | Brand mark, high-emphasis controls |
| `--color-brand-soft` | `#E7EFE8` | Selected topics and subtle brand surfaces |
| `--color-accent` | `#874B12` | Warm highlights and saved-story state |
| `--color-accent-soft` | `#F5EAD8` | Accent surface |
| `--color-canvas` | `#F5F6F2` | Main page background |
| `--color-surface` | `#FFFFFF` | Story cards and dialogs |
| `--color-text` | `#1E2D24` | Primary text |
| `--color-text-secondary` | `#4E5F54` | Supporting copy and controls |
| `--color-text-muted` | `#5F6D63` | Metadata and labels |
| `--color-border` | `#D9DFD8` | Borders and dividers |
| `--color-focus` | `#9A5A18` | Keyboard focus ring |
| `--color-success` | `#28613E` | Success feedback |
| `--color-warning` | `#805714` | Warning feedback |
| `--color-error` | `#963C37` | Error feedback |
| `--color-info` | `#245C86` | Informational feedback |

Dark mode follows the operating system preference and uses deep green-black surfaces with light text. It preserves the same evergreen and saffron roles.

## Typography

- Display and page titles: Georgia, with a fluid 36–48 px scale.
- Section titles: Georgia, 25–30 px.
- Story headlines: Manrope, 16–20 px, semibold.
- Body copy and controls: DM Sans, 14–15 px.
- Labels and metadata: DM Sans, generally 11–12 px.

The system font fallbacks keep text readable if remote font loading is unavailable. Body text uses a 1.55 line height; story summaries use 1.65.

## Layout and component tokens

- Spacing uses a 4 px base scale (`--space-1` through `--space-10`).
- Radii: 8 px small controls, 12 px cards, 16 px feature surfaces.
- Card elevation is subtle at rest and increases on hover.
- Main reading area is capped at 1180 px; the desktop sidebar is persistent.
- At 720 px and below, navigation moves to the bottom bar and followed topics become a horizontal, touch-scrollable filter row.
- At 380 px and below, the title and source metadata reduce spacing while retaining readable sizes.

## Interaction and accessibility

- Interactive controls target at least 44 px in height where practical.
- Topic filters expose `aria-pressed`; category filters expose tab state and support arrow, Home, and End keys.
- A skip link moves keyboard users to the briefing content.
- Focus rings are visible and use a contrastive saffron tone.
- Story count updates are announced politely without making the entire story list a live region.
- Dialog fields retain visible labels; form status and toast feedback use live status roles.
- Reduced-motion preferences turn off nonessential transitions and animation.
- Selection includes both a colour change and shape/weight cues.

