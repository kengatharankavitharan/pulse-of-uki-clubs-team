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

Orators and Web Intro schedules are managed in the website. Apply the numbered SQL migrations after the base schema for Orators session roles and public calendar details.

## Vercel
Import the project folder into Vercel as a Vite project. Build command npm run build, output dist. Configure the two VITE_ environment variables before building. Add the production origin to Supabase Auth site settings. Share the production URL with students. Hash routes support direct links and page refreshes without extra server rewrites.
