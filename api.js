// Small Supabase client over its REST API.
const online = !!(CONFIG.url && CONFIG.key);

async function request(path, {method='GET', body, token, headers} = {}) {
  const res = await fetch(CONFIG.url.replace(/\/$/,'') + path, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
    headers: {apikey: CONFIG.key, 'Content-Type':'application/json', ...(token && {Authorization:'Bearer '+token}), ...headers}
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw Object.assign(new Error(data?.msg || data?.error_description || data?.message || `Request failed (${res.status})`), {status:res.status, code:data?.code});
  return data;
}

const auth = () => JSON.parse(localStorage.getItem('auth') || 'null');
const keep = s => localStorage.setItem('auth', JSON.stringify(s));
const userId = () => auth()?.user?.id;
const userEmail = () => auth()?.user?.email;

// A current login session. Throws if nobody is logged in.
async function session() {
  let s = auth();
  if (s && s.expires_at * 1000 > Date.now() + 60000) return s;
  if (s) {
    try {
      s = await request('/auth/v1/token?grant_type=refresh_token', {method:'POST', body:{refresh_token:s.refresh_token}});
      keep(s); return s;
    } catch (e) {
      if (!(e.status >= 400 && e.status < 500)) throw e; // network trouble: stay logged in
      localStorage.removeItem('auth');
    }
  }
  throw new Error('Please log in again');
}

const api = {
  // Logged-in users also get their own hidden listings.
  async list() {
    const token = auth() ? (await session().catch(() => null))?.access_token : undefined;
    return request('/rest/v1/listings?select=*&order=created_at.desc&limit=100', {token});
  },
  async signUp(email, password) {
    const s = await request('/auth/v1/signup', {method:'POST', body:{email, password}});
    if (!s.access_token) throw new Error('Account created. Confirm it from your email, then log in.');
    keep(s);
  },
  async logIn(email, password) {
    keep(await request('/auth/v1/token?grant_type=password', {method:'POST', body:{email, password}}));
  },
  logOut() {
    const s = auth();
    localStorage.removeItem('auth');
    if (s) request('/auth/v1/logout?scope=local', {method:'POST', token:s.access_token}).catch(() => {});
  },
  async add(listing) {
    const s = await session();
    const rows = await request('/rest/v1/listings', {method:'POST', body:listing, token:s.access_token, headers:{Prefer:'return=representation'}});
    return rows[0];
  },
  async update(id, changes) {
    const s = await session();
    const rows = await request('/rest/v1/listings?id=eq.' + encodeURIComponent(id), {method:'PATCH', body:changes, token:s.access_token, headers:{Prefer:'return=representation'}});
    if (!rows.length) throw new Error('Not your listing');
    return rows[0];
  },
  async remove(id) {
    const s = await session();
    const rows = await request('/rest/v1/listings?id=eq.' + encodeURIComponent(id), {method:'DELETE', token:s.access_token, headers:{Prefer:'return=representation'}});
    if (!rows.length) throw new Error('Not your listing');
  },
  async report(listing_id, reason) {
    const s = await session();
    await request('/rest/v1/reports', {method:'POST', body:{listing_id, reason}, token:s.access_token});
  }
};
