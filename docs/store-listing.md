# Scriptures — Store Listing

Everything you need to paste into App Store Connect and Google Play Console.

## Identity

| Field | Value |
|---|---|
| App name | Scriptures: Sermon Notes |
| Subtitle (iOS, 30 max) | Where your notes meet the Word |
| Bundle ID / package | `com.scripturesapp.notes` |
| Version | 1.0.0 |
| Primary category | Reference |
| Secondary category | Productivity |
| Age rating | 4+ (iOS) / Everyone (Google Play) |
| Price | Free |
| Privacy policy URL | https://vibecodewithace.github.io/Sermonotes/privacy.html |
| Support URL | https://vibecodewithace.github.io/Sermonotes/support.html |
| Marketing URL (optional) | https://vibecodewithace.github.io/Sermonotes/ |
| Support email | thescripturesapp@gmail.com |

## Promotional text (iOS, 170 max)

Type any verse while you take sermon notes and it lights up. Tap to read it and drop the full verse into your notes, with the words of Jesus in red. Works offline.

## Keywords (iOS, 100 max, no spaces)

```
church,bible,verse,kjv,journal,devotional,study,notebook,faith,christian,pastor,preaching,psalm
```

Words already in the app name ("scriptures", "sermon", "notes") are indexed automatically, so they're left out here.

## Short description (Google Play, 80 max)

Sermon notes that recognise Bible verses. Tap a reference, insert the verse.

## Description (both stores)

Take sermon notes without switching apps.

Scriptures is a notes app that knows your Bible. As you write, any verse you type, like John 3:16, 1 Cor 13:4-7 or Psalm 23, lights up. Tap it to read the passage, then insert the full verse straight into your notes as a beautiful scripture card.

No more jumping between a notes app and a Bible app while the pastor keeps preaching. Your train of thought stays on the page.

WRITE AS YOU LISTEN
• Clean, distraction-free editor with bold, italic, underline, bullet and numbered lists
• Notes save automatically as you type
• Notes are grouped by date, with pinning, search and swipe actions

TYPE ANY VERSE
• Recognises full names and abbreviations: Jn 3:16, 1st Cor 13, Rom 8:28, 31, Song of Songs 2:4
• Works with verse ranges and lists

TAP TO BRING IT IN
• Read the verse in KJV, WEB or ASV
• Insert it as a scripture card, or copy and share it
• The words of Jesus appear in red, like a red-letter Bible (KJV)
• The King James Version is built in and works fully offline

STAY FOCUSED IN SERVICE
• Church Mode shows you how to silence notifications automatically whenever Scriptures is open

PRIVATE BY DESIGN
• Your notes stay on your device
• No accounts, no ads, no tracking

Light and dark mode, adjustable text size, and haptic touches throughout.

Where your notes meet the Word.

## App Privacy (iOS "nutrition label")

Choose **Data Not Collected**. The app has no accounts, analytics or ads, and notes never leave the device. WEB/ASV lookups fetch public verse text and send no personal data.

## Data safety (Google Play)

- Does your app collect or share any of the required user data types? **No**
- Is all user data encrypted in transit? **Yes** (verse lookups use HTTPS)
- Do you provide a way for users to request that their data is deleted? Data is on-device only; users can delete it in Settings → Delete All Notes, or by uninstalling.

## Screenshots

iPhone 6.9" display is required: **1320 × 2868** px (portrait). Apple scales these for smaller iPhones. Google Play needs at least 2 phone screenshots (1080 × 1920 or larger works).

Suggested set of 5, each with a short caption above the screen:

1. **"Sermon notes that know your Bible"**: a full note with a scripture card in view
2. **"Type any verse. It lights up."**: a note with a few highlighted references
3. **"Tap to read and insert"**: the verse sheet open on John 3:16
4. **"Every note, beautifully organised"**: the notes list with Pinned and Today sections
5. **"Works offline with the KJV"**: dark mode note with a card

Take them on your iPhone (Side + Volume Up), using real sermon-style notes rather than test text.

## Before you submit

1. Apple Developer Program enrolment ($99/year): https://developer.apple.com/programs/enroll/
2. Google Play Console registration ($25 one-time): https://play.google.com/console/signup
3. Install EAS CLI and log in: `npm install -g eas-cli` then `eas login`
4. Link the project: `eas init`
5. Build: `eas build --platform ios --profile production` (and `--platform android`)
6. Submit: `eas submit --platform ios` (and `--platform android`)
7. In App Store Connect: paste the listing above, upload screenshots, set App Privacy, then submit for review
