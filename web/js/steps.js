// First steps: small tasks, one at a time. Each says exactly what to press,
// makes that button glow and ticks itself off. The rival sleeps meanwhile.

import { el, hand } from './util.js';
import { glyph } from './icons.js';

const MOUND = 0, CELL = 1, NECTARY = 2, PIT = 6, FORAGER = 0, BITER = 1;

const only = (d, icon) => d.sel?.icon === icon;
const picked = (d, unit) => only(d, `u${unit}`) || !!d.sel?.many?.some((u) => u[1] === unit);
const queued = (d, unit) => d.sel?.queue?.filter((q) => q.i === `u${unit}`).length ?? 0;
const moulting = (d) => d.top.moult != null || d.top.age >= 1;
const who = (d) => JSON.stringify(d.sel?.many?.map((u) => u[0]) ?? d.sel?.icon);
const home = ['Click your <b>Great Mound</b>, the big nest. The glowing button bottom left (<kbd>H</kbd>) finds it.', (d) => only(d, 'b0'), 'home'];
const worker = ['Click one of your <b>Foragers</b>, the small worker ants.', (d) => picked(d, FORAGER)];
const box = ['Hold the <b>left</b> mouse button and drag a box around a few <b>Foragers</b>, the small worker ants.', (d) => picked(d, FORAGER)];

/** Select a Forager, open a page, choose, place, wait. `begun` counts building sites. */
const build = (kind, name, page, where) => {
  const placed = (d, m) => d.top.begun[kind] > 0 || d.top.have[kind] > m.have[kind];
  const cell = (d) => d.card.some((c) => c.act === `build:${kind}`), aim = (d) => d.state.cursor === 'build';
  return [
    [worker[0], (d, m) => placed(d, m) || picked(d, FORAGER)],
    [`Press the glowing button <kbd>${page ? 'W' : 'Q'}</kbd> bottom right: <b>Build: ${page ? 'defence' : 'colony'}</b>.`, (d, m) => placed(d, m) || cell(d) || aim(d), `page:${page}`],
    [`Now press the glowing <b>${name}</b>.`, (d, m) => placed(d, m) || aim(d), `build:${kind}`],
    [where, placed],
    ['Wait until it is finished. More Foragers build faster: select them and right-click the building.', (d, m) => d.top.have[kind] > m.have[kind]],
  ];
};

// title, why, [what to do, when that is done, which button glows], what "Show me" shows, how far along
const STEPS = [
  { title: 'Look around', why: 'Take your time: your rival sleeps until these lessons are over.', show: 'home', todo: [
    ['Move the mouse to the <b>edge of the screen</b>, or hold an <b>arrow key</b>.', (d, m) => m.moved],
    ['Turn the <b>mouse wheel</b> to look closer or further away.', (d, m) => m.zoomed]] },
  { title: 'Hatch 3 Foragers', why: 'Foragers are your workers. They gather and build everything.', show: 'home', count: (d, m) => [m.hatched, 3], todo: [
    [home[0], (d, m) => m.hatched >= 3 || home[1](d), home[2]],
    ['Press the glowing button <kbd>Q</kbd> bottom right <b>three times</b>.', (d, m) => m.hatched >= 3, 'train:0']] },
  { title: 'Gather nectar', why: 'Nectar feeds every new insect.', show: 'blossom', count: (d) => [d.top.crew[0], 3], todo: [
    [box[0], (d) => d.top.crew[0] >= 3 || box[1](d)],
    ['<b>Right-click</b> a big fallen <b>flower</b>. Three Foragers should work there.', (d) => d.top.crew[0] >= 3]] },
  { title: 'Gather fibre', why: 'Nearly every building is made of fibre.', show: 'grass', todo: [
    ['Press the glowing button <b>zz</b> beside the little map. It picks a Forager that has nothing to do.', (d, m) => d.top.crew[1] >= 1 || picked(d, FORAGER) && who(d) !== m.who, 'idle'],
    ['<b>Right-click</b> tall <b>grass</b>. One Forager is enough for now.', (d) => d.top.crew[1] >= 1]] },
  { title: 'Build a Brood Cell', why: 'Insects need room to live. A Brood Cell has room for 8 more.', show: 'home',
    todo: build(CELL, 'Brood Cell', 0, '<b>Click</b> free ground near your mound to place it. Green means it fits.') },
  { title: 'Build a Nectary', why: 'Foragers bring nectar to the nearest Nectary. A short way means more nectar.', show: 'blossom',
    todo: build(NECTARY, 'Nectary', 0, '<b>Click</b> free ground right beside the <b>flowers</b>.') },
  { title: 'Build a Mandible Pit', why: 'This is where your soldiers hatch.', show: 'home',
    todo: build(PIT, 'Mandible Pit', 1, '<b>Click</b> free ground near your mound.') },
  { title: 'Hatch 4 Biters', why: 'Biters are your first soldiers.', show: 'pit', count: (d, m) => [m.biters, 4], todo: [
    ['Click your <b>Mandible Pit</b>.', (d, m) => m.biters >= 4 || only(d, `b${PIT}`)],
    ['Press the glowing <b>Biter</b> button <b>four times</b>. Not enough nectar? Wait a little, your Foragers bring more.', (d, m) => m.biters >= 4, `train:${BITER}`]] },
  { title: 'Moult', why: 'Your whole colony grows up, and new insects and buildings open.', show: 'home', todo: [
    ['Gather <b>500 nectar</b>, the first number at the top. Faster: press <b>zz</b> beside the little map and right-click a flower.', (d) => moulting(d) || d.top.res[0] >= 500],
    [home[0], (d) => moulting(d) || home[1](d), home[2]],
    ['Press the glowing button <b>Moult: Nymph</b>.', (d) => moulting(d), 'Moult'],
    ['Wait until it is done. Flowers run dry: meanwhile send Foragers without work (<b>zz</b>) to new ones.', (d) => d.top.age >= 1]] },
  { title: 'Defeat your rival', why: 'Your rival is awake now! Hatch more Biters first if you like: ten make it easy.', show: 'rival', todo: [
    ['Select your soldiers: hold <kbd>Ctrl</kbd> and press the glowing button beside the little map.', (d) => picked(d, BITER) && d.sel.count >= Math.min(3, d.top.biters), 'army'],
    ['Press <kbd>Q</kbd> (<b>Attack-move</b>), then <b>click</b> the rival\'s colony. "Show me" takes you there.', (d) => d.state.winner != null, 'amove']] },
];

// The same for fingers, which have no right button, no wheel and no keys.
const TOUCH = [
  [/Move the mouse to .*/, '<b>Drag</b> with one finger to look around.'],
  [/Turn the <b>mouse wheel<\/b>/, '<b>Pinch</b> with two fingers'],
  [/ \(<kbd>H<\/kbd>\)/, ''],
  [/Hold the <b>left<\/b> mouse button and drag a box/, 'Hold a finger still for a moment, then <b>drag a box</b>'],
  [/hold <kbd>Ctrl<\/kbd> and press/, 'press'],
  [/<kbd>[A-Z]<\/kbd> \(<b>(.*?)<\/b>\)/, 'the glowing <b>$1</b>'],
  [/button <kbd>[A-Z]<\/kbd>/, 'button'],
  [/right-click/g, 'tap'], [/Right-click/g, 'Tap'], [/click/g, 'tap'], [/Click/g, 'Tap'],
];
const words = (text) => (hand.fingers ? TOUCH.reduce((t, [a, b]) => t.replace(a, b), text) : text);

export class Steps {
  constructor(hud, game, sound) {
    Object.assign(this, { hud, game, sound });
    this.box = el('aside.plate', { id: 'steps' });
    this.box.hidden = true;
    hud.root.append(this.box);
  }
  begin() { this.n = 0; this.memo = null; this.done = false; this.box.classList.remove('done'); this.box.hidden = false; this.hud.root.classList.add('lesson'); this.draw(); }
  end() {
    if (this.n != null) this.game.rouse();
    this.box.hidden = true;
    this.hud.root.classList.remove('lesson');
    this.n = null;
    this.glow(null);
  }
  draw() {
    const s = STEPS[this.n];
    this.list = el('ol');
    this.now = '';
    this.tally = el('b.tally_');
    this.box.replaceChildren(el('p.dim', {}, `First steps: ${this.n + 1} of ${STEPS.length}`), el('h3', {}, el('span', {}, s.title), this.tally), el('p', {}, s.why), this.list,
      el('div.does', {}, el('button.btn.gold', { onclick: () => this.game.show_spot(s.show) }, 'Show me'),
        el('button.btn', { onclick: () => this.next() }, 'Skip'), el('button.btn', { onclick: () => this.end() }, 'End lessons')));
  }
  next() {
    if (this.n == null) return;
    if (++this.n >= STEPS.length) return this.end();
    if (this.n === STEPS.length - 1) this.game.rouse();
    this.memo = null;
    this.draw();
    this.watch(this.last);
  }
  /** Every picture: has the view been moved, or brought closer? */
  look(game) {
    if (this.n !== 0 || !this.memo) return;
    const o = game.outline(), wide = Math.hypot(o[2] - o[0], o[3] - o[1]), x = (o[0] + o[4]) / 2, y = (o[1] + o[5]) / 2;
    const m = this.memo, was = m.eye;
    m.eye = { wide, x, y };
    m.wide ??= wide;
    m.zoomed ||= Math.abs(wide / m.wide - 1) > 0.04;
    // Zooming shifts the middle a little as well, so only a steady size counts as moving.
    if (was && Math.abs(wide / was.wide - 1) < 0.0005) m.way = (m.way ?? 0) + Math.hypot(x - was.x, y - was.y);
    m.moved ||= m.way > 2;
  }
  /** Look at the latest report. */
  watch(d) {
    if (this.n == null || !d?.top?.have) return;
    this.last = d;
    const s = STEPS[this.n];
    const m = this.memo ??= { have: [...d.top.have], who: who(d), foragers: d.top.foragers, hatched: 0, biters: 0 };
    m.hatched = Math.max(m.hatched, d.top.foragers - m.foragers + (only(d, `b${MOUND}`) ? queued(d, FORAGER) : 0));
    m.biters = Math.max(m.biters, d.top.biters + (only(d, `b${PIT}`) ? queued(d, BITER) : 0));
    if (this.done) return;
    // The first thing still to do is the one that counts.
    const ticks = s.todo.map((t) => !!t[1](d, m)), at = ticks.indexOf(false);
    const c = s.count?.(d, m), tally = c ? `${Math.max(0, Math.min(c[0], c[1]))} / ${c[1]}` : '';
    const now = ticks.join() + tally + hand.fingers;
    if (now !== this.now) {
      this.now = now;
      this.tally.textContent = tally;
      this.list.innerHTML = s.todo.map(([text], i) => `<li class="${ticks[i] ? 'ticked' : i === at ? 'next' : ''}"><i>${ticks[i] ? glyph('check') : i + 1}</i><span>${words(text).replace(/<kbd>([A-Z])<\/kbd>/g, (_, k) => `<kbd>${this.hud.label(k)}</kbd>`)}</span></li>`).join('');
    }
    this.glow(at < 0 ? null : s.todo[at][2]);
    if (at >= 0) return;
    this.done = true;
    this.sound('research_done');
    this.box.classList.add('done');
    setTimeout(() => { this.done = false; this.box.classList.remove('done'); this.next(); }, 1300);
  }
  /** Make the button to press stand out: an order by its action, or the start of its name. */
  glow(what) {
    for (const { b, item } of this.hud.slots) b.classList.toggle('glow', !!what && !!item && (item.act === what || item.name.startsWith(what)));
    for (const b of this.hud.mapbox.querySelectorAll('.hexb')) b.classList.toggle('glow', !!what && b.dataset.act === what);
  }
}
