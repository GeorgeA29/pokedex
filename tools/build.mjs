// Regenera los datos e imágenes de la Pokédex a partir de PokeAPI: npm install && npm run build
// Los datos se escriben siempre. Para rehacer solo una parte: node build.mjs datos | imagenes | shiny | gritos
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { OggVorbisDecoder } from '@wasm-audio-decoders/ogg-vorbis';
import { Mp3Encoder } from '@breezystack/lamejs';
import { evolutionTexts } from './evolution-text.mjs';

const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const IMG = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
const CRY = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/';
const OUT = new URL('../', import.meta.url);
const CHUNK = 40, COLS = 40, CELL = 48; // index.html usa los mismos valores

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      throw new Error(`HTTP ${r.status} ${url}`);
    } catch (e) {
      if (i === 4) throw e;
      await new Promise(r => setTimeout(r, 1000 * 2 ** i));
    }
  }
}
async function csv(name) {
  const text = (await get(CSV + name)).toString();
  const [head, ...rows] = [[]];
  let row = head;
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    row.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    if (end !== ',') rows.push(row = []);
  }
  while (rows.length && rows.at(-1).length < head.length) rows.pop();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const [pokemon, stats, slots, types, abilities, abilityNames, abilityTexts, pokemonAbilities, species, evolutionRows, forms, itemNames, moveNames, typeNames] = await Promise.all(['pokemon', 'pokemon_stats', 'pokemon_types', 'types',
  'abilities', 'ability_names', 'ability_flavor_text', 'pokemon_abilities', 'pokemon_species',
  'pokemon_evolution', 'pokemon_forms', 'item_names', 'move_names', 'type_names'].map(n => csv(n + '.csv')));
const ES = '7', EN = '9';
const typeName = Object.fromEntries(types.map(t => [t.id, t.identifier]));
const byId = new Map(pokemon.map(p => [p.id, { slug: p.identifier, id: +p.id, num: +p.species_id, types: [], stats: [], abilities: [] }]));
for (const s of slots) byId.get(s.pokemon_id).types[s.slot - 1] = typeName[s.type_id];
for (const s of stats) if (+s.stat_id <= 6) byId.get(s.pokemon_id).stats[s.stat_id - 1] = +s.base_stat;

const spanish = (rows, key, id) => (rows.find(r => r[key] === id && r.local_language_id === ES && r.name) || rows.find(r => r[key] === id && r.local_language_id === EN)).name;
const evolvesHow = evolutionTexts({
  rows: evolutionRows, pokemon, forms,
  itemName: id => spanish(itemNames, 'item_id', id), moveName: id => spanish(moveNames, 'move_id', id), typeName: id => spanish(typeNames, 'type_id', id),
  speciesName: id => { const s = species.find(s => s.id === id).identifier; return s[0].toUpperCase() + s.slice(1); },
});

const abilityById = new Map(abilities.filter(a => a.is_main_series === '1').map(a => [a.id, { slug: a.identifier, name: '', text: '' }]));
for (const lang of [EN, ES]) // el español pisa al inglés cuando existe
  for (const n of abilityNames) if (n.local_language_id === lang && abilityById.has(n.ability_id)) abilityById.get(n.ability_id).name = n.name;
for (const t of abilityTexts.sort((a, b) => a.version_group_id - b.version_group_id))
  if (t.language_id === ES && abilityById.has(t.ability_id)) abilityById.get(t.ability_id).text = t.flavor_text.replace(/\s+/g, ' ').trim();
for (const a of pokemonAbilities.sort((a, b) => a.slot - b.slot)) {
  const own = byId.get(a.pokemon_id).abilities, slug = abilityById.get(a.ability_id).slug;
  if (!own.includes(slug) && !own.includes(slug + '*')) own.push(slug + (a.is_hidden === '1' ? '*' : ''));
}
const abilityList = [...abilityById.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));

const all = [...byId.values()].sort((a, b) => a.id - b.id);
const skipped = all.filter(p => !p.types.length || p.stats.filter(Number.isFinite).length !== 6);
const list = all.filter(p => !skipped.includes(p));

await fs.writeFile(new URL('data.js', OUT), '// Generado por tools/build.mjs: [identificador, número, tipos, habilidades (* = oculta), PS, Ataque, Defensa, At. Esp., Def. Esp., Velocidad]\nconst POKEMON = [\n'
  + list.map(p => JSON.stringify([p.slug, p.num, p.types.filter(Boolean).join(' '), p.abilities.join(' '), ...p.stats])).join(',\n') + '\n];\n'
  + '// [identificador, nombre, descripción]\nconst ABILITIES = [\n' + abilityList.map(a => JSON.stringify([a.slug, a.name, a.text])).join(',\n') + '\n];\n'
  + '// número: número del que evoluciona\nconst EVOLVES_FROM = ' + JSON.stringify(Object.fromEntries(species.filter(s => s.evolves_from_species_id).map(s => [s.id, +s.evolves_from_species_id]))) + ';\n'
  + '// identificador: cómo se llega a él desde su preevolución\nconst EVOLVES_HOW = ' + JSON.stringify(evolvesHow, null, 0).replaceAll('","', '",\n"') + ';\n');
console.log({ pokemon: list.length, descartados: skipped.map(p => p.slug), sinHabilidad: list.filter(p => !p.abilities.length).map(p => p.slug),
  habilidades: abilityList.length, sinTexto: abilityList.filter(a => !a.text).map(a => a.name) });

const parts = process.argv.slice(2), wants = part => !parts.length || parts.includes(part);

async function forEachPokemon(work) {
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, async () => { while (next < list.length) { const i = next++; await work(list[i], i); } }));
}
// Guarda una pieza en base64 por Pokémon, en bloques que la página carga cuando hacen falta.
async function writePack(folder, variable, items) {
  await fs.rm(new URL(folder + '/', OUT), { recursive: true, force: true });
  await fs.mkdir(new URL(folder + '/', OUT));
  for (let c = 0; c * CHUNK < list.length; c++) {
    const block = Array.from({ length: Math.min(CHUNK, list.length - c * CHUNK) }, (_, k) => items[c * CHUNK + k] || '');
    await fs.writeFile(new URL(`${folder}/${c}.js`, OUT), `${variable}[${c}] = ${JSON.stringify(block).replaceAll('","', '",\n"')};\n`);
  }
  console.log({ [folder]: 'listo', faltan: list.filter((_, i) => !items[i]).map(p => p.slug) });
}
const toWebp = async png => (await sharp(png).resize(320, 320, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer()).toString('base64');

if (wants('imagenes')) {
  const thumbs = [], art = [];
  await forEachPokemon(async ({ id }, i) => {
    const [sprite, official] = await Promise.all([get(`${IMG}${id}.png`), get(`${IMG}other/official-artwork/${id}.png`)]);
    if (!sprite && !official) return;
    art[i] = await toWebp(official || sprite);
    thumbs.push({
      input: await sharp(sprite || official).trim().resize(CELL, CELL, { fit: 'contain', background: '#0000' }).png().toBuffer(),
      left: i % COLS * CELL, top: Math.floor(i / COLS) * CELL,
    });
  });
  await writePack('art', 'ART', art);
  await sharp({ create: { width: COLS * CELL, height: Math.ceil(list.length / COLS) * CELL, channels: 4, background: '#0000' } })
    .composite(thumbs).webp({ quality: 80 }).toFile(new URL('thumbs.webp', OUT).pathname.replace(/^\/(\w:)/, '$1'));
}

if (wants('shiny')) {
  const shiny = [];
  await forEachPokemon(async ({ id }, i) => {
    const png = await get(`${IMG}other/official-artwork/shiny/${id}.png`) || await get(`${IMG}shiny/${id}.png`);
    if (png) shiny[i] = await toWebp(png);
  });
  await writePack('shiny', 'SHINY', shiny);
}

if (wants('gritos')) {
  // MP3 mono: el formato original (Ogg) no suena en muchos iPhone
  const RATE = 32000, cries = [], decoder = new OggVorbisDecoder();
  await decoder.ready;
  let queue = Promise.resolve(); // el decodificador solo admite un archivo a la vez
  await forEachPokemon(async ({ id, slug }, i) => {
    const ogg = await get(`${CRY}${id}.ogg`);
    if (!ogg) return;
    if (ogg.toString('latin1', 0, 4) !== 'OggS') { cries[i] = ogg.toString('base64'); return; } // unos pocos ya son MP3
    const { channelData, sampleRate, samplesDecoded } = await (queue = queue.then(async () => { const r = await decoder.decodeFile(ogg); await decoder.reset(); return r; }));
    if (!samplesDecoded) return console.log('no se pudo leer', slug);
    // Se pasa todo a 32000 Hz: los originales traen frecuencias que el MP3 no admite
    const step = sampleRate / RATE, mono = n => channelData.reduce((sum, ch) => sum + (ch[n] || 0), 0) / channelData.length;
    const pcm = Int16Array.from({ length: Math.floor(samplesDecoded / step) }, (_, n) => {
      const x = n * step, a = Math.floor(x), v = mono(a) + (mono(a + 1) - mono(a)) * (x - a);
      return Math.max(-1, Math.min(1, v)) * 32767;
    });
    const mp3 = new Mp3Encoder(1, RATE, 48);
    cries[i] = Buffer.concat([mp3.encodeBuffer(pcm), mp3.flush()].map(b => Buffer.from(b))).toString('base64');
  });
  // Algunas formas de Koraidon y Miraidon traen audios enormes: se usa el grito de la forma normal
  list.forEach((p, i) => { if (cries[i]?.length > 120000) cries[i] = cries[list.findIndex(b => b.num === p.num)]; });
  await writePack('cries', 'CRIES', cries);
}
