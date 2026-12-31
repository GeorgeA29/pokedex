// Convierte las filas de pokemon_evolution.csv en un texto corto en español: "Nv. 16", "Piedra Fuego"...
const TIME = { day: 'de día', night: 'de noche', dusk: 'al atardecer', 'full-moon': 'con luna llena' };
const STAT = { 1: 'si Ataque > Defensa', 0: 'si Ataque = Defensa', '-1': 'si Ataque < Defensa' };
const REGIONAL = /-(alola|galar|hisui|paldea)(-|$)/;

// Métodos únicos que la tabla no describe con sus columnas.
const SPECIAL = {
  shedinja: 'Nv. 20, con un hueco libre y una Poké Ball', alcremie: 'Girar con un confite equipado',
  'sirfetchd': '3 golpes críticos en un combate', runerigus: 'Pasar por el arco de piedra tras perder 49 PS',
  kingambit: 'Derrotar a 3 Bisharp con Distintivo de Líder', gholdengo: '999 monedas de Gimmighoul',
  melmetal: '400 Caramelos Meltan (Pokémon GO)',
};

export function evolutionTexts({ rows, pokemon, forms, itemName, moveName, typeName, speciesName }) {
  const pokemonOfForm = new Map(forms.map(f => [f.id, f.pokemon_id]));
  const slugOf = new Map(pokemon.map(p => [p.id, p.identifier]));
  const formSlug = id => id ? slugOf.get(pokemonOfForm.get(id)) || '' : '';

  function text(r, slug) {
    const level = r.minimum_level && `Nv. ${r.minimum_level}`, extra = [];
    if (r.known_move_id) extra.push(`sabiendo ${moveName(r.known_move_id)}`);
    if (r.known_move_type_id) extra.push(`sabiendo un movimiento de tipo ${typeName(r.known_move_type_id)}`);
    if (r.time_of_day) extra.push(TIME[r.time_of_day] || r.time_of_day);
    if (r.gender_id) extra.push(r.gender_id === '1' ? 'solo hembra' : 'solo macho');
    if (r.relative_physical_stats) extra.push(STAT[r.relative_physical_stats]);
    if (r.party_species_id) extra.push(`con ${speciesName(r.party_species_id)} en el equipo`);
    if (r.party_type_id) extra.push(`con otro de tipo ${typeName(r.party_type_id)} en el equipo`);
    if (r.needs_overworld_rain === '1') extra.push('con lluvia');
    if (r.turn_upside_down === '1') extra.push('con la consola boca abajo');
    if (r.needs_multiplayer === '1') extra.push('jugando en Grupo Unión');
    if (r.percentage_chance) extra.push('al azar');
    if (r.nature_bitmask) extra.push('según su naturaleza');
    const join = main => [main, ...extra].join(', ');

    switch (r.evolution_trigger_id) {
      case '1': case '10':
        if (level) return join(level);
        if (r.minimum_happiness || r.minimum_affection) return join('Amistad alta');
        if (r.minimum_steps) return join(`Andar ${r.minimum_steps} pasos a tu lado`);
        if (r.minimum_beauty) return join('Belleza alta');
        if (r.held_item_id) return join(`Subir de nivel con ${itemName(r.held_item_id)}`);
        if (r.location_id) return join('Subir de nivel en un lugar concreto');
        return join('Subir de nivel');
      case '2':
        if (r.held_item_id) return `Intercambio con ${itemName(r.held_item_id)}`;
        return r.trade_species_id ? `Intercambio por ${speciesName(r.trade_species_id)}` : 'Intercambio';
      case '3': return join(itemName(r.trigger_item_id));
      case '13': return `Perder ${r.minimum_damage_taken} PS por retroceso`;
      case '11': case '12': case '14': return `Usar ${moveName(r.used_move_id)} ${r.minimum_move_count} veces`;
      default: throw new Error(`Método sin texto: ${slug} (${r.evolution_trigger_id})`);
    }
  }

  const out = {};
  for (const p of pokemon) {
    const all = rows.filter(r => r.evolved_species_id === p.species_id);
    const isBase = p.id === p.species_id, region = p.identifier.match(REGIONAL)?.[1];
    let own = all.filter(r => {
      const to = formSlug(r.evolved_pokemon_form_id), from = formSlug(r.required_pokemon_form_id).match(REGIONAL)?.[1];
      if (to) return to === p.identifier;
      if (isBase) return !from || all.every(x => REGIONAL.test(formSlug(x.required_pokemon_form_id)));
      return !!region && from === region;
    });
    if (own.some(r => r.is_default === '1')) own = own.filter(r => r.is_default === '1');
    if (!own.length) continue;
    out[p.identifier] = SPECIAL[p.identifier] || [...new Set(own.map(r => text(r, p.identifier)))].join(' o ');
  }
  return out;
}
