// Lista con filtros por tipo, generación y texto, ordenada por número o por una estadística.
const GENERATIONS = [151, 251, 386, 493, 649, 721, 809, 905, 1025]; // último número de cada una
const PAGE = 60;
let shown = PAGE;

const totalOf = p => p.stats.reduce((a, b) => a + b, 0);
const sum = { num: p => p.num, total: totalOf }; // el resto de órdenes son posiciones de STATS

function filterPokemon({ text, type1, type2, generation, order, forms }) {
  const first = generation ? (GENERATIONS[generation - 2] || 0) + 1 : 1, last = generation ? GENERATIONS[generation - 1] : Infinity;
  const value = sum[order] || (p => p.stats[order]);
  return all
    .filter(p => (forms || p.i < 1025) && p.num >= first && p.num <= last
      && (!type1 || p.types.includes(type1)) && (!type2 || p.types.includes(type2))
      && (!text || (/^\d+$/.test(text) ? String(p.num).startsWith(String(+text)) : p.keys.some(k => k.includes(text)))))
    .sort((a, b) => (order === 'num' ? value(a) - value(b) : value(b) - value(a)) || a.num - b.num || a.i - b.i);
}

function setupList() {
  const types = '<option value="">Cualquiera</option>' + Object.keys(T).map(t => `<option value="${t}">${T[t][0]}</option>`).join('');
  $('fType1').innerHTML = $('fType2').innerHTML = types;
  $('fGen').innerHTML = '<option value="">Todas</option>' + GENERATIONS.map((_, i) => `<option value="${i + 1}">${i + 1}.ª</option>`).join('');
  $('fOrder').innerHTML = '<option value="num">Número</option><option value="total">Total</option>' + STATS.map((s, i) => `<option value="${i}">${s}</option>`).join('');
  $('filters').addEventListener('change', () => { shown = PAGE; renderList(); });
  $('filters').addEventListener('submit', e => e.preventDefault());
  $('clear').onclick = () => { $('filters').reset(); q.value = ''; shown = PAGE; renderList(); };
  $('more').onclick = () => { shown += PAGE; renderList(); };
}

function renderList() {
  document.title = 'Lista · Pokédex';
  const order = $('fOrder').value;
  const found = filterPokemon({
    text: norm(q.value), type1: $('fType1').value, type2: $('fType2').value, generation: +$('fGen').value, order, forms: $('fForms').checked,
  });
  $('count').textContent = found.length ? `${found.length} Pokémon` + (order === 'num' ? '' : ', de mayor a menor') : 'Ningún Pokémon cumple esos filtros.';
  $('rows').innerHTML = found.slice(0, shown).map(p => `<li><a href="#${p.slug}">${thumb(p)}<b>${p.title}<small>${p.types.map(t => `<span class="type" style="--t:${T[t][1]}">${T[t][0]}</span>`).join('')}</small></b>
    <span class="value">${order === 'num' ? pad(p.num) : `<strong>${order === 'total' ? totalOf(p) : p.stats[order]}</strong> ${order === 'total' ? 'Total' : SHORT[order]}`}</span></a></li>`).join('');
  $('more').hidden = found.length <= shown;
}
