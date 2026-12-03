// Prueba de hosts oficiales de Umamusume/Cygames: ¿alguno es alcanzable?
const hosts = [
  'https://umamusume.jp/',
  'https://www.umamusume.jp/',
  'https://sp.umamusume.jp/',
  'https://umamusume.com/',
  'https://anime-umamusume.jp/',
  'https://www.anime-umamusume.jp/',
  'https://umamusume-anime.jp/',
  'https://cygames.co.jp/',
  'https://www.cygames.co.jp/',
  'https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/925d48819455476abc12ff3577a35ea9/admirevega_list.png'
];

for (const u of hosts) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1' }, signal: ctrl.signal });
    clearTimeout(t);
    console.log(`OK   ${r.status} ${u} (${r.headers.get('content-type')})`);
  } catch (e) {
    console.log(`NO   ${u} — ${e.message}`);
  }
}
