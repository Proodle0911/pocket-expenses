# Pocket expenses

A personal iPhone expense tracker. Use Apple Shortcuts to capture a payment amount, then record its purpose and who was present.

Open [Pocket](https://proodle0911.github.io/pocket-expenses/).

- One-tap purposes: Food, Travel, Shopping, Others.
- Voice-to-text description, with keyboard dictation guidance where browser recognition is unavailable.
- Nine common contacts, editable saved people, guests, and Just me.
- Searchable expense history, edit/delete, browser persistence, and JSON backup/restore.
- Optional private Supabase database with owner sign-in, automatic uploads, explicit cloud restore/merge, and revision conflict detection.

Cloud storage requires your own Supabase project and SQL setup. Follow [CLOUD_SETUP.md](CLOUD_SETUP.md). Until configured and signed in, records stay in this browser. Live database policies and iPhone voice recognition must be verified after setup. Keep independent JSON backups.

The repository root contains the built website used by GitHub Pages. The editable Vite/React/TypeScript project is in [source/](source/).

To develop after cloning, open PowerShell in this repository:

```powershell
cd source
npm ci
npm run dev
```

To check the project:

```powershell
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

For a future deployment, copy the contents of `source/dist/` into the repository root, including the new assets, then commit and push. Keep the existing Pages setting: `main`, `/ (root)`.

