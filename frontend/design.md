# Eclipse Chat: Design System

**Status:** Source of truth for all Eclipse Chat interface work.
**Scope of this document:** visual and interaction design only. It defines what the product should look and behave like. It does not change application code. Any existing CSS or components that disagree with this document (for example, earlier teal-based tokens or the Inter typeface) are out of date and should be brought in line with it.

---

## 1. Product identity and design philosophy

Eclipse Chat is a **privacy product first and a messaging application second.**

> Eclipse Chat is a highly privacy-oriented messaging platform built for modern communication. It focuses on end-to-end encryption, ephemeral messages, and zero-tracking policies, giving you complete control over your conversations.

The interface should feel like a quiet private room. Conversations belong to the people in them, and nothing else in the product competes for attention.

### Core ideas

| Idea | What it means in the interface |
|---|---|
| **Privacy is the foundation, not the headline** | Encryption and expiry are visible, factual and always reachable, but they are never decorated, animated or repeated. |
| **Conversations first** | Message content is the highest-contrast, most spacious thing on screen. Chrome recedes. |
| **Control belongs to the user** | Every privacy setting is explained in plain language and takes effect the way its label says. |
| **Calm over engagement** | No streaks, no online status, no attention-seeking badges, no social features. |
| **Precision** | Consistent spacing, alignment and type. Hierarchy comes from surface steps, size and weight rather than borders, shadows and color. |
| **Honest signals** | The UI never shows a protection that is not actually active. |

### Design references

Signal (functional privacy, restraint), Linear (precision, spacing, hierarchy), Arc (a distinct identity in small details), Apple (typographic consistency, polish). These are influences on attitude only. Do not copy their layouts, components or colors.

### What Eclipse Chat must not become

A colorful social messenger, a Signal or WhatsApp lookalike with a new palette, a generic SaaS dashboard, or a themed "space" interface.

---

## 2. Brand personality and visual direction

**Personality:** premium, minimal, modern, sophisticated, private, calm, slightly futuristic.

**Voice in one line:** a well-made object in a dark room, lit by a single warm source.

### The celestial idea: occlusion

The celestial identity comes from one idea, **occlusion**: one disc passing in front of another, leaving a thin edge of warm light. It is used sparingly, and always with a function:

| Where | Use of the occlusion idea |
|---|---|
| Brand mark | A copper disc partly covered by a second disc, leaving a crescent |
| Disappearing-message indicator | The same disc, progressively covered as time runs out |
| App loading | The covering disc slides across once per cycle |
| Empty states | The mark alone, at low opacity |

Everything else in the interface is plain. The rest of the celestial feeling comes from the palette (warm near-black, moonlit paper, copper), generous empty space and slow, quiet motion.

### Visual rules

- Dark theme is the primary expression of the brand. Light theme is the same brand in daylight.
- Depth comes from small steps between surface colors, not from shadows, glows or gradients.
- One accent color (Eclipse Copper) used with restraint. If more than about 5% of a screen is copper, something is wrong.
- Corners are softly rounded and consistent. Nothing is pill-shaped except switches and avatars.
- No decorative illustrations, stars, galaxies, orbit rings, particle effects or background imagery.

---

## 3. Color system

### 3.1 Principles

1. Neutrals are **warm**. There are no blue, teal, cyan, green, purple or violet undertones anywhere in the surfaces, text or brand colors.
2. Dark mode is not pure black. Surfaces step up in small increments to show depth.
3. Light mode is not pure white. It is warm moonlit paper.
4. Copper is the only brand color. Semantic colors (danger, warning, success) are quiet, appear only when they carry meaning, and never become part of the brand.
5. Primary buttons use copper. There are no blue, green or red primary buttons and no gradients.

### 3.2 Dark theme: Deep Space

| Name | Hex | Role |
|---|---|---|
| Cosmic Void | `#100F0F` | App background, conversation thread |
| Nebula Surface | `#1B1A19` | Sidebar, panels, settings groups |
| Elevated Surface | `#262324` | Menus, dialogs, incoming bubbles, row hover |
| Deep Graphite | `#302B2B` | Selected rows, secondary buttons, menu hover, switch track |
| Starlight | `#F2EEE9` | Primary text |
| Moon Dust | `#B9B0A8` | Secondary text |
| Eclipse Copper | `#C98268` | Brand accent, primary buttons |
| Solar Sand | `#D9A58B` | Highlights, focus ring, accent text, button hover |

### 3.3 Light theme: Lunar Dust

| Name | Hex | Role |
|---|---|---|
| Background | `#F5F1EC` | App background, conversation thread |
| Surface | `#FFFCF8` | Sidebar, panels, composer field, incoming bubbles |
| Secondary | `#EAE3DC` | Selected rows, secondary buttons, menu hover |
| Border | `#DDD3CA` | Dividers |
| Text | `#292321` | Primary text |
| Muted Text | `#62574F` | Secondary text |
| Accent | `#A96E5C` | Icons, indicators, large accent elements |
| Highlight | `#D9A58B` | Decorative highlight (never text) |

### 3.4 Adjustments made to the supplied palettes

The palettes are kept. These small changes were made for accessibility and brand consistency.

| Change | Reason |
|---|---|
| Dark neutrals `#100F12`, `#1B1A1D`, `#262327` changed to `#100F0F`, `#1B1A19`, `#262324` | The originals have a slightly higher blue channel, which reads as a faint violet cast. The new values change at most 3 units per channel and are strictly warm-neutral. Deep Graphite `#302B2B` is unchanged. |
| Light muted text `#82766F` changed to `#62574F` | The original is about 3.9:1 on `#F5F1EC`, below the 4.5:1 AA minimum for body text. |
| Light accent split into three roles | `#A96E5C` is about 3.7:1 on the background and about 4.1:1 against light text, so it is not enough for text or filled buttons. It stays as the icon and indicator color. Text uses `#8F5646`. Button fills use `#9A5E4C`. |
| Added borders for dark mode, plus a stronger control border in both modes | Form fields need a 3:1 boundary. Dividers can stay faint. |
| Dark text on copper buttons | White on `#C98268` is about 3:1. Near-black `#1A0E09` on copper is about 6.2:1. |

### 3.5 Semantic tokens

Components use these names and never raw hex values.

**Surfaces and lines**

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#100F0F` | `#F5F1EC` | App and thread background |
| `--surface` | `#1B1A19` | `#FFFCF8` | Sidebar, panels, grouped settings |
| `--elevated` | `#262324` | `#FFFDFA` | Menus, dialogs, popovers |
| `--hover` | `#262324` | `#EFE9E2` | Row hover on `--surface` |
| `--selected` | `#302B2B` | `#EAE3DC` | Selected row, menu-item hover, secondary buttons |
| `--line` | `#3A3534` | `#DDD3CA` | Dividers, panel edges |
| `--border-control` | `#716862` | `#958880` | Inputs, switches, checkboxes (3:1 or better) |
| `--scrim` | `rgb(0 0 0 / 0.6)` | `rgb(41 35 33 / 0.4)` | Behind dialogs and sheets |

**Text**

| Token | Dark | Light | Use |
|---|---|---|---|
| `--text` | `#F2EEE9` | `#292321` | Primary text, message content |
| `--text-muted` | `#B9B0A8` | `#62574F` | Secondary text, previews |
| `--text-subtle` | `#978E87` | `#776B64` | Timestamps, placeholders. Not on `--selected` surfaces. |
| `--text-inverse` | `#100F0F` | `#F2EEE9` | Text on inverted toasts |

**Brand**

| Token | Dark | Light | Use |
|---|---|---|---|
| `--accent` | `#C98268` | `#A96E5C` | Icons, indicators, unread markers, expiry glyph |
| `--accent-text` | `#D9A58B` | `#8F5646` | Links and accent-colored text |
| `--accent-solid` | `#C98268` | `#9A5E4C` | Primary button fill, switch on-state |
| `--accent-solid-hover` | `#D9A58B` | `#864F3F` | Primary button hover |
| `--on-accent` | `#1A0E09` | `#FFFCF8` | Text and icons on `--accent-solid` |
| `--accent-soft` | `#33261F` | `#F1E2D9` | Subtle accent backgrounds, search-match highlight |
| `--highlight` | `#D9A58B` | `#D9A58B` | Decorative only |
| `--focus-ring` | `#D9A58B` | `#8F5646` | Keyboard focus |

**Messages**

| Token | Dark | Light |
|---|---|---|
| `--bubble-out` | `#3A2B25` | `#E9CFC2` |
| `--bubble-out-text` | `#F2EEE9` | `#292321` |
| `--bubble-in` | `#262324` | `#FFFCF8` with 1px `--line` |
| `--bubble-in-text` | `#F2EEE9` | `#292321` |

**Status (restrained, functional only)**

| Token | Dark | Light | Use |
|---|---|---|---|
| `--danger` / `--danger-soft` | `#E0786C` / `#3A1F1C` | `#B1362B` / `#F3DCD6` | Failed send, destructive confirmation, errors |
| `--warning` / `--warning-soft` | `#D9A441` / `#33291A` | `#8A5F0F` / `#F0E2C3` | Safety number changed, unverified |
| `--success` / `--success-soft` | `#8FB08D` / `#1F2A20` | `#46704B` / `#E1EBDF` | Rare: confirmation toasts only |

### 3.6 Using copper intentionally

Copper appears in exactly these places:

- Primary button fill (one per view).
- Brand mark and the expiry glyph.
- Unread count numerals and the unread marker.
- Switch on-state and active tab underline.
- Links and key text actions (using `--accent-text`).
- Outgoing bubbles, as a low-saturation tint, never the full accent.

Copper is **not** used for: backgrounds of large areas, borders around panels, decorative gradients, hover glows, icons in every row, or status that already has another cue.

### 3.7 Rules for status color

- Danger, warning and success never replace the primary button color.
- Destructive confirmation buttons are outlined (danger text and danger border on a transparent fill), not solid red.
- Status always pairs with an icon and text. Color is never the only cue.
- Success is optional. Most confirmations use a neutral toast.
- No blue "info" color exists. Informational notices use `--text-muted` on `--surface`.

### 3.8 Contrast reference (WCAG 2.x, calculated)

Re-verify whenever a token changes.

| Pair | Ratio | Passes |
|---|---|---|
| Starlight on Void / Surface / Elevated / Graphite | 16.5 / 15.0 / 13.5 / 12.1 | AAA |
| Moon Dust on Void / Surface / Elevated / Graphite | 8.9 / 8.1 / 7.3 / 6.5 | AAA |
| `--text-subtle` dark on Void / Surface / Elevated | 5.3 / 5.0 / 4.8 | AA |
| Copper `#C98268` as text on Void / Surface / Elevated | 6.2 / 5.7 / 5.1 | AA |
| `--on-accent` `#1A0E09` on Copper | 6.2 | AA |
| Starlight on `--bubble-out` dark | 11.7 | AAA |
| Text `#292321` on Background / Surface | 13.8 / 15.1 | AAA |
| Muted `#62574F` on Background / Surface / Secondary | 6.2 / 6.9 / 5.5 | AA |
| `--text-subtle` light on Background / Surface | 4.6 / 5.1 | AA |
| `--accent-text` `#8F5646` on Background / Surface | 5.2 / 5.7 | AA |
| `--on-accent` `#FFFCF8` on `#9A5E4C` | 5.0 | AA |
| `--border-control` on its surface | 3.2 (dark) / 3.4 (light) | 3:1 UI minimum |
| `--accent` `#A96E5C` on Background (icons only) | 3.7 | 3:1 UI minimum |

`--text-subtle` in light mode falls to about 4.1:1 on `--selected`. Never place it on selected rows or secondary surfaces.

### 3.9 Token reference (CSS variables)

For implementers. Tailwind v4 utilities map to these through `@theme inline`.

```css
:root, [data-theme="light"] {
  --bg: #F5F1EC;  --surface: #FFFCF8;  --elevated: #FFFDFA;
  --hover: #EFE9E2;  --selected: #EAE3DC;
  --line: #DDD3CA;  --border-control: #958880;  --scrim: rgb(41 35 33 / 0.4);
  --text: #292321;  --text-muted: #62574F;  --text-subtle: #776B64;  --text-inverse: #F2EEE9;
  --accent: #A96E5C;  --accent-text: #8F5646;
  --accent-solid: #9A5E4C;  --accent-solid-hover: #864F3F;  --on-accent: #FFFCF8;
  --accent-soft: #F1E2D9;  --highlight: #D9A58B;  --focus-ring: #8F5646;
  --bubble-out: #E9CFC2;  --bubble-out-text: #292321;
  --bubble-in: #FFFCF8;  --bubble-in-text: #292321;
  --danger: #B1362B;  --danger-soft: #F3DCD6;
  --warning: #8A5F0F;  --warning-soft: #F0E2C3;
  --success: #46704B;  --success-soft: #E1EBDF;
}

[data-theme="dark"] {
  --bg: #100F0F;  --surface: #1B1A19;  --elevated: #262324;
  --hover: #262324;  --selected: #302B2B;
  --line: #3A3534;  --border-control: #716862;  --scrim: rgb(0 0 0 / 0.6);
  --text: #F2EEE9;  --text-muted: #B9B0A8;  --text-subtle: #978E87;  --text-inverse: #100F0F;
  --accent: #C98268;  --accent-text: #D9A58B;
  --accent-solid: #C98268;  --accent-solid-hover: #D9A58B;  --on-accent: #1A0E09;
  --accent-soft: #33261F;  --highlight: #D9A58B;  --focus-ring: #D9A58B;
  --bubble-out: #3A2B25;  --bubble-out-text: #F2EEE9;
  --bubble-in: #262324;  --bubble-in-text: #F2EEE9;
  --danger: #E0786C;  --danger-soft: #3A1F1C;
  --warning: #D9A441;  --warning-soft: #33291A;
  --success: #8FB08D;  --success-soft: #1F2A20;
}
```

With no `data-theme` attribute, the app follows `prefers-color-scheme`. Both dark definitions must be kept identical.

---

## 4. Typography

### 4.1 Typefaces

| Role | Font | Weights | Use |
|---|---|---|---|
| Primary | **DM Sans** (variable, optical size axis) | 400, 500, 600 | Everything: navigation, headings, lists, messages, buttons, forms, settings |
| Technical | **IBM Plex Mono** | 400, 500 | Encryption fingerprints, technical identifiers, message expiry metadata, device identifiers, precise timestamps |

```
https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..600&family=IBM+Plex+Mono:wght@400;500&display=swap
```

Fallback stacks:

- Sans: `"DM Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- Mono: `"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace`

Preload the primary font and use `font-display: swap`. Enable `font-optical-sizing: auto`.

### 4.2 Scale

| Token | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 32 / 40 | 600 | -0.02em | Onboarding and welcome screens only |
| `title-1` | 24 / 32 | 600 | -0.015em | Screen titles (Settings, Profile) |
| `title-2` | 20 / 28 | 600 | -0.01em | Dialog titles, panel titles |
| `title-3` | 16 / 24 | 600 | -0.005em | Section headings, chat name in header |
| `message` | 15 / 22 (16 / 24 on mobile) | 400 | 0 | Message content, composer text |
| `body` | 14 / 20 | 400 | 0 | General interface text, descriptions |
| `label` | 14 / 20 | 500 | 0 | Buttons, list titles, form labels, menu items |
| `caption` | 13 / 18 | 400 | 0 | Conversation previews, helper text, system messages |
| `micro` | 12 / 16 | 400 or 500 | 0 | Timestamps, counts, small metadata |
| `mono` | 12 / 16 | 400 | 0 | Expiry labels, timestamps with seconds |
| `mono-block` | 13 / 20 | 400 | 0.02em | Safety numbers, key fingerprints |

### 4.3 Rules

- Three weights only: 400 for reading, 500 for interface labels, 600 for headings. No bold above 600.
- Sentence case everywhere. No uppercase labels, no letter-spaced eyebrow text.
- Message text uses `--text`. Never set message content in muted color.
- Keep paragraph width at 36rem or less in settings and onboarding. Message bubbles cap at about 68 characters per line through their max width.
- Unread conversations use weight 600 on the name. Read conversations use 500.
- IBM Plex Mono is only for technical data. Do not use it for general labels, buttons or decoration.
- Use tabular figures where the font provides them. Where column alignment matters (expiry, fingerprints), use IBM Plex Mono.
- Minimum text size is 12px. Text that a person must read to act is 13px or larger.
- Respect user text-size settings. Layouts must not break at 200% zoom.

---

## 5. Spacing, layout and shape

### 5.1 Spacing

4px base unit. Allowed values: 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.

| Context | Value |
|---|---|
| Between consecutive messages from the same sender | 2px |
| Between message groups (sender change or time gap) | 12px |
| Conversation row height | 64px |
| Chat header height | 56px (plus safe-area top on mobile) |
| Composer minimum height | 64px including padding |
| Screen padding | 16px mobile, 24px tablet and desktop |
| Settings section gap | 32px |
| Dialog padding | 24px |
| Icon-to-label gap | 8px |

### 5.2 Layout

- Layouts align to a 4px grid. Text baselines in neighboring rows align.
- The message column is centered with a maximum width of 760px on large screens, so lines stay readable. The thread background spans the full width.
- Settings content is capped at 640px.
- Left-align text. Center only system messages, empty states and dialogs' icon-free titles on mobile sheets.

### 5.3 Shape

| Element | Radius |
|---|---|
| Chips, keyboard hints, small tags | 6px |
| Buttons, inputs, menu items | 10px |
| Bubbles, grouped settings, popovers | 12px |
| Dialogs, bottom sheets | 16px |
| Avatars, switches | Full |

### 5.4 Elevation

Depth is expressed first by surface steps: Void, then Surface, then Elevated, then Graphite. Only floating layers get a shadow.

| Layer | Treatment |
|---|---|
| Sidebar, thread, panels | Surface color only, one 1px `--line` where two surfaces meet |
| Menus and popovers | `--elevated`, 1px `--line`, shadow `0 8px 24px rgb(0 0 0 / 0.35)` (dark) or `0 8px 24px rgb(41 35 33 / 0.12)` (light) |
| Dialogs and sheets | `--elevated`, 1px `--line`, shadow `0 16px 48px` at the same tints, plus `--scrim` |

No inner glows, no colored shadows, no gradient fills.

---

## 6. Semantic usage rules (quick reference)

| Need | Use |
|---|---|
| Page and thread background | `--bg` |
| Sidebar, panel, grouped list | `--surface` |
| Anything that floats | `--elevated` |
| Row hover | `--hover` |
| Selected row, secondary button | `--selected` |
| A divider | `--line` |
| An input or switch boundary | `--border-control` |
| Primary action | `--accent-solid` with `--on-accent` |
| Link or accent text | `--accent-text` |
| Icon or indicator in brand color | `--accent` |
| Error, failed send | `--danger` with icon and text |
| Key changed, unverified | `--warning` with icon and text |

---

## 7. Component guidelines

Every component follows the same language: flat surfaces, hairline dividers only where needed, 10 to 12px radii, DM Sans, copper used sparingly.

### 7.1 Component map

| Requested component | Section |
|---|---|
| Application shell and navigation | 8.1 |
| Sidebar and conversation list | 8.2 |
| Search and conversation filters | 8.3 |
| Chat header | 8.4 |
| Incoming and outgoing bubbles | 9.1 |
| Timestamps and delivery indicators | 9.2 |
| Message composer | 9.3 |
| Attachment controls | 9.4 |
| Disappearing-message indicators | 9.5 |
| Encryption and verification status | 10.2, 10.3 |
| User profile and account settings | 10.4 |
| Privacy settings | 10.5 |
| Notifications and preferences | 10.6 |
| Modals, dialogs, dropdowns | 7.5, 7.6 |
| Toasts and error messages | 7.7 |
| Empty and loading states | 7.8 |
| Responsive mobile navigation | 13 |

### 7.2 Buttons

| Variant | Fill | Text | Border | Use |
|---|---|---|---|---|
| Primary | `--accent-solid` | `--on-accent` | none | One per view: Send, Continue, Save |
| Secondary | `--selected` | `--text` | none | Alternative actions |
| Ghost | transparent | `--text-muted` | none | Toolbar and low-emphasis actions |
| Destructive | transparent | `--danger` | 1px `--danger` | Delete, remove device, leave |

- Heights: 32px (compact), 36px (default), 44px (touch and large). Radius 10px. Label style `label`.
- Icon buttons are square at the same heights, with an `aria-label`.
- States: hover is one step lighter (primary goes to `--accent-solid-hover`; ghost and secondary go to `--hover` and `--selected`). Pressed is one step darker with no scaling. Disabled is 40% opacity with no pointer events.
- The send button is a primary icon button. It is shown in its resting form (muted icon, no fill) when the composer is empty.

### 7.3 Inputs and controls

- Text field: 40px high, radius 10px, `--surface` fill, 1px `--border-control`, text `body`. Focus shows the focus ring and keeps the border.
- Labels sit above fields in `label` style. Helper and error text sits below in `caption`. Errors use `--danger` with an icon and a sentence that says how to fix it.
- Switch: 36 by 20px, full radius. Off track is `--selected` with a `--border-control` outline. On track is `--accent-solid`. The thumb is `--text` in dark mode and `#FFFCF8` in light mode. Switches always have a visible label and expose state to assistive technology.
- Select and segmented controls follow the same fill, border and radius.

### 7.4 Lists and rows

Rows are 48px (settings) or 64px (conversations) with 12px horizontal padding and 10px radius. Hover uses `--hover`. Selected uses `--selected`. There is no colored edge, glow or border on selected rows. The selected row also sets `aria-current="true"`.

### 7.5 Dialogs

- Width 400px (confirmation) or 560px (forms). Radius 16px, `--elevated`, 1px `--line`, shadow as in 5.4, padding 24px, `--scrim` behind.
- Title in `title-2`. Body in `body` and `--text-muted`. Actions right-aligned: secondary on the left, primary on the right. Destructive confirmations use the outlined destructive button and never auto-focus it. Focus moves to the safer action.
- Closes on Escape, scrim click (unless the dialog has unsaved input) and the close button. Focus is trapped and then returns to the trigger.
- On mobile a dialog becomes a bottom sheet: radius 16px on top corners, maximum height 90dvh, safe-area bottom padding, optional 36 by 4px grab handle in `--border-control`.

### 7.6 Dropdowns and menus

- `--elevated`, 1px `--line`, radius 12px, 4px padding, shadow as in 5.4. Minimum width 200px.
- Items 36px high (44px on touch), radius 8px, label style `label`, optional 16px icon on the left, optional shortcut on the right in `micro` and `--text-subtle`.
- Hover and keyboard focus use `--selected`. Destructive items sit last, after a 1px `--line` divider, in `--danger`.
- Full keyboard support: arrows move, Enter or Space activates, Escape closes, typing jumps to a matching item.

### 7.7 Toasts and errors

- Toast: 40px minimum height, radius 12px, inverted colors (`--text` as fill and `--text-inverse` as text in both themes), `body` text, one optional text action in `--accent-text` equivalent for the inverted surface. Maximum width 360px.
- Position: bottom center on desktop, above the composer on mobile. Never covers the composer.
- Duration 4 seconds for confirmations, 7 seconds when an Undo action exists. Errors stay until dismissed or resolved. Use `role="status"` for confirmations and `role="alert"` for errors.
- Error copy states what happened and what to do: "Couldn't send. You're offline. It will send when you reconnect." Do not apologize, blame the user, or use exclamation marks.
- Inline errors beat toasts whenever the error belongs to a field or a message.
- Connectivity: a single quiet bar at the top of the conversation list ("You're offline. Messages will send when you reconnect.") using `--surface`, `--text-muted` and a 16px `WifiOff` icon.

### 7.8 Empty and loading states

**Empty**

| State | Content |
|---|---|
| No conversations | Brand mark at 32px in `--accent` at 60% opacity, one sentence ("No chats yet."), one primary button ("Start a chat") |
| No conversation selected (desktop thread area) | Brand mark at 48px at 40% opacity and "Select a conversation". Nothing else. |
| No search results | "No results for “term”." in `body`, `--text-muted` |
| Empty thread | The standard encryption notice (10.2) and nothing more |

No illustrations, no mascots, no decorative copy.

**Loading**

| State | Treatment |
|---|---|
| App start | Centered brand mark with the occlusion slide (see 11.4) |
| Conversation list | Skeleton rows: 40px circle, two text bars, in `--hover`, opacity pulsing between 0.5 and 0.8 over 1.6s |
| Thread history | Three skeleton bubbles alternating sides, same pulse |
| Sending | Optimistic bubble at 70% opacity with a `Clock` icon until acknowledged |

Skeleton shapes match the final layout so nothing jumps. No shimmer sweeps.

---

## 8. Navigation and application shell

### 8.1 Shell

Desktop (1024px and wider) uses three working zones and an optional fourth.

```
+------+-------------------+--------------------------------------+
| Rail | Conversations     | Thread                               |
| 64px | 320px             | header 56px                          |
|      | search + filters  | messages (max 760px, centered)       |
| mark | list              | composer                             |
| chat |                   |                                      |
| arch |                   |                                      |
|      |                   |                                      |
| set  |                   |                                      |
| me   |                   |                                      |
+------+-------------------+--------------------------------------+
     Wide screens (1280px and up) can dock a 340px info panel on the right.
```

**Rail (64px, `--bg`):** brand mark at the top; Chats and Archive in the middle; Settings and the profile avatar at the bottom. Icons 20px in `--text-muted`. The current section uses a `--selected` 40px rounded square with the icon in `--text`. Each item has a tooltip and a visible keyboard focus state.

**Conversation list (320px, `--surface`):** width can be adjusted between 280 and 400px. Separated from the thread by a single 1px `--line`.

**Thread (`--bg`):** the conversation. Header, scrolling messages, composer.

**Info panel (340px, `--surface`):** contact details, safety number, disappearing-message setting, shared media, block and report. Opens as an overlay below 1280px.

### 8.2 Sidebar and conversation list

Each row: 40px avatar, then name and time on the first line, preview and unread count on the second.

| Part | Style |
|---|---|
| Avatar | 40px circle, `--selected` fill with initials in `label`, or the person's photo. No ring, no status dot. |
| Name | `label` (500); 600 when unread; `--text` |
| Preview | `caption`, `--text-muted`, one line, truncated. Hidden entirely when "Hide previews" is on. |
| Time | `micro`, `--text-subtle`, right aligned |
| Unread | A numeral in `micro` weight 600 and `--accent-text`, with no filled pill, plus the bold name. Screen readers hear "3 unread messages". |
| Disappearing | If the conversation has a timer, the 12px expiry glyph appears before the time |
| Muted | A 14px `BellOff` icon in `--text-subtle`, no count |

No online or "last seen" indicators. No typing indicators in the list.

### 8.3 Search and conversation filters

- Search field at the top of the list: 36px high, radius 10px, filled with `--bg` (inset into the surface), 16px `Search` icon, placeholder "Search" in `--text-subtle`. Pressing `/` or `Ctrl/Cmd + K` focuses it.
- Results group conversations and messages under `micro` headings in `--text-subtle`. Matching text uses `--accent-soft` as a background, not bold.
- Filters are text tabs under the search field: All, Unread, Disappearing. 13px weight 500. The active tab uses `--text` with a 2px `--accent` underline. Inactive tabs use `--text-muted`.
- The new-chat button is a ghost icon button (`SquarePen`) in the list header.

### 8.4 Chat header

Height 56px, background `--bg`, 1px `--line` at the bottom.

| Part | Style |
|---|---|
| Back (mobile only) | 44px ghost icon button, `ChevronLeft` |
| Avatar | 32px |
| Name | `title-3`, `--text`, one line |
| Status row | `caption`, `--text-muted`: a 12px `Lock` icon with "End-to-end encrypted", then, if set, the expiry glyph with the timer ("1 hour"). Spaced apart, not joined with separators. |
| Actions | Search in conversation and Info, as 36px ghost icon buttons. Add other actions only if the product supports them. |

Tapping or clicking the name area opens the info panel (sheet on mobile). The status row only appears when the underlying state is confirmed (see 10.1).

---

## 9. Message and conversation styling

Message content is the focal point. Nothing in the thread outranks it.

### 9.1 Bubbles

| Property | Value |
|---|---|
| Max width | 68% of the message column on desktop and tablet; 82% on mobile |
| Padding | 8px vertical, 12px horizontal |
| Radius | 12px; the corner on the sender's side is 4px for the last bubble in a group; middle bubbles in a group use 4px on the sender's side at both top and bottom |
| Text | `message`, no tails or arrows |
| Outgoing | `--bubble-out` (a low-saturation copper tint), `--bubble-out-text`, aligned right |
| Incoming | `--bubble-in`, `--bubble-in-text`, aligned left. In light mode, a 1px `--line` border separates it from the background. |
| Gap | 2px within a group, 12px between groups |

- Direction is also communicated by alignment, so it never depends on bubble color.
- Links use `--accent-text` with an underline.
- Reply quote: a block inside the bubble with a 2px `--border-control` left rule, sender name in `label`, excerpt in `caption`, two lines maximum.
- Code or technical strings in `mono`. Long unbroken strings wrap with `overflow-wrap: anywhere`.
- Images and video: radius 8px inside the bubble, maximum height 360px, grouped media in a tight grid with 2px gaps.
- Date separators: centered `micro` weight 500 in `--text-subtle` ("Today", "Tuesday"). No pills, no lines.
- System messages (see 10.2): centered `caption` in `--text-muted`, maximum width 360px, no bubble.

### 9.2 Timestamps and delivery indicators

- A timestamp appears under the last message of a group, in `micro` and `--text-subtle`, aligned with the sender's side. On desktop, hovering a message reveals its own time. The exact time with seconds is shown in `mono` in the message info panel.
- Outgoing messages show a delivery indicator after the time. Every state has a distinct icon shape and an accessible name:

| State | Icon (16px, `--text-subtle`) | Accessible name |
|---|---|---|
| Sending | `Clock` | "Sending" |
| Sent | `Check` | "Sent" |
| Delivered | `CheckCheck` | "Delivered" |
| Read | `CheckCheck` in `--accent-text` | "Read" |
| Failed | `CircleAlert` in `--danger`, plus the text "Not sent. Retry" | "Not sent" |

- Read state is shown only if the person has read receipts turned on. When read receipts are off, "Read" is never displayed or implied for anyone.
- Failed messages are the only place a message-level control appears without hover: a text button "Retry" in `--accent-text`.

### 9.3 Message composer

- Sits at the bottom of the thread, 16px from the edges on mobile and centered in the 760px column on desktop.
- Container: `--surface` fill, 1px `--line`, radius 12px, 8px padding. Focus shows the focus ring on the container.
- Layout: attachment button, text field, timer button (if the chat has a disappearing setting), send button.
- Text field: `message` size, transparent, grows from one to six lines then scrolls. Placeholder "Message" in `--text-subtle`.
- Send: 36px primary icon button (`ArrowUp`), active only when there is content or an attachment. `Enter` sends and `Shift + Enter` adds a line on desktop; on mobile, Enter adds a line and the send button sends.
- Drafts are kept per conversation.
- The composer never shows typing hints, character counters or suggested replies.

### 9.4 Attachment controls

- A ghost icon button (`Paperclip`) opens a menu (7.6) on desktop and a bottom sheet on mobile with: Photo or video, File, and Camera on devices that have one.
- Pending attachments appear above the field as 56px thumbnails or file rows (icon, name, size in `caption`), each with a 24px `X` remove button.
- Upload progress is a 2px `--accent` line under the thumbnail. A failed upload shows a `CircleAlert` and a "Retry" text button.
- If the product removes photo metadata (such as location) before sending, show that as a labeled toggle in the sheet ("Remove location data"), not as an automatic claim.

### 9.5 Disappearing-message indicators

Expiry is always shown with text. The glyph is an addition, not a replacement.

**Expiry glyph (14px).** A copper disc partly covered by a second disc, reusing the brand's occlusion idea. Five steps based on time left: full, three-quarters, half, quarter, sliver. It changes step at coarse intervals and never animates continuously.

```svg
<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
  <defs>
    <mask id="expiry-mask">
      <rect width="14" height="14" fill="white"/>
      <circle cx="{occluder-x}" cy="7" r="6" fill="black"/>
    </mask>
  </defs>
  <circle cx="7" cy="7" r="6" fill="var(--accent)" mask="url(#expiry-mask)"/>
</svg>
```

`{occluder-x}` is 19 (fully clear of the disc), 14, 11, 9 and 7.8 for the five steps. A timer that is set but has not started uses an outlined disc (1.5px stroke, no fill).

**Label.** `mono` text next to the glyph: `45s`, `58m`, `3h`, `2d`. The accessible name is a full sentence: "Disappears in 58 minutes".

| Location | Treatment |
|---|---|
| In a message group footer | Glyph and `mono` label before the time, `--text-subtle` |
| Chat header | Glyph and the chosen duration in `caption` ("1 hour") |
| Conversation list | Glyph only, 12px, before the time |
| Composer | Timer button with glyph; opens a menu of durations (Off, 5 minutes, 1 hour, 1 day, 1 week, or the durations the product supports) |
| System message | "Disappearing messages are set to 1 hour." Always posted in the thread when the setting changes, in `caption` |

When a message expires, it fades out over 200ms and the space collapses over 160ms. Nothing says "deleted" in its place.

---

## 10. Privacy and encryption UI

### 10.1 Principles

1. **Embedded, not advertised.** Privacy shows up as a consistent, factual layer of information, not as decoration.
2. **Visible, unobtrusive, always reachable.** Encryption state appears in the same two places in every conversation. Privacy settings are two taps from anywhere.
3. **Accurate or absent.** A status is only shown when the implementation confirms it. If the state is unknown, nothing is shown. If a conversation or feature is not end-to-end encrypted, the UI says so in the same factual style ("Not end-to-end encrypted").
4. **Plain words.** Describe what is true. Avoid "military-grade", "unbreakable", "100% secure" and any exclamation.
5. **No fear and no fanfare.** No padlock animations, shield badges, security scores, green banners or "You're protected" messages.

### 10.2 Where encryption status appears

| Place | Treatment |
|---|---|
| Chat header status row | 12px `Lock` icon and "End-to-end encrypted" in `caption` |
| Top of every thread | One centered system message: "Messages in this chat are end-to-end encrypted. Only you and Maya can read them." Followed by a text action "Learn more" in `--accent-text`. |
| Info panel | Safety number and verification state (10.3) |
| Settings, Privacy | Plain description of what is protected |

Not shown: on every message, in the list, in banners, in empty states, in marketing copy inside the app. Only one icon of the `Lock` family appears per screen.

### 10.3 Verification

- Info panel section "Safety number": the number in `mono-block` on a `--bg` inset, radius 10px, 16px padding, six groups of five digits in a 3-column grid. A QR scan option appears beside it if supported.
- State is a text line with an icon: "Verified" (`Check`, `--text`) or "Not verified" (`--text-muted`). Verified is not shown in green.
- Action: a secondary button, "Mark as verified" or "Compare numbers".
- **Safety number changed:** a system message inline in the thread, `--warning-soft` background, 16px `TriangleAlert` in `--warning`, text "Maya's safety number changed. This can happen when she reinstalls Eclipse or changes device." and a text button "Verify". It is not dismissible until the person acknowledges it.
- Copy rule: say what happened and what to do. Do not say "your chat may be compromised."

### 10.4 Profile and account settings

- Desktop: a two-pane view in the thread area. A 240px section list on the left; content on the right, maximum 640px. Mobile: a full-screen list that pushes to each section.
- Sections: Profile, Privacy, Notifications, Devices, Appearance, Data and storage, About.
- Profile: a 64px avatar with a "Change photo" text action, display name, username, about. Fields use 7.3.
- Appearance: Theme (System, Light, Dark) as a segmented control. Changing it applies immediately.
- Devices: each row has the device name in `label`, the platform and last-active time in `caption`, and a short identifier in `mono`. "Remove" is a destructive text button with confirmation. The current device is labeled "This device".
- Account deletion lives at the bottom of Data and storage with a destructive outlined button and a two-step confirmation that states what will be removed.
- Group layout: each section has a `title-3` heading, then a `--surface` group with rows separated by 1px `--line`. Row = label (`label`) and description (`caption`, `--text-muted`) on the left, control on the right. Minimum row height 56px.

### 10.5 Privacy settings

Each row describes its exact effect in one sentence. Show only the settings the product implements.

| Setting | Control | Row description (example, adjust to implementation) |
|---|---|---|
| Disappearing messages (default for new chats) | Select | "New chats start with this timer. You can change it per chat." |
| Read receipts | Switch | "When off, others won't see when you've read their messages." |
| Typing indicators | Switch | "When off, others won't see when you're typing." |
| Who can message me | Select | "Controls who can start a conversation with you." |
| Who can find me | Select | "Controls whether people can find you by username." |
| App lock | Switch plus timeout select | "Requires your device unlock to open Eclipse." |
| Hide message previews | Switch | "Hides message text in the conversation list." |
| Blocked contacts | Navigation row with count | "People you've blocked can't message you." |
| Linked devices | Navigation row with count | "Devices that can read your messages." |

Defaults should favor privacy. The UI never describes a setting as stronger or weaker than it is.

### 10.6 Notifications

- Principle: notifications inform, they do not pull. No re-engagement prompts, no "you have unread messages" nudges, no badges beyond the unread numerals defined in 8.2.
- Preferences: preview content (Name and message, Name only, Nothing), sounds (on or off), per-conversation mute (1 hour, 8 hours, 1 week, always), and in-app banners (on or off).
- Recommended default for preview content: **Name only.**
- Do-not-disturb schedule is optional.
- In-app message banners: 320px wide, `--elevated`, 12px radius, avatar, name, preview (unless hidden), auto-dismiss at 5s, dismissible with Escape, never over the composer.
- Operating-system notifications use the same copy rules.

---

## 11. Interaction and motion

Motion explains what changed. It is quiet, short and never decorative.

### 11.1 Timing

| Token | Value | Use |
|---|---|---|
| `fast` | 120ms | Hover, press, color changes |
| `base` | 180ms | Popovers, menus, dialogs, tooltips |
| `slow` | 260ms | Sidebar width, sheets, mobile screen push |
| Easing in | `cubic-bezier(0.2, 0, 0, 1)` | Entrances |
| Easing out | `cubic-bezier(0.4, 0, 1, 1)` | Exits (about 70% of entrance duration) |

No spring or bounce curves. Nothing scales beyond 0.98 to 1.

### 11.2 States

| State | Behavior |
|---|---|
| Hover (pointer only) | Background steps one level (`--hover` or `--selected`); text color to `--text`. 120ms. |
| Pressed | Background one step darker. No scale, no shadow. |
| Focus (keyboard) | 2px `--focus-ring` outline, 2px offset, radius follows the element. Appears instantly. Never removed. |
| Disabled | 40% opacity, not focusable if not actionable |
| Selected | `--selected` background plus `aria-current` or `aria-selected` |

### 11.3 Transitions

| Element | Behavior |
|---|---|
| Sidebar resize or collapse | Width, 260ms |
| Mobile screen push | New screen slides in from the right over 260ms; the previous screen shifts left by 24px and fades to 90%. Back reverses. |
| Dropdown or popover | Fade plus 4px rise, 180ms |
| Dialog | Fade plus scale 0.98 to 1, 180ms; scrim fades 180ms |
| Bottom sheet | Slides up 260ms |
| Toast | Fade plus 8px rise, 180ms |
| Incoming message | Fade plus 4px rise, 160ms. Skipped when the thread is not at the bottom. |
| Outgoing message | Appears immediately at 70% opacity; settles to 100% and swaps the delivery icon on acknowledgment, 120ms |
| Delivery state change | Icon cross-fades, 120ms |
| Expired message | Fade 200ms, then collapse 160ms |
| Theme switch | Background, text and border colors cross-fade over 200ms by adding a temporary class to `<html>` and removing it afterward, so other interactions stay instant |

### 11.4 Loading and brand motion

- **Brand loader:** the covering disc slides across the copper disc over 1.8s with ease-in-out, then restarts. Used only on app start and long operations.
- **Skeletons:** opacity pulse 0.5 to 0.8 over 1.6s. Nothing else moves.
- A spinner is never used. Progress for uploads is a 2px line under the item.

### 11.5 Reduced motion

When `prefers-reduced-motion: reduce` is set:

- All translation, scale and slide transitions become a 100ms opacity change or are removed.
- The brand loader and skeleton pulses become static.
- The expiry glyph changes steps instantly.
- Theme switching is instant.

### 11.6 Not allowed

Bounce or elastic motion, scaling on hover, parallax, particles, animated backgrounds, continuously moving or glowing elements, auto-playing decorative animation, and motion tied to security status.

---

## 12. Iconography and brand identity

### 12.1 Icons

Use **Lucide** as the single icon set.

| Property | Value |
|---|---|
| Style | Outline only |
| Stroke width | 1.5px at every size |
| Sizes | 12 (inline with captions), 16 (controls and rows), 20 (navigation and primary actions), 24 (rail and empty states) |
| Color | `currentColor`, usually `--text-muted`; `--text` when active; `--accent` only for the roles in 3.6 |
| Linecap and join | Round |

Icons paired with text are 16px with an 8px gap. Icon-only controls always have an accessible name and a tooltip on desktop.

| Meaning | Icon |
|---|---|
| Conversations | `MessageSquare` |
| New chat | `SquarePen` |
| Search | `Search` |
| Attach | `Paperclip` |
| Send | `ArrowUp` |
| Encryption (header only) | `Lock` |
| Verified | `Check` |
| Warning | `TriangleAlert` |
| Error | `CircleAlert` |
| Delivery | `Clock`, `Check`, `CheckCheck` |
| Archive | `Archive` |
| Settings | `Settings` |
| Notifications, mute | `Bell`, `BellOff` |
| Devices | `Laptop`, `Smartphone` |
| Appearance | `SunMoon` |
| Back, disclosure | `ChevronLeft`, `ChevronRight` |
| More | `Ellipsis` |
| Close | `X` |
| Delete | `Trash2` |
| Offline | `WifiOff` |

Icon names may differ slightly between Lucide versions; keep the meaning consistent.

Avoid shields, keys, padlock-with-checkmark compositions, ghost icons, flames and fingerprint icons for status. They advertise rather than inform.

### 12.2 Brand mark

The mark is a copper disc partly covered by a second disc, leaving a thin crescent. It is geometry only: two circles on a 24-unit grid. It must not use gradients, glows, stars or rings.

```svg
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <defs>
    <mask id="eclipse-mark-mask">
      <rect width="24" height="24" fill="white"/>
      <circle cx="15.5" cy="9" r="8" fill="black"/>
    </mask>
  </defs>
  <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask="url(#eclipse-mark-mask)"/>
</svg>
```

- Color: `--accent` in the interface. On a copper app icon background, use `--bg` (dark) for the mark.
- Opens toward the upper right, matching where light would be.
- Minimum size 16px. Clear space equal to half the mark's width on all sides.

### 12.3 Wordmark

"Eclipse" in DM Sans 600, title case, tracking -0.01em, in `--text`. Use the mark and wordmark together only on welcome screens, the website and the footer. Inside the app shell, the mark appears alone.

### 12.4 App icon and favicon

- App icon: the mark in `--accent` on `#100F0F`, with the mark centered and about 55% of the icon width. Flat, no gradient, no border.
- Favicon: the mark in `#C98268` on a transparent background. Provide a version in `#A96E5C` for light browser tabs if the tab bar is light.

### 12.5 Avoid

Chat-bubble plus padlock, planet and ring combinations, glowing orbits, starfields, shield logos, gradient moons, and a crescent-and-star combination.

---

## 13. Responsive design

Layouts are designed for each size, not shrunk from desktop.

| Name | Width | Layout |
|---|---|---|
| Mobile | below 768px | One screen at a time with push navigation |
| Tablet | 768 to 1023px | Rail (56px) plus list (300px) plus thread |
| Desktop | 1024 to 1279px | Rail (64px) plus list (320px) plus thread; info panel as overlay |
| Wide | 1280px and up | Same, with the info panel docked at 340px |

### 13.1 Mobile

- **Root screen: Chats.** A top bar with the profile avatar (opens Settings), the title "Chats" in `title-1`, and a new-chat icon button. Below it the search field, the filter tabs and the list. There is no bottom tab bar, so the list and the composer keep the full height.
- **Conversation:** pushes in from the right. Header with back button, avatar, name and the status row. The composer is pinned to the bottom with the safe-area inset and rises with the keyboard (use `dvh` and the visual viewport).
- **Info:** tapping the header opens the info sheet (contact, safety number, disappearing messages, block). Privacy is always one tap from a conversation.
- **Settings:** pushes in from the avatar; sections push to detail screens. Back returns one level. Edge-swipe back is supported.
- **Dialogs, menus and pickers** become bottom sheets.
- Touch targets are at least 44 by 44px. The message field is 16px to prevent iOS zoom.
- Long-press on a message opens a menu (reply, copy, delete, info).

### 13.2 Tablet

- The rail shows icons only, 56px.
- The list is 300px. In portrait, the list can collapse to give the thread full width; a header button reopens it as an overlay.
- Info opens as an overlay panel 340px wide.
- Both touch and pointer input are supported: hover effects are additive, never required.

### 13.3 Desktop and wide

- The layout in 8.1. Resizable list. Keyboard shortcuts for search (`/`, `Ctrl/Cmd + K`), new chat, and moving between conversations.
- The message column stays at 760px maximum, centered. Extra width becomes empty space, not wider lines.

### 13.4 Across sizes

- The composer, the encryption status and the privacy controls are available at every size.
- Dialogs never exceed the viewport; their content scrolls.
- Support landscape phones: header and composer shrink to 48px.
- Layouts must work at 200% text zoom and with long names and identifiers, which truncate with an ellipsis and expose the full text on focus or hover.

---

## 14. Accessibility and consistency

Target: **WCAG 2.2 AA**.

| Area | Requirement |
|---|---|
| Text contrast | 4.5:1 for text below 18px or 14px bold; 3:1 for larger text. Verified in 3.8. |
| UI contrast | 3:1 for control boundaries, icons that carry meaning, focus rings and selected states |
| Focus | Every interactive element has a visible 2px focus ring in `--focus-ring`, offset 2px. Never remove outlines without replacing them. |
| Keyboard | Everything operable by keyboard in a logical order. Escape closes overlays. Arrow keys move in lists, menus and segmented controls. Focus is trapped in dialogs and returns to the trigger. |
| Roles | Conversation list uses a list with `aria-current`; thread is a log (`role="log"`, polite); switches use `role="switch"`; toasts use `status` or `alert` |
| Icon buttons | All have an accessible name; decorative icons are `aria-hidden` |
| Touch targets | 44 by 44px on touch devices; 32px minimum with spacing on pointer devices |
| Message content | `message` size at 15 to 16px, line height at least 1.4, text in `--text` |
| Not color alone | Encryption status has an icon and text. Expiry has a glyph and a text label. Unread has a numeral and bold name. Delivery states have different icons. Errors have an icon and sentence. |
| Reduced motion | As in 11.5 |
| Zoom and reflow | Usable at 200% zoom and at 320px width without horizontal scrolling |
| Screen readers | Time and status text provide full sentences: "Sent 10:42, delivered" and "Disappears in 58 minutes" |
| Language | Plain, short sentences at roughly a grade 8 reading level |

### Theme consistency

- Light and dark share one structure, one set of components and the same token names. Only values change.
- Role parity: Void is Background, Surface is Surface, Elevated is Surface for floating layers, Graphite is Secondary, Starlight is Text, Moon Dust is Muted Text, Copper is Accent, Sand is Highlight.
- The theme choice (System, Light, Dark) is stored locally and applied before first paint to avoid a flash. Browser chrome color follows the active theme (`#100F0F` or `#F5F1EC`).
- No component has a theme-specific layout, only theme-specific token values.

---

## 15. Do's and don'ts

### Do

- Let message text be the highest-contrast, best-spaced content on the screen.
- Use surface steps to separate regions; add a 1px divider only where two surfaces touch.
- Use copper for one primary action, the unread numeral, the switch on-state and the brand mark.
- State privacy facts in plain language, once, in the places defined in 10.2.
- Pair every status with an icon and text.
- Keep motion under 260ms, ease out, and cut it for reduced-motion.
- Show only what the implementation confirms.
- Truncate long text gracefully and expose the full value on focus.
- Use DM Sans for everything and IBM Plex Mono only for technical data.
- Keep a quiet, predictable interface: the same pattern for the same job everywhere.

### Don't

- Don't use purple, violet, blue, teal, cyan or green as a brand or primary color.
- Don't use gradients, glows, glowing borders, neon accents or glassmorphism.
- Don't add stars, galaxies, orbit rings, planets or any decorative space imagery.
- Don't fill the interface with locks, shields, "secure" badges or encryption animations.
- Don't show online status, last seen, streaks, reactions-as-engagement or social features.
- Don't put every item in a card with its own border and shadow.
- Don't use solid red buttons, colorful status badges or filled count pills.
- Don't show a security state that is not confirmed, or one that overstates protection.
- Don't use uppercase labels, bold weights above 600, or decorative fonts.
- Don't use bouncing, scaling or looping animation, or any motion that runs without a reason.
- Don't copy another messenger's layout, icon set or bubble style.

---

## 16. Design review checklist

Before shipping any screen, confirm each answer is yes.

| Question | Check |
|---|---|
| Does it feel like a premium private communication tool, not a social messenger? | Surfaces are quiet; messages dominate |
| Is the celestial identity subtle rather than decorative? | Only the mark, the expiry glyph, the loader and empty states use occlusion |
| Do dark and light read as the same brand? | Same tokens, same structure, parity of roles |
| Is copper used intentionally? | Only the roles in 3.6; under about 5% of the screen |
| Are purple, blue, teal and green avoided as primary colors? | Yes; success green appears only in rare confirmation toasts |
| Does it avoid generic SaaS styling? | No card grids, gradients, glows or hero blobs |
| Are the guidelines specific enough to build from? | Sizes, tokens, states and behaviors are defined |
| Are privacy and security represented accurately? | Statuses appear only when confirmed; copy is factual |
| Do conversations come before decoration? | Yes |
| Does it meet AA contrast, focus, keyboard and reduced-motion requirements? | See section 14 |