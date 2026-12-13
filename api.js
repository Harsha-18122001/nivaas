// Small Supabase client over its REST API.
const online = !!(CONFIG.url && CONFIG.key);

async function request(path, {method='GET', body, token, headers} = {}) {
  const res = await fetch(CONFIG.url.replace(/\/$/,'') + path, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
    headers: {apikey: CONFIG.key, 'Content-Type':'application/json', ...(token && {Authorization:'Bearer '+token}), ...headers}
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// Anonymous sign-in: each install gets its own identity, so it can delete only its own listings.
async function session() {
  let s = JSON.parse(localStorage.getItem('session') || 'null');
  if (s && s.expires_at * 1000 > Date.now() + 60000) return s;
  // A failed refresh throws: signing up again would lose ownership of earlier listings.
  s = s ? await request('/auth/v1/token?grant_type=refresh_token', {method:'POST', body:{refresh_token:s.refresh_token}})
        : await request('/auth/v1/signup', {method:'POST', body:{}});
  localStorage.setItem('session', JSON.stringify(s));
  return s;
}
const userId = () => JSON.parse(localStorage.getItem('session') || 'null')?.user?.id;

const api = {
  list: () => request('/rest/v1/listings?select=*&order=created_at.desc&limit=100'),
  async add(listing) {
    const s = await session();
    const rows = await request('/rest/v1/listings', {method:'POST', body:listing, token:s.access_token, headers:{Prefer:'return=representation'}});
    return rows[0];
  },
  async remove(id) {
    const s = await session();
    const rows = await request('/rest/v1/listings?id=eq.' + encodeURIComponent(id), {method:'DELETE', token:s.access_token, headers:{Prefer:'return=representation'}});
    if (!rows.length) throw new Error('Not your listing');
  }
};
