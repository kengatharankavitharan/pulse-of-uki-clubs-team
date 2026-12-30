# Pulse of Uki Club's
React + Vite with a Supabase Auth/Postgres backend. Demo mode is enabled only when the database configuration is absent. Demo dates are relative to the day of viewing. Sessions in production are stored as Sri Lankan local dates and times.

## Run
Use Node 22.12+ and run npm ci, then npm run dev. For a production build run npm run build.

## Connect Supabase
1. Create a Supabase project. Execute supabase/schema.sql once in a new database using the SQL Editor. The migration creates activities, sessions, staff roles, sheet source settings, policies and import functions.
2. In Authentication disable public signups. Create staff accounts using the administrator console and provide login credentials through your usual private channel.
3. Bootstrap the first Council member using the SQL editor:
   INSERT INTO public.council_members(person) SELECT id FROM auth.users WHERE email = 'your-council-email';
4. Copy .env.example to .env.local. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the project URL and public publishable/anon key. Never use the service-role key here.
5. Restart the development server or rebuild. Staff sign in through Manage. Council assigns existing staff accounts to one or more clubs. A club manager sees only assigned clubs in Manage.

## Club presidents and Google Sheets
Deploy `supabase/functions/provision-club-staff` as the `provision-club-staff` Edge Function. It verifies the signed-in user and the Student Council role before creating a new staff account. For projects using current JWT signing keys, configure this function to use its in-function token verification.

Student Council can select a club in Manage > Club Presidents, then assign an existing account or create a president login. A president connects a student-viewable schedule tab from Manage > Connect Google Sheet. Scan the tab, confirm the date and time columns or defaults, and connect it to the calendar. The public website refreshes connected schedules automatically.

Orators, Web Intro and Tech Talk schedules are managed in the website. Apply the numbered SQL migrations after the base schema for Orators session roles and public calendar details.

## Tech Talk setup

1. Apply [the Tech Talk migration](supabase/migrations/20261219063311_native_tech_talk.sql) to the Supabase project used by the calendar.
2. Sign in as a Tech X president or Student Council member. Open **Manage → Tech X → Tech Talk → Import previous schedule**, choose the private Tech Talk JSON export, check the counts, then select **Import schedule**. Use a preview deployment for this step before switching production. An import matches existing numbered sessions and skips sessions that already have managed presenters.
3. Check the upcoming schedule and calendar, then select **Session Reports** and open a previous month to verify outcomes. Tech Talk reads its schedule from Supabase.
4. Add or edit sessions under **Schedule**. Set a presenter's outcome to **Re-presentation** to add them to the queue. Assign a new topic in **Re-Presentations**, add a date and time, and publish to display it on the calendar. Finished sessions appear in **Session Reports**.

The previous schedule export carries the existing 1:00–2:00 PM default for regular sessions and keeps undated re-presentations in the staff queue. Keep the export outside the public repository.

## Vercel
Import the project folder into Vercel as a Vite project. Build command npm run build, output dist. Configure the two VITE_ environment variables before building. Add the production origin to Supabase Auth site settings. Share the production URL with students. Hash routes support direct links and page refreshes without extra server rewrites.

## Orators auto-sync

1. A Supabase admin runs [004_orators_tracker_sync.sql](supabase/migrations/004_orators_tracker_sync.sql) once after the existing Orators editor and public roles migrations. Use the same project as the calendar.
2. Sign in with your own Orators manager account. Open Manage → Orators → Import tracker → Auto-sync. Paste the Google Sheets URL, choose Connect tracker and generate the private script.
3. Copy the script into a new **private standalone** project at https://script.google.com/. Do not share it or put it in Git. It contains a write key scoped to this Orators connection. Keep the tracker private.
4. In the standalone project, enable Show appsscript.json manifest file in editor under Project Settings. Use Copy read-only manifest on the setup page, replace appsscript.json and save. This enables the advanced Sheets service and requests read-only access to spreadsheets, external requests and trigger management. If you use a custom Cloud project, enable the Sheets API there too. Cancel any request for spreadsheet edits or deletion.
5. Check dates, names and roles first. Running installOrators immediately publishes all matching sessions, including previous dates, and schedules checks every five minutes. Review Google's permission prompt before authorizing. No web app deployment is needed.
6. Check Last sync in Auto-sync and inspect the calendar or Session Reports. Open calendars refresh every minute. For errors see Apps Script → Executions. A failed batch leaves the previous schedule intact. Google quotas and trigger delays can affect timing.

The template uses tabs Orator S-01 through Orator S-25. Keep session numbers fixed. B3 holds the theme, E3 the date, B4 the word and E4 the start time in Sri Lankan local time. Use DD-MMM-YYYY and HH:mm. Keep Student Name and Session Role or Planned Role in B8 and C8 with students in rows 9–28. The roster excludes attendance, substitutes, completion and remarks.

Import tracker remains a one-time snapshot. Auto-sync creates sessions and updates changed tracker rows by number. The first run can replace existing themes, dates, starts, words and roles. Venue, end time and status stay under staff control. Cancelled and unpublished sessions are skipped. Removing a tab does not delete sessions. To stop, disconnect in Auto-sync and delete the trigger in Apps Script. Replacing a connection rotates its private key. The connection stops working if its creator loses Orators access.

Run the tests with `node --test tests/*.mjs`.
