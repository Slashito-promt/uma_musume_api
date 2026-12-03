// ¿Otras fuentes alcanzables con el roster de Party Dash? (Fandom, Wikipedia JA)
const probar = async (nombre, u) => {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1' }, signal: ctrl.signal });
    clearTimeout(t);
    const txt = await r.text();
    let resumen = `${r.status} (${txt.length} B)`;
    try {
      const j = JSON.parse(txt);
      const titulos = (j.query?.search ?? []).map((s) => s.title).slice(0, 6);
      if (titulos.length) resumen += ' → ' + titulos.join(' | ');
    } catch {}
    console.log(`${nombre}: ${resumen}`);
  } catch (e) {
    console.log(`${nombre}: FALLO ${e.message}`);
  }
};

await probar('Fandom (umamusume)', 'https://umamusume.fandom.com/api.php?action=query&list=search&srsearch=Party%20Dash&format=json&srlimit=8');
await probar('Wikipedia JA', 'https://ja.wikipedia.org/w/api.php?action=query&list=search&srsearch=%E3%82%A6%E3%83%9E%E5%A8%98%20%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%83%BC%E3%83%80%E3%83%83%E3%82%B7%E3%83%A5&format=json&srlimit=8');
await probar('Wikipedia EN (búsqueda rosters)', 'https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=Umamusume%20Party%20Dash%20playable%20characters&format=json&srlimit=8');
