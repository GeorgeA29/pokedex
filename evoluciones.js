// Línea evolutiva de un Pokémon, con sus formas regionales y megas. Usa all y EVOLVES_FROM.

// Solo se llega a ellos desde la forma regional de su preevolución.
const REGIONAL_ONLY = {
  'mr-rime': 'galar', perrserker: 'galar', sirfetchd: 'galar', cursola: 'galar', obstagoon: 'galar', runerigus: 'galar',
  sneasler: 'hisui', overqwil: 'hisui', clodsire: 'paldea',
};

// Devuelve la familia en orden: preevolución, evoluciones y, tras cada uno, sus megas.
function familyOf(p) {
  const base = num => all[num - 1]; // los 1025 primeros van por número
  const regionOf = f => REGIONAL_ONLY[f.slug] || (/totem|-cap$/.test(f.slug) ? '' : f.slug.match(/-(alola|galar|hisui|paldea)(-|$)/)?.[1] || '');
  const formsOf = num => all.filter(f => f.num === num);
  const inRegion = (num, region) => regionOf(base(num)) === region ? base(num) : formsOf(num).find(f => regionOf(f) === region);

  function childrenOf(f) {
    const region = regionOf(f), out = [];
    for (const child in EVOLVES_FROM) {
      if (EVOLVES_FROM[child] !== f.num) continue;
      const same = inRegion(+child, region);
      if (same) out.push(same);
      // Pikachu es igual en todas partes, pero puede acabar en Raichu de Alola
      if (!region) for (const r of ['alola', 'galar', 'hisui', 'paldea'])
        if (!inRegion(f.num, r) && inRegion(+child, r)) out.push(inRegion(+child, r));
    }
    return out;
  }
  function parentOf(f) {
    const num = EVOLVES_FROM[f.num];
    return num && (inRegion(num, regionOf(f)) || base(num));
  }

  // Las formas que no evolucionan por su cuenta (megas, Gigamax...) usan la familia de su forma normal.
  const isMega = f => /-mega(-|$)/.test(f.slug);
  const start = regionOf(p) ? inRegion(p.num, regionOf(p)) : base(p.num);
  let root = start;
  while (parentOf(root)) root = parentOf(root);

  const out = [];
  (function add(f) {
    out.push(f);
    if (!regionOf(f)) out.push(...formsOf(f.num).filter(isMega));
    childrenOf(f).forEach(add);
  })(root);
  if (out.length === 1) return [p];
  if (!out.includes(p)) out.splice(out.indexOf(start) + 1, 0, p);
  return out;
}
