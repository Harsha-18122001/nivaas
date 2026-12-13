const AREAS = ['Gachibowli','Kondapur','Madhapur','Kukatpally','Miyapur','Manikonda','Banjara Hills','Uppal'];
const TYPES = ['Apartment','Villa','Independent house','Plot'];
const $ = s => document.querySelector(s);
const view = $('#view');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('Storage is full'); return false; } };
let mine = load('mine', []), saved = load('saved', []);
const filters = {deal:'rent', q:'', type:'', bhk:'', max:'', sort:'new'};
let remote = online ? load('cache', []) : [];
// Online: shared listings. Offline mode: this device's listings.
const all = () => [...(online ? remote : mine)];
const isMine = p => online ? p.user_id === userId() : mine.includes(p);
const loggedIn = () => !online || !!userId();
let afterLogin = '#/';
let reported = load('reported', []);
async function refresh(){
  if (!online) return;
  try {
    remote = await api.list();
    try { localStorage.setItem('cache', JSON.stringify(remote)); } catch {}
  } catch { toast('Offline: showing earlier listings'); return; }
  const h = location.hash || '#/';
  if (h==='#/') { if ($('#results')) results(); }
  else if (h!=='#/post' && h!=='#/login' && !h.startsWith('#/edit/')) route();
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => n >= 1e7 ? `₹${+(n/1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${+(n/1e5).toFixed(2)} L` : '₹' + n.toLocaleString('en-IN');
const price = p => money(p.price) + (p.deal === 'rent' ? ' /month' : '');
const name = p => `${p.bhk ? p.bhk + ' BHK ' : ''}${p.type} in ${p.area}`;
const options = (list, sel, first) => (first ? `<option value="">${first}</option>` : '') +
  list.map(([v,t]) => `<option value="${v}" ${String(v)===String(sel)?'selected':''}>${t}</option>`).join('');
const same = list => list.map(x => [x, x]);
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.className='show'; clearTimeout(t.timer); t.timer=setTimeout(()=>t.className='',2200); }

function picture(p){
  if (p.photo) return `<img class="pic" src="${esc(p.photo)}" alt="Photo of ${esc(name(p))}">`;
  const hue = [...p.area].reduce((a,c)=>a+c.charCodeAt(0),0) % 360;
  const art = p.type === 'Plot' ? '<path d="M70 120 160 75l90 45-90 30z" fill="#fff" opacity=".85"/>'
    : '<path d="M100 85 160 45l60 40v60H100z" fill="#fff" opacity=".85"/><rect x="148" y="110" width="24" height="35" fill="#555" opacity=".4"/>';
  return `<svg class="pic" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="160" fill="hsl(${hue} 35% 62%)"/>${art}</svg>`;
}
const heart = p => `<button class="heart" data-save="${p.id}" aria-label="${saved.includes(p.id)?'Remove from saved':'Save'}">${saved.includes(p.id)?'♥':'♡'}</button>`;
const card = p => `<article class="card"><a href="#/p/${p.id}">${picture(p)}<div class="body"><div class="price">${price(p)}</div>
  <div>${esc(name(p))}</div><div class="mute">${p.sqft} sq ft · ${esc(p.furnish)}</div></div></a>${heart(p)}</article>`;

function results(){
  const f = filters, q = f.q.trim().toLowerCase();
  let list = all().filter(p => p.deal===f.deal && (!q || name(p).toLowerCase().includes(q)) &&
    (!f.type || p.type===f.type) && (!f.bhk || (f.bhk==='4' ? p.bhk>=4 : p.bhk===+f.bhk)) && (!f.max || p.price<=+f.max));
  if (f.sort==='low') list.sort((a,b)=>a.price-b.price);
  if (f.sort==='high') list.sort((a,b)=>b.price-a.price);
  $('#results').innerHTML = `<p class="count">${list.length} ${list.length===1?'property':'properties'}</p>` +
    (list.map(card).join('') || `<div class="box">${all().some(p=>p.deal===f.deal) ? 'Nothing matches. Try removing a filter.' : 'No listings yet. Tap Post to add the first one.'}</div>`);
}
function search(){
  const budgets = filters.deal==='rent' ? [20000,35000,50000,100000] : [7500000,10000000,20000000,50000000];
  view.innerHTML = `<div class="seg">${[['rent','Rent'],['sale','Buy']].map(([v,t])=>`<button data-deal="${v}" class="${filters.deal===v?'on':''}">${t}</button>`).join('')}</div>
  <input id="q" type="search" placeholder="Search area or property type" value="${esc(filters.q)}">
  <div class="filters">
   <select id="type" aria-label="Property type">${options(same(TYPES),filters.type,'Any type')}</select>
   <select id="bhk" aria-label="Bedrooms">${options([[1,'1 BHK'],[2,'2 BHK'],[3,'3 BHK'],[4,'4+ BHK']],filters.bhk,'Any BHK')}</select>
   <select id="max" aria-label="Budget">${options(budgets.map(b=>[b,'Up to '+money(b)]),filters.max,'Any budget')}</select>
   <select id="sort" aria-label="Sort">${options([['new','Newest'],['low','Price: low to high'],['high','Price: high to low']],filters.sort)}</select>
  </div><div id="results"></div>`;
  for (const id of ['q','type','bhk','max','sort']) $('#'+id).oninput = e => { filters[id]=e.target.value; results(); };
  results();
}
function detail(p){
  const own = isMine(p);
  view.innerHTML = `<article class="card">${picture(p)}<div class="body"><div class="price">${price(p)}</div><div>${esc(name(p))}</div></div>${heart(p)}</article>
  <div class="facts">${[['Area',p.sqft+' sq ft'],['Furnishing',p.furnish],['Rate','₹'+Math.round(p.price/p.sqft).toLocaleString('en-IN')+' / sq ft'],['Bedrooms',p.bhk||'–']].map(([k,v])=>`<div><div class="mute">${k}</div>${esc(v)}</div>`).join('')}</div>
  <p>${esc(p.about)}</p>
  ${p.deal==='sale' ? `<div class="box"><b>EMI calculator</b>
    <label>Down payment (%)<input id="down" type="number" value="20" min="0" max="100"></label>
    <label>Interest (% a year)<input id="rate" type="number" value="8.5" step="0.1" min="0"></label>
    <label>Years<input id="years" type="number" value="20" min="1" max="30"></label><div class="price" id="emi"></div></div>` : ''}
  <div class="box"><b>Contact ${esc(p.owner)}</b><div class="actions"><a class="btn primary" href="tel:${esc(p.phone)}">Call</a><a class="btn" href="sms:${esc(p.phone)}">Message</a></div></div>
  ${p.hidden ? '<div class="box">This listing was reported and is hidden from others.</div>' : ''}
  ${own ? `<div class="actions"><a class="btn primary" href="#/edit/${p.id}">Edit</a><button id="del">Delete</button></div>` : ''}
  ${online && !own ? (reported.includes(userId()+p.id) ? '<p class="mute">You reported this listing.</p>'
    : loggedIn() ? `<div class="box"><label>Report this listing<select id="reason">${options(same(['Fake or scam','Wrong details','Already rented or sold','Offensive','Other']),'','Choose a reason')}</select></label><button class="wide" id="report">Send report</button></div>`
    : '<button class="wide" id="report">Log in to report this listing</button>') : ''}`;
  if ($('#report')) $('#report').onclick = async () => {
    if (!loggedIn()) { afterLogin = location.hash; location.hash = '#/login'; return; }
    const reason = $('#reason').value;
    if (!reason) return toast('Choose a reason');
    $('#report').disabled = true;
    try { await api.report(p.id, reason); }
    catch (e) {
      if (e.code !== '23505') { toast(e.message); $('#report').disabled = false; return; } // 23505: already reported
    }
    reported = [...reported, userId()+p.id]; store('reported', reported);
    toast('Report sent'); detail(p); refresh();
  };
  if (p.deal==='sale') {
    const calc = () => {
      const loan = p.price*(1-Math.min(100,Math.max(0,+$('#down').value))/100), r = +$('#rate').value/1200, n = +$('#years').value*12;
      const emi = n>0 ? (r>0 ? loan*r/(1-(1+r)**-n) : loan/n) : NaN;
      $('#emi').textContent = Number.isFinite(emi) ? '₹'+Math.round(emi).toLocaleString('en-IN')+' /month' : 'Enter valid values';
    };
    ['down','rate','years'].forEach(i => $('#'+i).oninput = calc); calc();
  }
  if (own) $('#del').onclick = async () => {
    if (!confirm('Delete this listing?')) return;
    if (online) {
      $('#del').disabled = true;
      try { await api.remove(p.id); } catch { toast('Could not delete. Try again.'); $('#del').disabled = false; return; }
      remote = remote.filter(x=>x!==p); store('cache',remote);
    }
    mine = mine.filter(x=>x!==p); saved = saved.filter(id=>id!==p.id);
    store('mine',mine); store('saved',saved); toast('Listing deleted'); location.hash='#/';
  };
}
function loginPage(){
  if (userId()) {
    view.innerHTML = `<div class="box">Logged in as <b>${esc(userEmail())}</b></div><button class="wide" id="out">Log out</button>`;
    $('#out').onclick = () => { api.logOut(); remote = remote.filter(p=>!p.hidden); store('cache',remote); toast('Logged out'); route(); };
    return;
  }
  view.innerHTML = `<form id="auth">
  <label>Email<input name="email" type="email" autocomplete="username" required></label>
  <label>Password (at least 8 characters)<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
  <div class="actions"><button class="primary" value="login">Log in</button><button value="signup">Create account</button></div>
  <p class="mute">There is no password reset yet, so keep your password safe.</p></form>`;
  $('#auth').onsubmit = async e => {
    e.preventDefault();
    const {email, password} = Object.fromEntries(new FormData(e.target));
    const buttons = e.target.querySelectorAll('button'); buttons.forEach(b=>b.disabled=true);
    try { await (e.submitter?.value==='signup' ? api.signUp : api.logIn)(email, password); }
    catch (err) { toast(err.message); buttons.forEach(b=>b.disabled=false); return; }
    toast('Logged in'); location.hash = afterLogin; afterLogin = '#/'; refresh();
  };
}
function post(old){
  if (!loggedIn()) { view.innerHTML = '<div class="box">Log in to post a property.</div><button class="primary wide" id="go">Log in or create account</button>';
    $('#go').onclick = () => { afterLogin = '#/post'; location.hash = '#/login'; }; return; }
  view.innerHTML = `<form id="form">
  <label>I want to<select name="deal">${options([['rent','Rent out'],['sale','Sell']])}</select></label>
  <label>Property type<select name="type">${options(same(TYPES))}</select></label>
  <label>Area<select name="area">${options(same(AREAS))}</select></label>
  <label>Bedrooms (0 for a plot)<input name="bhk" type="number" min="0" max="10" value="2" required></label>
  <label>Price in ₹ (monthly rent or sale price)<input name="price" type="number" min="1" required></label>
  <label>Size in sq ft<input name="sqft" type="number" min="1" required></label>
  <label>Furnishing<select name="furnish">${options(same(['Unfurnished','Semi-furnished','Furnished']))}</select></label>
  <label>Description<textarea name="about" rows="3" maxlength="600"></textarea></label>
  <label>Your name<input name="owner" maxlength="40" required></label>
  <label>Phone (10 digits)<input name="phone" type="tel" pattern="[0-9]{10}" required></label>
  <label>Photo (optional)<input id="photo" type="file" accept="image/*"></label>
  <img id="preview" class="pic" alt="" hidden>
  <p class="mute">${online ? 'Your name, phone number and photo will be visible to everyone using the app.' : 'Listings stay on this device only.'}</p>
  <button class="primary wide">${old ? 'Save changes' : 'Post property'}</button></form>`;
  let photo = old?.photo || '';
  if (old) {
    for (const k of ['deal','type','area','bhk','price','sqft','furnish','about','owner','phone']) $('#form').elements[k].value = old[k];
    if (photo) { $('#preview').src = photo; $('#preview').hidden = false; }
  }
  $('#photo').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), k = Math.min(1, 800/Math.max(img.width,img.height));
      c.width = img.width*k; c.height = img.height*k;
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      photo = c.toDataURL('image/jpeg',0.7); URL.revokeObjectURL(url);
      $('#preview').src = photo; $('#preview').hidden = false;
    };
    img.onerror = () => toast('Could not read that image');
    img.src = url;
  };
  $('#form').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const p = {...d, id:old ? old.id : 'm'+Date.now(), bhk:+d.bhk, price:+d.price, sqft:+d.sqft, photo};
    if (p.type==='Plot') p.bhk = 0;
    let id = p.id;
    if (old) {
      const button = e.target.querySelector('button'); button.disabled = true;
      const {id:_, ...changes} = p;
      if (online) {
        try { const row = await api.update(old.id, changes); remote = remote.map(x=>x.id===row.id ? row : x); store('cache',remote); }
        catch (err) { toast(err.status ? 'Could not save. Try logging in again.' : 'Could not save. Check your internet.'); button.disabled = false; return; }
      } else {
        const next = mine.map(x=>x.id===old.id ? p : x);
        if (!store('mine',next)) { button.disabled = false; return; }
        mine = next;
      }
      toast('Changes saved'); location.replace('#/p/'+old.id); return;
    }
    if (online) {
      const button = e.target.querySelector('button'); button.disabled = true;
      const {id:_, ...row} = p;
      try { const added = await api.add(row); remote = [added,...remote]; id = added.id; }
      catch (e) { toast(e.status ? 'Could not post. Try logging in again.' : 'Could not post. Check your internet.'); button.disabled = false; return; }
    } else {
      if (!store('mine',[p,...mine])) return;
      mine = [p,...mine];
    }
    toast('Property posted'); location.hash = '#/p/'+id;
  };
}
function savedPage(){
  view.innerHTML = all().filter(p=>saved.includes(p.id)).map(card).join('') || '<div class="box">No saved properties yet. Tap ♡ on a listing to keep it here.</div>';
}
function route(){
  const h = location.hash || '#/', p = h.startsWith('#/p/') && all().find(x=>x.id===h.slice(4));
  const edit = h.startsWith('#/edit/') && all().find(x=>x.id===h.slice(7) && isMine(x) && loggedIn());
  if (edit) post(edit); else if (p) detail(p); else if (h==='#/saved') savedPage(); else if (h==='#/post') post(); else if (h==='#/login') loginPage(); else search();
  $('#title').textContent = edit ? 'Edit listing' : p ? 'Details' : h==='#/saved' ? 'Saved' : h==='#/post' ? 'Post property' : h==='#/login' ? 'Account' : 'Nivaas · Hyderabad';
  $('#back').hidden = !p && !edit;
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on', !p && !edit && a.getAttribute('href')===h));
  scrollTo(0,0);
}
view.addEventListener('click', e => {
  const s = e.target.closest('[data-save]'), d = e.target.closest('[data-deal]');
  if (s) {
    const id = s.dataset.save, on = !saved.includes(id);
    saved = on ? [...saved,id] : saved.filter(x=>x!==id); store('saved',saved);
    s.textContent = on?'♥':'♡'; s.setAttribute('aria-label', on?'Remove from saved':'Save');
    toast(on?'Saved':'Removed');
    if (location.hash==='#/saved') savedPage();
  }
  if (d) { filters.deal=d.dataset.deal; filters.max=''; search(); }
});
$('#back').onclick = () => history.back();
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
route();
refresh();
