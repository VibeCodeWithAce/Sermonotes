# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

iPhone first (portrait, iPad support off). Android ships from the same Expo / React Native codebase and follows Material conventions where the platforms differ (icons, menus).

## Users

Primarily churchgoers taking notes during a live sermon or service: phone in one hand, often low screen brightness in a dim auditorium, listening while typing, with no time to switch apps. Secondary: anyone who studies or reflects on the Bible (Bible study groups, personal devotion, preachers preparing outlines).

## Product Purpose

Scriptures is a notes app that recognises Bible references as you type. A reference like "John 3:16" lights up; tapping it shows the passage and inserts it into the note as a scripture card. Success is a sermon captured completely, with the verses in place, without the user ever leaving the app.

## Positioning

The notes app that knows your Bible: verse detection and one-tap insertion inside the editor, with the King James Version built in and working offline.

## Operating Context

- Used during church services, Bible studies and quiet time; frequently offline or on poor signal.
- Notes are long-form: headings, numbered points, and several scripture passages per note.
- Users share notes and verses to WhatsApp and other messaging apps.

## Capabilities and Constraints

- Rich-text editor (bold, italic, underline, bullet and numbered lists) inside a WebView (TipTap).
- Verse detection handles full names, abbreviations, ordinals ("1st Cor"), ranges and lists.
- Translations: KJV (offline, bundled), WEB and ASV (online, cached).
- Notes stored on device only (SQLite). No accounts, analytics or ads.
- Notes list grouped by date, with pinning, search, swipe actions and undo delete.
- Personalisation: users choose a visual style on first launch (changeable in Settings). Each style sets colours, display and scripture typefaces, scripture-card treatment, and a recoloured app icon.

## Brand Commitments

- Name: Scriptures (store name "Scriptures: Sermon Notes"). Tagline: "Where your notes meet the Word."
- App icon: the user's original artwork (notepad, cross and magnifier). Its background colour may change per style; the artwork stays.
- The iOS-Notes-inspired gold look was a build reference, not a brand commitment.

## Evidence on Hand

- Real app screens and code in this repository.
- No testimonials, user counts or reviews exist; do not invent any.

## Product Principles

1. The sermon doesn't wait: every action during a service must be fast, one-handed and readable at low brightness.
2. Scripture is the hero content; your words and God's Word are always visually distinct.
3. Native first: iOS conventions for navigation, controls and gestures; personality lives in colour, type and scripture presentation.
4. Personal, not noisy: styles change the feel, never the layout or how things work.
5. Private by default: notes stay on the device.

## Accessibility & Inclusion

Text and controls meet WCAG AA contrast in every style, in light and dark. Users include older churchgoers, so text size settings and generous tap targets matter.
