// Ruleta de premios para después de un combate. Todas las casillas salen igual menos la Master Ball.
const PRIZES = [
  // texto en dos líneas, color, resultado
  ['Menta', 'a elección', '#7fd069', 'Menta a elección'],
  ['Cápsula', 'habilidad', '#76adff', 'Cápsula habilidad'],
  ['Captura', 'extra', '#ff9350', 'Captura extra'],
  ['Nada', '', '#e9ecf4', 'Nada, otra vez será'],
  ['Baya', 'a elección', '#ff8dab', 'Baya a elección'],
  ['Parche', 'habilidad', '#f9d440', 'Parche habilidad'],
  ['Master', 'Ball', '#c495f0', '¡Master Ball!'],
  ['Nada', '', '#e9ecf4', 'Nada, otra vez será'],
];
// De cada 50 tiradas, 7 por casilla (14 %) y 1 para la Master Ball (2 %).
const MASTER = 6;
const pickPrize = () => {
  const n = Math.floor(Math.random() * 50), i = Math.floor(n / 7);
  return n === 49 ? MASTER : i < MASTER ? i : i + 1;
};
const SLICE = 360 / PRIZES.length, SPIN_MS = 4500;
let angle = 0;

// Giro final: al menos 5 vueltas más y la casilla i bajo la flecha, sin caer justo en una línea.
function landing(from, i, wobble) {
  const target = -i * SLICE + (wobble - .5) * SLICE * .8;
  return from + 5 * 360 + (((target - from) % 360) + 360) % 360;
}

async function spin() {
  const button = $('spin'), i = pickPrize(), from = angle;
  button.disabled = true;
  $('prize').textContent = 'Girando…';
  angle = landing(from, i, Math.random());
  $('wheel').style.transform = `rotate(${angle}deg)`;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const turn = $('wheel').animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${angle}deg)` }],
      { duration: SPIN_MS, easing: 'cubic-bezier(.12, .7, .1, 1)' });
    // Con temporizador: en segundo plano la animación se retrasa. Al cortarla, la rueda queda en su casilla.
    await new Promise(done => setTimeout(done, SPIN_MS));
    turn.cancel();
  }
  $('prize').textContent = PRIZES[i][3];
  button.disabled = false;
}

function setupWheel() {
  const half = SLICE / 2 * Math.PI / 180, x = 194 * Math.sin(half), y = -194 * Math.cos(half);
  $('wheel').innerHTML = PRIZES.map(([a, b, color], i) => `<g transform="rotate(${i * SLICE})">
    <path d="M0 0L${-x} ${y}A194 194 0 0 1 ${x} ${y}Z" fill="${color}"/>
    <text y="${b ? -148 : -138}">${a}</text>${b ? `<text y="-127">${b}</text>` : ''}</g>`).join('');
  $('spin').onclick = spin;
}

function renderWheel() { document.title = 'Ruleta · Pokédex'; }
