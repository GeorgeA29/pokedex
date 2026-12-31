// Naturaleza recomendada según las estadísticas base. Sube una estadística un 10 % y baja otra un 10 %.
// Se baja siempre el ataque que no usa. Devuelve { name, up, down, why, other }.
const NATURES = {
  //          baja At. Especial   baja Ataque
  attack:  ['Firme',              null],
  special: [null,                 'Modesta'],
  speed:   ['Alegre',             'Miedosa'],
  defense: ['Agitada',            'Osada'],
  spdef:   ['Cauta',              'Serena'],
};

function bestNature(p) {
  const [, atk, def, spa, spd, spe] = p.stats;
  const doubles = p.abilities.some(a => /^(huge|pure)-power/.test(a));
  const attack = atk * (doubles ? 2 : 1), physical = attack >= spa, offense = Math.max(attack, spa);
  const pick = key => NATURES[key][physical ? 0 : 1];
  const down = physical ? 'At. Especial' : 'Ataque';
  const side = physical ? 'por lo físico' : 'por lo especial';

  if (Math.max(def, spd) - offense >= 10) {
    const byDef = def >= spd;
    // un muro que casi no ataca baja el Ataque: además recibe menos daño si queda confuso
    const passive = offense < 70, column = physical && !passive ? 0 : 1;
    return {
      name: NATURES[byDef ? 'defense' : 'spdef'][column], up: byDef ? 'Defensa' : 'Def. Especial', down: column ? 'Ataque' : 'At. Especial',
      why: 'Destaca más aguantando que atacando.',
    };
  }
  const power = { name: pick(physical ? 'attack' : 'special'), up: physical ? 'Ataque' : 'At. Especial' };
  const speed = { name: pick('speed'), up: 'Velocidad' };
  const fast = spe >= 90;
  const [best, other] = fast ? [speed, power] : [power, speed];
  return {
    ...best, down,
    why: fast ? `Ataca ${side} y es rápido: así pega antes que más rivales.`
      : `Ataca ${side}${doubles && physical ? ' y su habilidad le dobla el Ataque' : ''}, y no es de los más rápidos: mejor que pegue más fuerte.`,
    other: `También vale ${other.name} si prefieres más ${other.up}`,
  };
}
