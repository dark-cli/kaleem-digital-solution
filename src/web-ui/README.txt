The clinic app's look, copied AS THEY ARE from clinic_MIP/web/src (2026-12-22): next.css, fonts.css, fonts/ (byte for
byte), lib/utils.js and the shadcn parts in ui/. Copy them again from there when they change; never edit them here.
Only i18n.js is this site's own (the parts' `@/i18n`). `@/` points here (astro.config.mjs, tsconfig.json).
ui/input-group.jsx is shadcn's own (new-york-v4, 2026-12-24), not in the clinic app yet: its imports ours, no Textarea.
