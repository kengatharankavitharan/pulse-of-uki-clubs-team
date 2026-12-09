import {createClient} from "npm:@supabase/supabase-js@2";

const clubs = ["tech", "orators", "story", "wellness"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const respond = (status: number, data: Record<string, unknown>) =>
  Response.json(data, {status, headers: {...cors, "Cache-Control": "no-store"}});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
  if (request.method !== "POST") return respond(405, {error: "Use POST."});

  const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return respond(401, {error: "Sign in again."});
  const url = Deno.env.get("SUPABASE_URL")!;
  const staff = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: {headers: {Authorization: "Bearer " + token}},
    auth: {persistSession: false},
  });
  const {data: account, error: authError} = await staff.auth.getUser(token);
  if (authError || !account.user) return respond(401, {error: "Sign in again."});
  const role = await staff.rpc("is_council");
  if (role.error || role.data !== true) return respond(403, {error: "Student Council access required."});

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body?.password;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const club = body?.club;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || password.length < 8 || password.length > 128 ||
      !name || name.length > 100 || !clubs.includes(club)) {
    return respond(400, {error: "Enter the president name, email, password, and club."});
  }

  const directory = await staff.rpc("staff_directory");
  if (directory.error) return respond(500, {error: "Could not check staff accounts."});
  const existing = directory.data.find((row: {email: string | null}) => row.email?.toLowerCase() === email);
  if (existing) return respond(409, {error: "This email already has an account. Use Grant access for that account."});

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth: {persistSession: false}});
  const created = await admin.auth.admin.createUser({email, password, email_confirm: true, user_metadata: {display_name: name}});
  if (created.error || !created.data.user) return respond(400, {error: "Could not create the account. Check the email and password requirements."});

  const person = created.data.user.id;
  const assignment = await staff.from("club_managers").insert({person, club});
  if (assignment.error) {
    const rollback = await admin.auth.admin.deleteUser(person);
    if (rollback.error) return respond(500, {error: "Account created without club access. Use Grant access for that email."});
    return respond(403, {error: "Could not grant club access. Check your Council permissions."});
  }
  return respond(201, {created: true});
});
