# Ranveer's Personal tracker

A private INR expense tracker for one person using a laptop and phone. React, Vite, TypeScript, Tailwind CSS, Supabase, React Router, Recharts and Lucide. Recurring payments use explicit confirmation. Goal allocations and withdrawals do not change transaction totals.

## Local setup on Windows

Install Node.js 22.12 or newer. In the VS Code PowerShell terminal run these commands individually.

```powershell
npm install
```

Create a .env.local file in the project root and set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your Supabase project URL and publishable key. Run npm run dev to start Vite. Restart it after changing environment variables. Keep the service role key out of this project.

## Supabase setup

1. Create one Supabase Free project. Save your database password in your password manager.
2. Under Authentication settings disable new user signup, anonymous sign-in and every unused provider. Keep email/password authentication.
3. In Authentication → Users manually add your own email/password account and confirm it. Prefer the email registered as your Supabase project-team member for default recovery delivery.
4. Run supabase/migrations/001_ledger.sql, 002_operations.sql and 003_sync.sql in that order in the SQL editor.
5. Copy the Auth user's UUID. In the SQL editor run the following with your UUID in place of the placeholder.

```sql
select public.seed_owner('YOUR-AUTH-USER-UUID'::uuid);
```

6. Under Authentication URL configuration set Site URL to your eventual Vercel HTTPS URL. Allow http://localhost:5173/recover and your exact production /recover URL. Avoid wildcard production callback URLs.
7. Put Project URL and publishable key in .env.local. Sign in. There is no registration screen. Test that a direct Auth signup request is also rejected.

The singleton preferences row is the owner allowlist. Only the operator can insert it. All financial tables reference it and have ownership RLS. A second Auth identity cannot provision itself. Migrations require operator database access and are never executed in the browser.

## Everyday operation

Transactions are income or expense entries with positive integer paise amounts. A selected month's surplus and savings equal income minus expenses. This measures monthly cash flow. Record credit-card purchases once and omit internal movements such as paying the card balance to avoid double-counting.

Set budgets separately for each month. Warnings begin at 80%. Goal contributions allocate existing savings, and withdrawals release allocations. Mark a due recurring bill paid to create its expense. The atomic database function locks the rule, checks the expected due date and creates a unique receipt. A deleted expense retains its receipt. Repeated overdue dates can be confirmed individually. Paused rules preserve their next due date.

The app refreshes after writes, on focus/reconnect and once a minute in the foreground. Financial data is held in memory and is fetched from Supabase after every reload. Offline entry is disabled. Both devices use the same owner login.

## Password recovery

Use Forgot password or Settings → Send password recovery email. Open the allowlisted /recover link and choose a new password. Supabase's default sender currently targets project-team addresses with strict rate limits and best-effort delivery. Test this before relying on it.

If mail fails, sign in to the Supabase dashboard using your independently secured project-owner account. Use the Auth user's password recovery facilities or the operator-only Auth admin API from a trusted local environment to update that same user's password. Use the existing UUID to preserve record ownership. Keep any operator credentials local and remove them when finished. Never paste passwords or secret keys into chat. A custom SMTP service is optional only if you can independently verify a free sender configuration.

## Backup and recovery

Settings exports a complete JSON snapshot without tokens or ownership IDs. Keep an encrypted offline weekly copy. CSV exports transaction IDs and dictionary IDs, and works as an import template for this workspace. Text starting with spreadsheet formulas is prefixed with an apostrophe. Exported text beginning with an apostrophe is also escaped. CSV import reverses one escape prefix.

Import displays a preview and requires confirmation. Exact transaction IDs are skipped. Conflicting IDs abort the database batch. JSON restoration requires an empty financial workspace and validates database constraints in one transaction. To test restoration safely, use a separate local Supabase database with a provisioned owner. Backups under 5 MiB can be restored in the interface. Use database dumps for larger archives.

Reset requires a confirmation dialog and typing RESET. It clears transactions, budgets, goals, contributions, recurring rules and payment receipts. Dictionaries and preferences remain. You can then restore a full JSON backup into that empty financial workspace. Full project closure is performed manually in Supabase after exporting data.

## Verify

```powershell
npm run typecheck
npm run lint
npm test
npm run test:db
npm run test:browser
npm run build
```

SQL security and concurrent writes need a real PostgreSQL/Supabase test environment.

## GitHub and Vercel

Create a GitHub repository. Commit the project files and lockfile, checking that .env.local is excluded. Push through VS Code Source Control or Git. Connect the repository to Vercel Hobby, choose Vite, use npm run build and output directory dist. Set the two VITE_SUPABASE_* environment variables to public values. Use the free vercel.app subdomain. Set the Supabase URLs before testing recovery. Preview deployments should use local/test data or remain unconfigured.

Verify sign-in, CRUD, reload persistence, password recovery, duplicate recurring confirmation, JSON restore, and a phone-to-laptop edit. Check mobile layout on a physical device. Keep migrations backward compatible before deploying future client changes.

## Installation

On Android Chrome use the browser's Install app menu. On iPhone Safari use Share → Add to Home Screen. On supported desktop browsers use the address-bar install action. Installation requires HTTPS in production. The service worker caches static assets, with an offline app-shell message. It excludes authenticated API caching. Close and reopen after an update if prompted by the browser.

## Free usage

Use one Supabase Free project, Vercel Hobby and GitHub Free. Keep paid add-ons disabled and use the free subdomain. No scheduler or separate backend server is required. Review dashboards monthly.

Supabase publishes 500 MB database, 5 GB egress and 50,000 monthly active users on Free, with inactivity pausing. Vercel Hobby is for personal noncommercial use and publishes 100 GB fast transfer. Provider limits can change. Review the official pages before deployment.

- [Supabase pricing](https://supabase.com/pricing)
- [Supabase default SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups)
- [Vercel Hobby limits](https://vercel.com/docs/plans/hobby)

There is no guaranteed free-tier availability. Resume a paused project through the dashboard. Keep personal backups and maintain independent access to your provider accounts.
