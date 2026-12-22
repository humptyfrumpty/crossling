import people from '../assets/crowd.svg?raw';

// People chatting behind the solved screen. They are placed one by one, so nobody stands behind
// text or gets cut in half by it. Some stand partly behind the stamp, the cards or a button.
const SCALE = .72, ROW = 94, PAIR = 112, APART = 25, EDGE = 24;
const COLORS = ['#cfe3dd', '#f3d9b0', '#efc9b8', '#d6dbe8'];
// How far each drawing in crowd.svg reaches behind and in front of its feet.
const REACH = [[21, 36], [18, 34], [24, 19], [21, 23], [18, 23], [22, 36], [21, 34], [24, 17]];
const TALL = 108;

const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const area = (a) => (a.right - a.left) * (a.bottom - a.top);
const box = (left, top, right, bottom) => ({ left, top, right, bottom });

function measure(sheet) {
  const o = sheet.getBoundingClientRect();
  const at = (r, pad = 0) => box(r.left - o.left - pad, r.top - o.top - pad, r.right - o.left + pad, r.bottom - o.top + pad);
  const text = [...sheet.querySelectorAll('.finish > div, .finish pre:not([hidden]), .learn > h2, .roots')].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return at(range.getBoundingClientRect(), 8);
  });
  const solid = [...sheet.querySelectorAll('.btn:not(.cards .btn)')].map((el) => at(el.getBoundingClientRect()));
  const cards = at(sheet.querySelector('.cards').getBoundingClientRect());
  // The stamp may still be landing, so take its resting size around its centre.
  const stamp = sheet.querySelector('.passport'), r = at(stamp.getBoundingClientRect()), css = getComputedStyle(stamp);
  const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, w = parseFloat(css.width) / 2, h = parseFloat(css.height) / 2;
  solid.push(box(x - w, y - h, x + w, y + h));
  return { width: o.width, height: o.height, text, solid, cards };
}

function draw(sheet, layer) {
  const { width, height, text, solid, cards } = measure(sheet);
  const clear = (b, most) => b.left >= 0 && b.right <= width && !text.some((t) => overlap(b, t))
    && (!overlap(b, cards) || b.top < cards.top - 36) // head and shoulders above the cards, or not there at all
    && solid.reduce((sum, s) => sum + overlap(b, s), 0) <= area(b) * most;
  let html = '';
  const person = (x, y, i, faces) => {
    const n = i % REACH.length, [back, front] = REACH[n].map((d) => d * SCALE);
    const b = faces > 0 ? box(x - back, y - TALL * SCALE, x + front, y) : box(x - front, y - TALL * SCALE, x + back, y);
    if (!clear(b, .5)) return false;
    const c = COLORS[(n + (n >> 2) * 2) % 4];
    html += `<use href="#crowd-${n}" fill="${c}" stroke="${c}" transform="translate(${x.toFixed(1)} ${y}) scale(${faces * SCALE} ${SCALE})"/>`;
    return true;
  };
  const pairs = Math.max(1, Math.floor(width / PAIR)), pitch = width / pairs;
  for (let row = 0, y = ROW; y <= height; row++, y += ROW) {
    const odd = row % 2, first = odd * 4;
    for (let k = 0; k < pairs - odd; k++) {
      const x = pitch * (k + .5 + odd / 2), i = first + (k % 2) * 2;
      const left = person(x - APART, y, i, 1), right = person(x + APART, y, i + 1, -1);
      const say = box(x - 13, y - 88, x + 13, y - 73);
      if ((left || right) && clear(say, 0)) html += `<use href="#crowd-say" transform="translate(${x.toFixed(1)} ${y - 81}) scale(${left ? .26 : -.26} .26)"/>`;
    }
    // Every other row has one person at each edge, facing in.
    if (odd) { person(EDGE, y, 4, 1); person(width - EDGE, y, 7, -1); }
  }
  layer.innerHTML = html;
}

export function addCrowd(sheet) {
  sheet.insertAdjacentHTML('afterbegin', `<div class="crowd" aria-hidden="true">${people}<svg></svg></div>`);
  const layer = sheet.querySelector('.crowd > svg:last-child');
  new ResizeObserver(() => draw(sheet, layer)).observe(sheet);
  document.fonts.ready.then(() => draw(sheet, layer));
}
