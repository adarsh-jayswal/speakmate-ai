---
name: "SpeakMate AI Design System"
description: "A warm, modern, accessible SaaS educational design system for bilingual English learning across all age groups."
---

## Overview

SpeakMate AI is a personal, bilingual AI English teacher designed to feel welcoming to young children and absolute beginners while remaining crisp and credible for college students and working professionals. The visual language balances **Soft Educational Minimalism** with **Modern AI SaaS Clarity**: airy light surfaces, crisp white cards, generous breathing room, rounded shapes, and gentle pastel accents in indigo, purple, emerald green, and warm orange.

- **Target Audience:** Learners from Nursery/LKG/UKG through Class 12, college students, working professionals, and adult self-learners, including absolute beginners who read Hindi or Hinglish.
- **Core Aesthetic:** Clean light-mode canvas (`#FCF8FF` / `#F6F2FE`) with elevated white cards (`#FFFFFF`), high-contrast indigo primary actions, soft purple secondary highlights, and restrained green/orange accents for streaks, progress, and encouragement.
- **Avoid:** Heavy gradients, neon glows, dark-mode-first dashboards, overly childish cartoon clutter, and dense walls of text.

## Colors

The palette anchors on a deep, trustworthy **Indigo** primary (`#2A14B4` / `#4338CA`) paired with a friendly **Purple** secondary (`#712AE2`), supported by soft pastel containers and small accents of **Emerald Green** (progress, streaks, mastery) and **Warm Orange** (daily goals, encouragement, highlights).

- **Primary & Secondary:** Indigo drives primary CTAs, active navigation, and focus states; purple highlights AI teacher responses, speaking prompts, and secondary actions.
- **Accents & Status:** Green (`success`) and orange (`accent-warm`) are used sparingly for streaks, completion badges, and gentle encouragement.
- **Surfaces:** Light lavender-tinted background (`#FCF8FF`) with crisp white (`#FFFFFF`) elevated cards and soft pastel container tints (`#F0ECF8`, `#E3DFFF`, `#EADDFF`).

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  accent-warm: "#C2410C"
  on-accent-warm: "#FFFFFF"
  accent-warm-container: "#FFEDD5"
  on-accent-warm-container: "#7C2D12"
  primary-soft: "#F2EFFF"
  secondary-soft: "#F7EDFF"
  light:
    primary: "#2A14B4"
    on-primary: "#FFFFFF"
    primary-container: "#4338CA"
    on-primary-container: "#FFFFFF"
    secondary: "#712AE2"
    on-secondary: "#FFFFFF"
    secondary-container: "#EADDFF"
    on-secondary-container: "#25005A"
    tertiary: "#692400"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDBCD"
    on-tertiary-container: "#360F00"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FCF8FF"
    on-background: "#1B1B23"
    surface: "#FCF8FF"
    surface-dim: "#DCD8E4"
    surface-bright: "#FCF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F2FE"
    surface-container: "#F0ECF8"
    surface-container-high: "#EAE6F3"
    surface-container-highest: "#E4E1ED"
    on-surface: "#1B1B23"
    surface-variant: "#E4E0F3"
    on-surface-variant: "#464554"
    outline: "#777586"
    outline-variant: "#C7C4D7"
    inverse-surface: "#302F39"
    inverse-on-surface: "#F3EFFB"
    inverse-primary: "#C3C0FF"
```

## Typography

SpeakMate AI pairs **Wix Madefor Display** for approachable, geometric headlines with **Instrument Sans** for crisp, highly legible bilingual UI copy and **Source Code Pro** for phonetic guides and pronunciation tokens. Generous line heights and clear size steps ensure readability for young learners and adults alike.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **12-column Fluid Grid** on desktop (max width `1280px` for marketing/landing, and a persistent `260px` sidebar + fluid main workspace for app screens) that collapses cleanly to a single-column layout with a top bar and bottom/drawer navigation on mobile (`< 768px`). A strict `4px` / `8px` spacing scale keeps cards, chat bubbles, and form controls aligned.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through **tonal surface stepping** and **soft ambient shadows**. Base pages sit on `light-surface` (`#FCF8FF`) or `light-surface-container-low` (`#F6F2FE`), while primary interactive cards sit on `light-surface-container-lowest` (`#FFFFFF`) with subtle `outline-variant` (`#C7C4D7`) borders at low opacity and gentle, diffused shadows (`0 4px 20px rgba(42, 20, 180, 0.05)`).

## Shapes

Friendly, approachable geometry with generous corner radii. Buttons and pills use full or large rounding, while cards use `16px`–`24px` corners so the interface feels soft and welcoming without losing structural precision.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is gentle, responsive, and encouraging. Interactive state changes (button hover, card selection) resolve in `150ms`, while onboarding step transitions and chat message appearances decelerate smoothly over `250ms`. Honours `prefers-reduced-motion` and animates only `transform`, `opacity`, and color.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Encouraging, patient, clear, and bilingual-friendly. Never condescending or overly academic. Mistakes are reframed as progress ("Good try! Let's polish this together.").
- **Capitalisation:** Sentence case for body copy, chat responses, and descriptions; title case for navigation items, headings, and primary buttons.
- **Language:** Naturally supports English, Hindi, and Hinglish. Always pair key English learning examples with clear Hindi meaning when in bilingual mode.
- **Action labels:** Verb-first and outcome-focused (`Start Learning`, `Create My Learning Profile`, `Start Conversation`, `Show Hindi Meaning`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
