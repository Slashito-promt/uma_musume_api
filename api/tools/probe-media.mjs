// Muestra la estructura del wikitexto de la lista de episodios para diseñar el parser.
const API = 'https://en.wikipedia.org/w/api.php';

const u = `${API}?action=query&prop=revisions&rvprop=content|ids&rvslots=main&format=json&titles=${encodeURIComponent(
  'List of Umamusume: Pretty Derby episodes'
)}`;
const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1' } });
const j = await r.json();
const pagina = Object.values(j.query.pages)[0];
const rev = pagina.revisions[0];
const txt = rev.slots.main['*'];

console.log('revid:', rev.revid, '| bytes:', txt.length);
const plantillas = (txt.match(/\{\{Episode list/gi) ?? []).length;
console.log('plantillas Episode list:', plantillas);

const primera = txt.indexOf('{{Episode list');
console.log('\n--- Primera plantilla (recortada) ---');
console.log(txt.slice(primera, primera + 900));

const segunda = txt.indexOf('{{Episode list', primera + 10);
console.log('\n--- Segunda plantilla (recortada) ---');
console.log(txt.slice(segunda, segunda + 700));
