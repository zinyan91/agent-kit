---
trigger: always_on
description: Production data, secrets and release checks.
---

# Data safety
- Create backup-YYYYMMDD-HHMM before major data changes. Preserve existing tables, columns and data in migrations. Back up data and ask before deleting. Reconcile row counts and every field.
- Supabase public requires appropriate GRANTs (see postgres) and RLS. Paginate or aggregate in SQL for the PostgREST 1000-row limit. Access secret tables only with server-side service-role credentials.
- Keep secrets out of code, tests, git and hardcoded defaults. Throw “Chưa cấu hình biến môi trường X” for missing variables. Match names across code, .env.local and target before deployment. Re-enter quoted Vercel values without stray quotes. Never read NEXT_PUBLIC_* on the server. Remove raw fields before masking.
- Pass npm run build before pushing (npm run check if build is absent). Never bypass hooks. Verify the deployed version in production independently of push status.
