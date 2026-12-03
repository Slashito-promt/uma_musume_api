import { readFile } from 'node:fs/promises';
const j=JSON.parse(await readFile('data/raw/wikipedia-media/characters.json','utf8'));
const t=j.wikitext;
for(const splitRegex of [/\n\|-/g, /\n\|\s*-/g, /\|\-/g]) {
 const rows=t.split(splitRegex);let totals=0,desc=0,samples=[];
 for(const row of rows){
  const fields=row.split('\n').filter(l=>/^\|\s?/.test(l)&&!/^\|-/.test(l)).map(l=>l.replace(/^\|\s?/,'').trim());
  if(fields.length>=4){totals++;if(fields[3].length>70){desc++;if(samples.length<3)samples.push({f:fields.length,n:fields[0].slice(0,100),d:fields[3].slice(0,160)})}}
 }
 console.log({regex:String(splitRegex),rows:rows.length,totals,desc,samples});
}
console.log('first:',t.slice(t.indexOf('{|'),t.indexOf('{|')+700).replace(/\n/g,'\\n'));
