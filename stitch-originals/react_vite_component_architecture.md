# SpeakMate AI — React + Vite Component Architecture

This document prepares the 13 desktop and 13 mobile SpeakMate AI screens for conversion into a modular **React + Vite + Tailwind CSS** application while preserving the exact design system (`DESIGN.md` and `tailwind.config.js`).

## 1. Design System & Tailwind Integration

- **Tailwind Config:** Import `tailwind.config.js` directly into the Vite project root so all semantic color roles (`light-primary`, `light-secondary`, `light-surface`, `light-surface-container-lowest`, `success`, `accent-warm`, `primary-soft`, `secondary-soft`), typography roles (`font-headline`, `font-body`, `font-mono`), spacing scale (`gutter-xs` through `section`), and border radii (`rounded-md`, `rounded-xl`, `rounded-full`) work identically.
- **Fonts:** Load `Wix Madefor Display`, `Instrument Sans`, `Source Code Pro`, and `Material Symbols Outlined` in `index.html`.

## 2. Reusable Component Inventory

### Layout & Navigation Shell
| Component | Props / State | Used On |
| :--- | :--- | :--- |
| `<AppShell />` | `activeRoute`, `learnerProfile`, `children` | All 11 authenticated app screens |
| `<DesktopSidebar />` | `activeRoute`, `learnerName`, `learnerCategory`, `languageMode` | Persistent `w-64` left navigation on `lg+` |
| `<MobileTopBar />` | `title`, `streakCount`, `avatarSrc` | Sticky `h-16` header on `< lg` |
| `<MobileBottomNav />` | `activeRoute` (`Home`, `Learn`, `Speak`, `Ask AI`, `Progress`) | Fixed bottom tab bar on `< lg` |
| `<MarketingHeader />` | `navLinks`, `onGetStarted` | Welcome & Landing Page |

### Core UI Primitives (`components/*.html`)
| Component | Variants (`data-component-variant`) | Notes |
| :--- | :--- | :--- |
| `<Button />` | `primary`, `secondary`, `icon`, `with-icon` | Full-pill (`rounded-full`), `44px+` touch target |
| `<Card />` | `elevated`, `action`, `interactive` | White surface (`bg-light-surface-container-lowest`) with `rounded-xl` |
| `<Badge />` | `status`, `success`, `warning`, `numeric`, `dot` | Streaks, language tags, difficulty levels |
| `<InputField />` | `text`, `with-icon`, `textarea` | Accessible `focus-visible:ring-2` states |
| `<ProgressBar />` | `value`, `max`, `color` (`primary`, `secondary`, `success`, `accent-warm`) | Lesson progress, daily goals, skill bars |

### Domain Components
| Component | Purpose & Key Props | Used On |
| :--- | :--- | :--- |
| `<ChatBubble />` | `sender` (`ai` \| `student`), `message`, `avatarSrc` | AI Speaking Partner, Ask AI Teacher |
| `<AITeacherResponseCard />` | `explanation`, `hindiMeaning`, `examples[]`, `practiceQuestion` | AI Speaking Partner, Ask AI Teacher, Homework Assistant |
| `<ChatComposer />` | `onSend`, `onMicClick`, `onImageUpload`, `showVoiceButton` | AI Speaking Partner, Ask AI Teacher |
| `<LearningCategoryCard />` | `icon`, `title`, `description`, `progress`, `difficulty`, `onStart` | Learn English From Zero, Grammar & Vocabulary |
| `<MetricCard />` | `label`, `value`, `accentColor` | Student Dashboard, My Progress |
| `<LearnerProfileCard />` | `name`, `category`, `level`, `language`, `goals`, `streak`, `isActive` | Multiple Learner Profiles, Onboarding |
| `<ActivityBarChart />` | `days[]`, `values[]` | My Progress (7-day learning activity) |
| `<MistakeCorrectionRow />` | `incorrectText`, `correctText` | My Progress ("Your Common Mistakes") |

## 3. Suggested `src/` Folder Structure

```text
src/
├── components/
│   ├── layout/        # AppShell, DesktopSidebar, MobileTopBar, MobileBottomNav
│   ├── ui/            # Button, Card, Badge, InputField, ProgressBar
│   └── domain/        # ChatBubble, AITeacherResponseCard, LearningCategoryCard, LearnerProfileCard
├── pages/             # 13 route pages matching screens/*
├── data/              # Bilingual Hindi/English sample lessons & prompts
└── main.tsx
```
