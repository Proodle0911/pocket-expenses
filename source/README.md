# Pocket — personal iPhone expenses

A Vite + React + TypeScript app with browser storage and optional private Supabase cloud storage with owner sign-in. Apple Shortcuts captures the payment screen and runs OCR locally; the browser receives only an amount. The app records who was present, without calculating debts. It requires no paid speech API or Apple Developer membership.

**New: private cloud, voice entry, and common choices.** Follow [CLOUD_SETUP.md](CLOUD_SETUP.md) to activate the Supabase database and update your existing GitHub Pages website. The code and database schema are ready locally; no Supabase project has been created or connected, and the hosted website has not been updated by this task. Food, Travel, Shopping, and Others are one-tap purpose choices. The nine requested contacts are added once without replacing existing names. Speak description uses browser speech recognition when available, with iPhone keyboard dictation as a fallback.

## Start on Windows

Install a supported Node.js LTS release (Node 22.12+ or Node 24 LTS), then in PowerShell:

```powershell
cd "C:\Users\prana\Documents\Codex\2026-12-06\files-pasted-by-the-user-build\outputs\expense-tracker"
npm ci
npm run dev
```

Open the Local URL printed by Vite, normally `http://localhost:5173/`. Try `http://localhost:5173/#amount=1250.50`. The amount is prefilled, the fragment disappears, and nothing is saved until you complete the form and press **Save expense**.

For an iPhone on the same Wi-Fi, use Vite's Network URL (your PC's LAN IP), allow Node through Windows Firewall on your private network if needed, and keep the PC running. `localhost` on the iPhone means the iPhone, not your Windows PC. LAN HTTP is for development; use static HTTPS hosting for daily use.

```powershell
npm run build
npm run preview
npm test
npx playwright install chromium
npm run test:e2e
```

`dist/` is the production output. Preview serves the compiled app; it is not a production server. `npm ci` uses the included dependency lockfile. Browser tests start their own local server on port 4173. Test results and physical-device limits are in [VERIFICATION.md](VERIFICATION.md).

## App behavior and storage

- **New expense:** editable INR amount, required purpose, saved people or **Just me**, optional one-time guests, and editable local date/time. Just me clears all participants; choosing a participant clears Just me. Money is stored as integer paise, not floating-point rupees. Amount range: ₹0.01–₹99,99,99,999.99.
- **People:** add/edit/remove up to 10 saved names, up to 40 characters per name. No Contacts permission. Each expense stores a snapshot of names; a rename/removal does not rewrite previous expenses. Guests occupy no saved slot. Maximum 50 participants per expense.
- **History:** newest payment date first; search purpose or participant. Edit/delete entries; deleting requires confirmation. Save or discard the current draft before editing another expense.
- **Captures:** amount-only fragments are read on initial load and `hashchange`, strictly validated, then removed with `history.replaceState`. Invalid or absent amounts support manual entry. A new capture prompts before replacing an unsaved draft, even across a page reload. Keeping the draft ignores that capture. Launch time means when the browser receives the link, not the banking transaction timestamp; only the amount is passed, so the exact screenshot time is unavailable. The editable date defaults to that browser launch time.
- **Persistence:** `localStorage` contains one versioned data object (`pocket.data.v1`) and a separate draft (`pocket.draft.v1`). A storage failure is surfaced instead of claiming an expense was saved. Corrupt saved data is protected from overwrite and can be downloaded as a recovery file in Backup. Other open tabs observe saved-data changes; avoid simultaneous edits in multiple tabs because localStorage has no transactional concurrency.
- **Backups:** download JSON through **Backup → Download JSON**. Keep backups in Files or another destination you choose. Import previews counts and requires **Merge backup**. Imports are validated before writing, bounded to 10 MB and 10,000 expenses, and merged by stable record ID. Importing the same file again adds no duplicate expenses. For conflicting IDs the current version wins, including edits and saved names. Deleted records can return if you restore an old backup; there are no deletion tombstones. New imported saved names fill available slots, while extra names stay attached to their historical expenses. To move data, export in the old browser and import in the new one.

Browser data is local to its origin and browser profile. Clearing website data, private browsing, device loss, or browser eviction can remove it. Use a regular browser window and export regularly. Optional cloud storage uploads saved expenses and people to your configured Supabase database while signed in; drafts, screenshots, full OCR text, and audio are not included. The browser's speech service may process audio online when you choose voice recognition. There is no analytics, external font, or app-specific encryption layer. The static host serves assets but receives no expense database, screenshot, or OCR text. The fragment is not sent in the HTTP request; extensions/browser history or anyone using this browser/device may still see local information. Exported JSON contains your expense details: store it accordingly. Cloud sync is not a historical backup; keep independent JSON exports.

Use the browser opened by **Open URLs** in the Shortcut consistently. A Home Screen web app can have separate local data from Safari or another browser. This project does not install a PWA or offline cache; bookmarking is fine, but move data using JSON if changing browser contexts. A newly loaded page needs a network connection to fetch its assets. Once loaded, saves use local storage.

## Optional free static HTTPS hosting — no deployment performed

GitHub Pages offers free static hosting for a public repository on GitHub Free, with HTTPS on the supplied `github.io` domain. You do not need a custom domain, backend, or Apple Developer membership. See [GitHub Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [HTTPS settings](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

When you choose to publish:

1. Run `npm run build`.
2. Create a public repository, for example `pocket-expenses`.
3. Upload **the contents of `dist/`** (not the folder around them) to the repository root: `index.html` and `assets/`. Include an empty `.nojekyll` file in that root. Do not upload backups or personal browser data.
4. In repository **Settings → Pages → Build and deployment**, select **Deploy from a branch**, `main`, `/ (root)`, then Save.
5. Wait for the Pages deployment to complete. Open the URL shown in Settings, normally `https://YOUR-NAME.github.io/pocket-expenses/`. Enable **Enforce HTTPS** if it is not already enforced.
6. Check that this URL loads on the iPhone and `/#amount=1250.50` prefills the form. Use that exact base URL, including the trailing slash and repository subpath, in the Shortcut below.
7. On updates, rebuild and replace the published files, including the new assets. Changing the hostname/origin creates a separate browser storage area; export before migrating.

The Vite config uses relative asset URLs (`base: './'`), so uploading the built folder works under a repository subpath. Source reference: [Vite static deployment](https://vite.dev/guide/static-deploy.html). These steps publish static application code only. This workspace has not been deployed.

## iPhone Shortcut — manual setup

No importable Shortcut was created, installed, or tested. Build the following in Apple's **Shortcuts** app on the iPhone. Action names and menu placement may vary slightly with iOS or language. Everything before **Open URLs** is an on-device screenshot/text/list operation; do not add a cloud OCR, AI, upload, or **Get Contents of URL** action.

Create a shortcut named **Pocket expense**. Replace `https://YOUR-NAME.github.io/pocket-expenses/` below with your actual HTTPS app URL. It must not contain a query or fragment.

### Wiring variables

For every field marked as a variable, tap the field, choose **Select Variable**, and select the output token under the named action. Do not type the variable name as plain text. For named variables, select them from the variable picker. For each **Set Variable** or **Add to Variable**, explicitly set its input token as specified rather than trusting the immediately previous action. [Apple's variable guide](https://support.apple.com/guide/shortcuts/use-variables-apdd02c2780c/ios) explains output tokens.

### Exact action order

1. **Take Screenshot** — this must be the **first action**, above comments, URLs, prompts, or other actions. No Save to Photos action is needed.
2. **Extract Text from Image** — set **Image** to the **Screenshot** output of action 1. Pass the screenshot directly, not a photo library selection or clipboard item.
3. **Match Text** — set **Text** to **Text from Image** from action 2. Paste this single-line regular expression into **Pattern**:

   ```regex
   (?i)(?:₹|INR\b|Rs\b\.?)\s*((?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?![\d,]|\.\d)
   ```

   This extends the requested pattern with grouping validation and a boundary so it cannot silently truncate a longer decimal or malformed comma group. It matches **only currency-labelled amounts**, never bare transaction numbers. Rename the output token to **CurrencyMatches** for clarity if desired.
4. **List** — remove all default rows to create an empty list.
5. **Set Variable** — name: **Candidates**; input: the empty **List** from action 4.
6. **Repeat with Each** — input: **CurrencyMatches** (action 3, not the empty List). Put actions 6a–6e *inside* this repeat:
   - **6a. Get Group from Matched Text** — group: **1**; matched text: **Repeat Item**. Some versions display this as “Get Group at Index 1 in Repeat Item.” This extracts the digits captured in parentheses, not the full match with ₹/INR/Rs.
   - **6b. Replace Text** — find: `,`; replace with: **empty**; input: **Group** from 6a; **Regular Expression off**. This creates an ungrouped decimal string; do not use locale-sensitive number formatting.
   - **6c. Set Variable** — name: **Normalized**; input: **Updated Text** from 6b.
   - **6d. Match Text** — input: **Normalized**; pattern:

     ```regex
     ^(?=0*[1-9]|0+\.\d*[1-9])\d{1,9}(?:\.\d{1,2})?$
     ```

     This admits positive amounts within the app's nine-digit rupee limit and rejects zero. Leading zeroes within that digit limit are harmless.
   - **6e. If** — condition: the **Matches** output from 6d **has any value**. Inside this If, add **Add to Variable**, variable: **Candidates**, input: **Normalized**. Otherwise: empty. **End If**.
   - **End Repeat**.
7. **Count** — count **Items** in **Candidates**, not characters in the OCR output.
8. **If** — input: **Count** from action 7; comparison: **is**; value: **0**. Inside:
   - **URL** — `https://YOUR-NAME.github.io/pocket-expenses/` (no fragment).
   - **Open URLs** — input: that **URL** token.
   - **Stop This Shortcut** (called **Stop and Output** in some versions; leave output empty).
   - Otherwise: empty. **End If**.
9. **If** — input: **Count** from action 7; comparison: **is**; value: **1**.
   - Inside: **Get Item from List** — **First Item** of **Candidates**; then **Set Variable** named **Chosen**, input: that **Item from List**.
   - Inside **Otherwise**, add **Choose from Menu**, prompt: `More than one amount found. Which payment?`, with two menu items:
     - **Pick a detected amount:** **Choose from List** — list: **Candidates**; prompt: `Choose the amount you paid`; **Select Multiple off**, **Select All Initially off** if shown. Then **Set Variable** **Chosen**, input: **Chosen Item** from this Choose from List action.
     - **Enter manually in Pocket:** **URL** with your plain base app URL; **Open URLs** with that URL output; **Stop This Shortcut** (empty output). The browser shows a manual form or offers to keep an existing draft.
   - **End Menu**, then **End If**.
10. **Match Text** — input: **Chosen**; pattern: `\.`.
11. **If** — action 10's **Matches** **does not have any value**:
    - **Text** — insert the variable token **Chosen** followed immediately by literal `.00` (for example `850.00`).
    - **Set Variable** **Chosen** to that **Text** output.
    - Otherwise: empty. **End If**.
12. **Match Text** — input: **Chosen**; pattern: `\.\d$`.
13. **If** — action 12's **Matches** **has any value**:
    - **Text** — variable token **Chosen** immediately followed by literal `0` (for example `1250.50`).
    - **Set Variable** **Chosen** to that **Text** output.
    - Otherwise: empty. **End If**.
14. **Text** — type the literal base URL followed by `#amount=`, then insert the **Chosen** variable token, with no spaces or newlines:

    ```text
    https://YOUR-NAME.github.io/pocket-expenses/#amount=[Chosen variable token]
    ```

15. **URL** — set its field to the **Text** output from action 14.
16. **Open URLs** — input: **URL** from action 15.

Do not substitute **Get Numbers from Input**, choose a maximum, or match unlabeled digits. Repeated appearances of the same amount can produce multiple candidates; this deliberately takes the choice branch rather than guessing. Canceling the picker stops the shortcut without creating an expense. If the screenshot action or OCR itself errors, iOS may stop the shortcut: open Pocket directly and enter the amount manually.

Examples: `₹850` → `850.00`; `₹1,250.50` → `1250.50`; `INR 2,000` → `2000.00`; `Rs. 1,00,000.50` → `100000.50`. OCR text and screenshot remain within the Shortcut; only `Chosen` is included in the fragment. The app validates the value again and asks you to confirm it.

### Assign Double Tap

On the iPhone: **Settings → Accessibility → Touch → Back Tap → Double Tap**. Scroll to **Shortcuts**, choose **Pocket expense**, then go back to apply. [Apple's Back Tap guide](https://support.apple.com/guide/shortcuts/run-shortcuts-by-tapping-the-back-of-your-iphone-apd897693606/ios) documents this path. [Apple's compatibility notes](https://support.apple.com/en-gb/111772) describe iPhone 8 or later and iOS 14 or later; update iOS and verify the setting exists on your device.

Test permissions once with a harmless test image/screen. Keep the payment confirmation visible, double-tap the back, and wait for the amount form. Do not switch apps before the screenshot. First-run permission UI, device timing, your phone case, or payment-app capture restrictions may affect the result; verify on the actual phone and UPI app.

## Physical iPhone checklist — still required

- [ ] Build the manual Shortcut and check that **Take Screenshot is action 1**, wired directly into OCR.
- [ ] Verify Back Tap captures the success screen of **each** UPI app you use (Google Pay/PhonePe/Paytm); check for black/redacted captures and first-run prompts. A browser test cannot prove this.
- [ ] On-device OCR: test ₹850, ₹1,250.50, INR 2,000, Rs. 1,00,000.50. Verify the app's prefill equals the paid amount, including paise.
- [ ] Multiple labelled amounts show a picker/manual option; no labelled amount opens manual entry; transaction IDs alone are ignored. Zero and malformed decimal candidates are rejected.
- [ ] Confirm screenshot/full OCR/UPI IDs are not present in the URL, clipboard, outgoing requests, or any upload action. Inspect the Shortcut itself.
- [ ] Verify the browser opened by Open URLs, date/time, keyboard, safe area, tap targets, scrolling, and Save button reach on your iPhone. Test VoiceOver and large text if you use them.
- [ ] Save Dinner for two saved people, try Just me, and add a guest. Reload and reopen from Back Tap; history persists in the same browser.
- [ ] Start a draft, trigger another capture: test both Keep current draft and Replace draft. Confirm replacing uses the newer launch time and never automatically saves.
- [ ] Rename/remove a saved person; older expenses still show original names. Search, edit, and delete an expense.
- [ ] Export JSON to Files, import into another browser context, then import twice and confirm no duplicates. Keep a backup before clearing browser data.
- [ ] If bookmarking on Home Screen, check whether it shares the browser's data; use JSON when it does not. Test opening from Shortcuts again after this.

The Windows build and browser tests do not verify these device-only behaviors.
