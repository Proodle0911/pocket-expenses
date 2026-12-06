# Verification — updated 7 December 2026

## Production build

`npm run build` passed: TypeScript strict type checking and Vite production bundling. The app is static; `dist/` contains the built HTML, CSS, and JavaScript. No deployment was performed.

## Money, backups, and documented Shortcut regex

`npm test` passed **39 tests** across three files:

- Integer-paise conversion for standard and Indian comma grouping, paise precision, and amount limits.
- Rejection of zero, negatives, exponents, malformed grouping, excessive decimals, and invalid fragments.
- Import shape/field validation, atomic invalid-import rejection, stable-ID deduplication, conflict policy, and saved-people capacity with retained historical names.
- The literal regex patterns extracted from README: all four requested rupee formats, Rs without a period, sentence punctuation, multiple candidate preservation, rejection of transaction IDs, zero, malformed amounts, and out-of-range values.

Regex checks run in JavaScript, translating the inline case-insensitive flag to JavaScript's flag syntax. These confirm the patterns against fixture text; they do not execute Apple's regex engine, Shortcut wiring, screenshot capture, or OCR.

## Production browser flows

**15 Playwright scenarios passed** against the compiled production build, using desktop Chromium with an emulated iPhone 13 browser profile. The regression run passed 14 scenarios; the remaining service-failure scenario passed in the targeted three-scenario cloud rerun after its assertion timeout was adjusted to allow the SDK's built-in retries. All three cloud scenarios passed in that rerun. The original nine regression scenarios are:

1. Fragment prefill and fragment removal; two saved participants; expense save; reload persistence; name snapshot after rename/removal; participant search; edit amount/purpose; confirmed deletion.
2. Missing amount/manual entry; required amount, purpose, and participant validation; guest selection; Just me exclusivity; persisted draft; incoming hash capture with Keep/Replace; save after replacement.
3. Invalid fragment; JSON export/download; restore into empty storage; repeated import with no duplicate; rejection of malformed expense backup without altering existing records.
4. Layout at 320 px width.
5. Layout at 375 px width.
6. Layout at 390 px width.
7. Layout at 430 px width.
8. Mobile and desktop representative screenshots with fixture names and a Dinner draft; inspected visually.
9. Ten saved names enforced; a guest saved without using a saved-name slot; selecting a person clears Just me; Indian-grouped manual amount.

Layout scenarios check all four app tabs for horizontal overflow and the form's Save control. Screenshots are [mobile](preview-mobile.png) and [desktop](preview-desktop.png). They contain test fixtures only.

## Common choices and voice entry

Three additional browser scenarios check all four common purpose choices, the nine-name migration and deletion persistence, a simulated voice transcript filling the purpose without auto-saving, keyboard-dictation guidance when speech recognition is unsupported, and manual entry after denied microphone access. Two additional unit tests check common-name deduplication and preservation of existing people within the 10-person limit. The [personalized mobile preview](preview-personalized.png) uses the requested common names.

Voice recognition is mocked in automation. Real microphone permission, actual transcription, Safari speech-service support, English (India) recognition, and keyboard dictation need physical iPhone verification. Pocket does not save audio. A browser recognition service may process speech online.

## Private cloud storage

Three additional browser scenarios simulate Supabase HTTP responses and check password sign-in, automatic first upload and subsequent revision-guarded updates, restoring cloud records after clearing local expense storage, revision-conflict handling without losing the local copy, rejection of secret keys in configuration, unapproved-owner handling, and service failure without overwriting browser records.

No Supabase project or account was provisioned. The provided SQL schema and RLS policies have not been executed or verified against a live PostgreSQL/Supabase instance. Mocked responses verify client behavior; they do not prove server authorization. Follow [CLOUD_SETUP.md](CLOUD_SETUP.md) to create the owner account, apply SQL, connect, and verify anonymous/non-owner denial and real cross-browser restoration. The GitHub Pages website has not been updated by this task.

## Physical iPhone checks remain

No physical iPhone was connected. The Shortcut was not installed or run. See the complete [README checklist](README.md#physical-iphone-checklist--still-required).

The following are unverified: Back Tap timing and permissions; whether each UPI app allows the success screen to be captured; on-device OCR accuracy; actual iOS Shortcuts action labels, variable wiring, and regex behavior; default-browser handoff and browser reuse; Safari/VoiceOver behavior, the iOS keyboard and safe areas; JSON download/upload through Files; and browser versus Home Screen storage sharing. Mobile-width Chromium emulation is not an iOS Safari test. HTTPS hosting is documented but has not been deployed or device-tested.
