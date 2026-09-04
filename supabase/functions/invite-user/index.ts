import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const productionOrigin = 'https://app-treino-robur.vercel.app';
const allowedOrigins = new Set(['http://localhost:3000', productionOrigin]);
const json = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type' },
});

Deno.serve(async request => {
  const requestOrigin = request.headers.get('origin') ?? productionOrigin;
  if (!allowedOrigins.has(requestOrigin)) return json({ error: 'Origin not allowed' }, 403, productionOrigin);
  if (request.method === 'OPTIONS') return new Response('ok', { headers: { 'access-control-allow-origin': requestOrigin, 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type' } });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, requestOrigin);

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Unauthorized' }, 401, requestOrigin);
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'Server configuration error' }, 500, requestOrigin);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401, requestOrigin);
  const { data: profile } = await admin.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
  if (profile?.role !== 'admin') return json({ error: 'Forbidden' }, 403, requestOrigin);

  let input: { email?: string; role?: string; redirectTo?: string };
  try { input = await request.json(); } catch { return json({ error: 'Invalid body' }, 400, requestOrigin); }
  const email = input.email?.trim().toLowerCase() ?? '';
  const role = input.role === 'viewer' ? 'viewer' : input.role === 'member' ? 'member' : '';
  const redirectOrigin = (() => { try { return new URL(input.redirectTo ?? '').origin; } catch { return ''; } })();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !role || !allowedOrigins.has(redirectOrigin)) {
    return json({ error: 'Invalid invitation' }, 400, requestOrigin);
  }
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: invite, error: inviteError } = await admin.from('invites').upsert({
    email, role, invited_by: authData.user.id, expires_at: expiresAt, accepted_at: null,
  }, { onConflict: 'email' }).select('id,email,expires_at').single();
  if (inviteError) return json({ error: 'Unable to create invitation' }, 400, requestOrigin);
  const { error: sendError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: input.redirectTo, data: { invited_by: authData.user.id } });
  if (sendError) {
    const { error: resendError } = await admin.auth.resend({ type: 'signup', email, options: { emailRedirectTo: input.redirectTo } });
    if (resendError) return json({ error: 'Unable to send invitation' }, 400, requestOrigin);
  }
  return json({ invite }, 200, requestOrigin);
});
