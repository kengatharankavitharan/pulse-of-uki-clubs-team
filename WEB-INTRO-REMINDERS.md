# Web Intro reminders
The Vercel production cron reads tomorrow’s published Tech X Web Intro sessions from the same Supabase project as the website. It queues separate messages with Resend for 19:00 Asia/Colombo the previous day. It never sends from a personal Gmail account.

## Team setup
1. Verify an authorized sending domain at https://resend.com/domains and create a sending-only key for that domain.
2. In Vercel production environment variables keep the existing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Add CRON_SECRET (random, at least 32 characters) and WEB_INTRO_ROSTER (one-line JSON as below). Set WEB_INTRO_MODE to preview. Never prefix these settings with VITE_ or commit real recipient addresses.
3. Deploy to production. From Vercel Cron Jobs, run /api/web-intro-reminders in preview mode. Review counts in function logs against the calendar. Preview does not contact Resend. Check exact presenter names and add only verified aliases. Unmatched or empty names are skipped. Duplicate names invalidate the roster.
4. For delivery set REMINDER_FROM to the verified sender address alone, RESEND_API_KEY to the private key and WEB_INTRO_MODE to send. Redeploy. Verify scheduled delivery in Resend. To stop new emails set mode to off and redeploy. Cancel any already queued reminders in Resend.

Example WEB_INTRO_ROSTER with fictional data

```json
[{"name":"Student One","email":"one@example.org","aliases":["One Student"]}]
```

Vercel checks at 12:00 UTC (17:30 Sri Lanka, with up to an hour of scheduling variation on Hobby). Resend schedules the message for 13:30 UTC. Later edits or cancellations require manually cancelling the queued email in Resend. The job skips late delivery and uses a session/date idempotency key on retries. Check failed and unmatched counts. An accepted request does not guarantee inbox delivery.
