// Opinión sobre un equipo: solo reglas, sin tocar la página. Usa T, matchup y ABILITY de index.html.
const WEATHER_SET = {
  drizzle: 'lluvia', 'primordial-sea': 'lluvia', drought: 'sol', 'desolate-land': 'sol', 'orichalcum-pulse': 'sol',
  'sand-stream': 'tormenta de arena', 'sand-spit': 'tormenta de arena', 'snow-warning': 'nieve',
};
const WEATHER_USE = {
  'swift-swim': 'lluvia', 'rain-dish': 'lluvia', hydration: 'lluvia',
  chlorophyll: 'sol', 'solar-power': 'sol', 'leaf-guard': 'sol', 'flower-gift': 'sol',
  'sand-rush': 'tormenta de arena', 'sand-force': 'tormenta de arena', 'sand-veil': 'tormenta de arena',
  'slush-rush': 'nieve', 'ice-body': 'nieve', 'snow-cloak': 'nieve',
};
const HARMFUL = {
  truant: 'solo ataca un turno de cada dos', 'slow-start': 'pasa cinco turnos con el Ataque y la Velocidad a la mitad',
  defeatist: 'pierde la mitad de su ataque al bajar de media vida', stall: 'siempre actúa el último', klutz: 'no puede aprovechar su objeto',
};
const ATTACK_BOOST = { 'huge-power': 2, 'pure-power': 2, 'gorilla-tactics': 1.5, hustle: 1.5 };

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const join = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(a.at(-1)) ? 'e' : 'y'} ${a.at(-1)}`;

// team: [{ p, ability }] con al menos un miembro. Devuelve { score, good, bad }.
function reviewTeam(team) {
  const good = [], bad = [];
  const types = Object.keys(T), label = t => T[t][0];
  const members = team.map(({ p, ability }) => {
    const [hp, atk, def, spa, spd, spe] = p.stats;
    return {
      name: p.title, p, ability, defence: matchup(p.types, ability), total: p.stats.reduce((a, b) => a + b, 0),
      physical: atk * (ATTACK_BOOST[ability] || 1) >= 95, special: spa >= 95, fast: spe >= 95, bulky: hp + def + spd >= 270,
    };
  });
  const names = key => members.filter(m => m[key]).map(m => m.name);

  // Defensa: tipos que hacen daño a varios sin que otros lo compensen (hasta 4 puntos)
  const threats = types.map(t => {
    const weak = members.filter(m => m.defence[t] > 1), resist = members.filter(m => m.defence[t] < 1);
    return { t, weak, resist, gap: weak.length - resist.length };
  });
  const holes = threats.filter(x => x.weak.length >= 2 && x.gap >= 2).sort((a, b) => b.gap - a.gap);
  let score = Math.max(0, 4 - holes.reduce((n, x) => n + Math.min(1.5, (x.gap - 1) / 2), 0));
  for (const { t, weak, resist } of holes.slice(0, 3)) {
    const fix = types.filter(d => matchup([d])[t] < 1).map(label);
    bad.push(`<b>${label(t)}</b> hace mucho daño al equipo: ${join(weak.map(m => m.name))} son débiles y ${resist.length ? `solo ${resist.length === 1 ? 'aguanta' : 'aguantan'} ${join(resist.map(m => m.name))}` : 'nadie lo aguanta'}. Ayudaría un Pokémon de tipo ${join(fix).replace(/ [ye] (?=\S+$)/, ' o ')}.`);
  }
  if (holes.length > 3) bad.push(`También sufre contra ${join(holes.slice(3).map(x => label(x.t)))}.`);
  if (!holes.length && team.length >= 3) good.push('Bien repartido en defensa: ningún tipo pone en apuros a la mayoría del equipo.');

  // Ataque: tipos a los que se puede pegar fuerte con ataques del propio tipo (hasta 2,5 puntos)
  const own = [...new Set(members.flatMap(m => m.p.types))];
  const missed = types.filter(d => !own.some(a => matchup([d])[a] > 1));
  score += 2.5 * clamp((types.length - missed.length - 8) / 8, 0, 1);
  if (missed.length <= 3) good.push(missed.length ? `Con ataques de su propio tipo golpea fuerte a casi todo; solo se escapa ${join(missed.map(label))}.` : 'Con ataques de su propio tipo golpea fuerte a los 18 tipos.');
  else bad.push(`Con ataques de su propio tipo no golpea fuerte a ${join(missed.map(label))}. Cúbrelo con movimientos de otros tipos.`);

  // Reparto de papeles (hasta 2,5 puntos)
  const physical = names('physical'), special = names('special'), fast = names('fast'), bulky = names('bulky');
  score += (physical.length ? .5 : 0) + (special.length ? .5 : 0) + Math.min(2, fast.length) * .375 + (bulky.length ? .75 : 0);
  if (physical.length && special.length) good.push('Combina atacantes físicos y especiales, así que no basta con subir una sola defensa para pararlo.');
  else if (physical.length) bad.push('Todos los que pegan fuerte son físicos. Añade un atacante especial.');
  else if (special.length) bad.push('Todos los que pegan fuerte son especiales. Añade un atacante físico.');
  else bad.push('Nadie pega fuerte: ninguno llega a 95 de Ataque ni de Ataque Especial.');
  if (fast.length >= 2) good.push(`Tiene velocidad: ${join(fast)}.`);
  else bad.push(fast.length ? `Solo ${fast[0]} es rápido. Otro con 95 o más de Velocidad ayudaría.` : 'Es un equipo lento: nadie llega a 95 de Velocidad.');
  if (bulky.length) good.push(`Aguanta${bulky.length > 1 ? 'n' : ''} bien los golpes: ${join(bulky)}.`);
  else bad.push('Falta alguien resistente que pueda entrar a recibir golpes.');

  // Nivel general (hasta 1 punto)
  const average = members.reduce((n, m) => n + m.total, 0) / members.length;
  score += clamp((average - 420) / 100, 0, 1);
  if (average < 440) bad.push(`Estadísticas bajas: ${Math.round(average)} de total medio. Mira si alguno puede evolucionar.`);

  // Habilidades
  const setters = members.filter(m => WEATHER_SET[m.ability]);
  const climates = [...new Set(setters.map(m => WEATHER_SET[m.ability]))];
  if (climates.length > 1) { score -= .5; bad.push(`${join(setters.map(m => m.name))} traen climas distintos (${join(climates)}) y se estorban.`); }
  for (const m of members) {
    const ability = ABILITY.get(m.ability)?.name, need = WEATHER_USE[m.ability];
    if (HARMFUL[m.ability]) { score -= .5; bad.push(`<b>${ability}</b> perjudica a ${m.name}: ${HARMFUL[m.ability]}.`); }
    if (need && climates.includes(need)) { score += .25; good.push(`${m.name} aprovecha con <b>${ability}</b> el clima (${need}) que trae ${join(setters.filter(s => WEATHER_SET[s.ability] === need).map(s => s.name))}.`); }
    else if (need) { score -= .25; bad.push(`<b>${ability}</b> de ${m.name} necesita ${need}, pero ninguna habilidad del equipo activa ese clima.`); }
    if (ATTACK_BOOST[m.ability]) good.push(`<b>${ability}</b> multiplica por ${String(ATTACK_BOOST[m.ability]).replace('.', ',')} el Ataque de ${m.name}.`);
    const base = matchup(m.p.types);
    const covered = types.filter(t => base[t] > 1 && m.defence[t] <= 1);
    if (covered.length) good.push(`<b>${ability}</b> le quita a ${m.name} su debilidad a ${join(covered.map(label))}.`);
  }

  // Reglas habituales
  const repeated = [...new Set(members.filter((m, i) => members.findIndex(o => o.p.num === m.p.num) !== i).map(m => m.name))];
  if (repeated.length) { score -= repeated.length; bad.push(`Repites Pokémon (${join(repeated)}). En la mayoría de torneos no se permite.`); }
  const megas = members.filter(m => /-mega(-|$)/.test(m.p.slug));
  if (megas.length > 1) { score -= .5; bad.push(`Llevas ${megas.length} megas y solo puede megaevolucionar uno por combate.`); }

  return { score: clamp(score, 0, 10), good, bad };
}
