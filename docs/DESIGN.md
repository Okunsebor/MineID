# DESIGN.md — MineID

Three surfaces share this system: the Android field app (miners and buying centre officers), the regulator dashboard (web), and the public verification page (web, buyer-facing). Same visual language, different density — the field app is built for gloves and sunlight glare, the dashboard for someone scanning a lot of data at once.

## Color Palette

| Token | Hex | Use |
|---|---|---|
| `mine-green-900` | `#1B4332` | Primary brand color. App bars, primary buttons, active nav states. |
| `mine-green-700` | `#2D6A4F` | Hover/pressed states for primary actions. |
| `ochre-500` | `#C08A2E` | Accent. Reserved for highlighting mineral/batch-related data points — a batch ID, a weight figure. Not for general decoration. |
| `status-verified` | `#2E7D32` | Confirmed / approved / on-chain. |
| `status-flagged` | `#C77C00` | Under review — not yet approved or rejected. |
| `status-rejected` | `#B3261E` | Rejected or failed. Also the only acceptable color for a destructive action button. |
| `surface` | `#F7F5F0` | Background. A warm off-white, not stark white — easier to read outdoors on a mid-range screen. |
| `ink` | `#1C1C1C` | Primary text. |
| `ink-muted` | `#6B6B6B` | Secondary text, timestamps, helper copy. |
| `divider` | `#E3E1D9` | Borders, table rules, card separators. |

Status colors are functional, not decorative. If something isn't verified, flagged, or rejected, it doesn't get one of these three colors anywhere near it — that's how an officer tells state apart at a glance under bad lighting.

## Typography

- **UI text**: Inter. Legible at small sizes, wide weight range, holds up on low-end Android displays.
- **Data strings**: IBM Plex Mono, for batch IDs, transaction hashes, GPS coordinates, license numbers. Anything that's a value someone might need to type, compare, or read character-by-character gets monospace — it's the difference between `MN-NAS-2026-000482` reading as a string of digits versus reading as an ID with a stable rhythm.

| Style | Size / Line height | Weight | Use |
|---|---|---|---|
| Display | 28 / 34 | 700 | Screen titles only, used once per screen |
| Title | 20 / 26 | 600 | Section headers, card titles |
| Body | 16 / 24 | 400 | Default text everywhere |
| Caption | 13 / 18 | 400 | Timestamps, helper text, metadata |
| Data (mono) | 15 / 22 | 500 | Batch IDs, hashes, coordinates |

On Android, these are `sp` values. On web, treat them as a `rem` scale at a 16px base.

## Spacing

4px base grid: `4, 8, 12, 16, 24, 32, 48, 64`. Nothing sits at an arbitrary value in between — if 16px feels slightly cramped, that means the next step is 24px, not 18px.

## Component Patterns

**Buttons** — filled `mine-green-900` for the primary action on a screen, one per screen. Outlined green for secondary actions. `status-rejected` red only ever appears on a destructive action (reject, delete), never as a general-purpose accent.

**Status badges** — pill-shaped, colored per the status tokens above, always paired with text (`Verified`, `Flagged`, `Rejected`), never color alone. An officer working in bright outdoor light or with a color-blindness condition needs the word, not just the dot.

**Forms (mobile)** — large touch targets, minimum 48dp, no exceptions. Miners are often working with dirty hands or gloves. Fields validate inline, not on submit — by the time someone in the field taps "submit" on a spotty connection, they need to already know the form is clean.

**Offline indicator** — a persistent banner, not a toast, whenever there are unsynced records queued. It doesn't disappear until the queue clears. A toast that vanishes after three seconds is exactly the kind of thing that lets a miner walk away thinking their batch registered when it didn't.

**Tables (dashboard)** — dense, sortable, filterable by status and date range as a baseline. Regulators are scanning for anomalies across volume, not reading rows one at a time.

**Public verification page** — deliberately sparse. A buyer scanning a QR code should see, in order: mineral type and weight, origin and chain-of-custody summary, verification status badge, export certification. No navigation, no login, nothing to figure out.

## Reference Direction

Government-facing digital identity and verification portals — the kind built around trust and legibility rather than persuasion — are the closer visual reference than a typical consumer app. Material Design 3 covers the Android component behavior baseline; layer the palette and type above on top of it rather than defaulting to Material's stock blue.
