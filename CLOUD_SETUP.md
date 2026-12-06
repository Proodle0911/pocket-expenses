# Activate your private Pocket database

The app includes email/password sign-in and optional automatic Supabase uploads. It still saves a browser copy first. The database has not been provisioned, the SQL has not been run against a live project, and no cloud account is connected yet. Your current GitHub Pages deployment is unchanged until you upload the new build.

## 1. Create your free Supabase project

1. Open [Supabase](https://supabase.com/) and create an account.
2. Create a project named `pocket-expenses` on the Free plan. Choose a region near you and a strong database password. Keep that database password private; the website does not need it.
3. Wait for project setup to finish. Free-plan quotas and project availability rules apply; check [current pricing](https://supabase.com/pricing). No paid speech API or Apple Developer membership is required.

## 2. Create your one owner login

1. In your project's Dashboard, open **Authentication → Users**.
2. Use **Add user → Create new user** if available. Enter your own email and a strong login password; enable **Auto Confirm User** for the account you administer. This login is separate from your Supabase dashboard account.
3. Copy the new user's **User UID/ID**. It looks like `11111111-1111-4111-8111-111111111111`.
4. In Authentication configuration, turn **Allow new users to sign up off**. Keep anonymous sign-ins off. Keep the Email provider/password sign-in enabled. Dashboard grouping can vary; consult [Supabase's access configuration](https://supabase.com/docs/guides/auth/general-configuration).
5. Do not send your password to chat or put it into application source. If you forget it, manage/reset the owner account from your Supabase dashboard. This app intentionally has no public registration or password-recovery workflow.

If your Dashboard offers only invitations instead of direct user creation, finish creating a confirmed password user through Supabase's supported dashboard/admin workflow before proceeding. The app signs in an existing confirmed user; it does not handle invitation links.

## 3. Create and lock the database

1. Open this project's [supabase/schema.sql](source/supabase/schema.sql) file on Windows.
2. Replace `REPLACE-WITH-YOUR-AUTH-USER-UUID` with your actual owner User UID. Keep the single quotation marks around it.
3. In Supabase, open **SQL Editor → New query**.
4. Paste the entire edited SQL file and run it.
5. Confirm the query succeeds. If the placeholder is not replaced or the user does not exist, the transaction fails and must be corrected before you continue.

The script creates:

- `pocket_owner`: a single allowed owner UUID, readable only by that signed-in owner. Browser users cannot change this allowlist.
- `pocket_data`: one versioned JSON snapshot of your validated expense records and people, keyed by owner UUID. Only the allowlisted owner can read/insert/update it through the public API. No anonymous table access is granted.
- A revision trigger: every update increases the revision. The app updates only the revision it last read, preventing silent overwrite when a second device changes the cloud copy.

Both tables have Row Level Security enabled. The publishable key identifies the app; the authenticated user's identity and SQL policies authorize data access. [Supabase security guidance](https://supabase.com/docs/guides/database/secure-data)

The project owner/admin can still manage the database in the Supabase Dashboard. Do not expose administrative keys. A personal website's URL alone is not an access control.

## 4. Update the website on GitHub Pages

Before updating, open your existing Pocket website on the iPhone and use **Backup → Download JSON** to keep an independent copy of your records. Keep the same GitHub Pages hostname and path to retain browser data.

The built website is served from this repository root. The editable project is in `source/`. The original Windows workspace can be rebuilt with:

```powershell
cd "C:\Users\prana\Documents\Codex\2026-12-06\files-pasted-by-the-user-build\outputs\expense-tracker"
npm ci
npm run build
explorer.exe .\dist
```

In your existing `proodle0911/pocket-expenses` repository, choose **Add file → Upload files** and upload the contents of the extracted build or `dist/`: `index.html`, `.nojekyll`, and the entire `assets` folder. Commit the changes. Keep **Settings → Pages → main → / (root)**. Wait for deployment to succeed, then reload [your website](https://proodle0911.github.io/pocket-expenses/). The Shortcut's website address stays the same.

Only static application assets go into GitHub. Do not upload database passwords, login passwords, exported expense backups, or administrative keys. The new contact defaults are part of the application bundle, so these names are visible in the public application code.

## 5. Connect and sign in on the iPhone

1. In Supabase, find the project's HTTPS URL and **publishable API key** in the **Connect** dialog or **Settings → API Keys**. Use the key beginning `sb_publishable_`. See [Supabase's key guide](https://supabase.com/docs/guides/getting-started/api-keys).
2. On the iPhone, open your updated Pocket website, then **Backup → Cloud storage**.
3. Enter the project URL, for example `https://YOUR-PROJECT.supabase.co`.
4. Enter the `sb_publishable_…` key and tap **Connect database**. The app rejects secret keys. No key is bundled by default; these connection settings are saved in this browser.
5. Sign in with the owner email/password you created in step 2.
6. If the cloud database is empty, your current browser records upload automatically. Wait for **Saved in this browser and private cloud** before closing the page.
7. Check Supabase's Table Editor: `pocket_data` should contain your owner row, the JSON data, and a revision number.

Only use the **publishable** key in the website. Do not use a database password, `sb_secret_…`, or legacy `service_role` key. Nothing needs to be sent to the assistant to configure this UI.

## 6. Use cloud storage safely

- Saves, edits, deletions, people changes, and JSON imports update the browser first, then upload automatically after about 600 ms when signed in and the page stays open. Drafts and audio are not uploaded. Browser speech processing may use its own online recognition service.
- The app does not claim cloud success until the database acknowledges the write. If the network fails, the browser copy stays saved; the status shows a failure. Tap **Check cloud** to reconnect/reconcile, or let the browser's online event trigger a check. Keeping the page open until upload completes matters on iPhone.
- When a different cloud copy is found, automatic upload pauses. **Merge with this browser** combines record IDs and keeps the browser version for conflicts. **Replace browser with cloud** loads exactly the remote expenses/people after confirmation. Export JSON before replacing if you need the browser's copy.
- On another device, open the same site, enter the project URL/publishable key, sign in, and choose **Replace browser with cloud**. On an already-open device, use **Check cloud before editing** to load recent changes. There is no background push or real-time subscription.
- A revision conflict pauses uploads rather than overwriting the other device. Check cloud again and choose merge or replace. Merging can bring back deleted records; replace with cloud when you want to mirror cloud deletions.
- Sign-out removes the active cloud session in this browser. The locally saved expenses remain readable on this device, so sign-out is not a device privacy lock. Use your iPhone's device/browser protections.
- Clearing Safari removes local records, session, and connection settings. You can restore by entering the project URL/key again, signing in, and loading the cloud copy. Keep that non-secret project information somewhere accessible.
- Keep periodic JSON exports as a separate backup. Cloud sync mirrors current data and is not a historical backup system.

## 7. Verify access and recovery before relying on it

- [ ] Signed out, an anonymous API request cannot read `pocket_data`.
- [ ] Only the owner configured in `pocket_owner` can read/write it. If you test a second Auth user through the Dashboard, it must have no access. Remove that test user afterward.
- [ ] Save a test expense, wait for the cloud-success status, and verify the row/revision in Supabase.
- [ ] Sign in in a second browser, load cloud data, and verify the expense appears.
- [ ] Export a JSON backup, then test restoration into another browser without clearing your primary browser first.
- [ ] Test a network failure and a stale second-device update. The local expense must remain saved and cloud status must report the failure/conflict.

Browser cloud tests use simulated Supabase responses. Live SQL policies, real authentication, account configuration, and network behavior must be verified against your project after setup.

## Voice and common entries

The form includes **Food**, **Travel**, **Shopping**, and **Others**. Tapping one fills the required purpose field; you can speak or edit a more specific description afterward.

Tap **Speak description** and allow microphone access if offered. Recognized speech replaces the description; it never saves automatically. Recognition uses English (India) by default and depends on your browser and speech service. Pocket does not record or retain audio, but the browser's service may process it online. [SpeechRecognition support and processing](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)

If browser recognition is unsupported or denied, tap the description and use the iPhone keyboard's microphone. Enable it in **Settings → General → Keyboard → Enable Dictation**. Dictation language/availability depends on the keyboard and device. [Apple Dictation instructions](https://support.apple.com/en-euro/guide/iphone/iph2c0651d2/ios)

The nine requested names are added once in available saved-name slots: dhairya, dakshin, swami, shreya, saanvi, pragatti, sanskar, pradnil, michelle. Existing names/expenses are preserved; the 10-person limit remains. Names you later remove do not reappear on reload. Historical expense names stay unchanged.
