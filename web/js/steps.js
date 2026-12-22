// First steps: a few friendly tasks that tick themselves off.

import { el } from './util.js';
import { glyph } from './icons.js';

const STEPS = [
  ['Look around', 'Push the mouse to the edge of the screen or use the arrow keys. Turn the wheel to go nose to nose with an ant.', (d, m) => m.moved],
  ['Find your Great Mound', 'Click it, or press H.', (d) => d.sel?.icon === 'b0'],
  ['Hatch more Foragers', 'With the mound selected, press Q a few times. Keep them coming: they are your whole economy.', (d) => (d.sel?.queue?.length ?? 0) >= 2 || d.top.foragers >= 9],
  ['Bring in nectar', 'Drag a box around your Foragers and right-click a blossom.', (d) => d.top.crew[0] >= 3],
  ['Chew some grass', 'Send two or three Foragers to a grass stalk. Fibre goes into almost every building.', (d) => d.top.crew[1] >= 2],
  ['Give them shelter', 'Select a Forager, press Q for the colony page and pick the Brood Cell. Place it near the mound.', (d, m) => d.top.have[1] > m.start[1]],
  ['Shorten the way', 'Build a Nectary next to the blossoms, so that nobody has to walk far.', (d) => d.top.have[2] > 0],
  ['Raise an army', 'Build a Mandible Pit from the defence page (W) and hatch a few Biters.', (d) => d.top.have[6] > 0],
  ['Moult', 'With two different buildings of your instar standing and enough in store, select the Great Mound and moult into a Nymph.', (d) => d.top.age >= 1],
  ['Find your rival', 'Send your army out with attack-move (Q, then click the ground). Bring everything down that is not yours.', (d) => d.state.winner != null],
];

export class Steps {
  constructor(root, sound) {
    this.box = el('aside.plate', { id: 'steps' });
    this.box.hidden = true;
    root.append(this.box);
    this.sound = sound;
  }
  begin() { this.n = 0; this.memo = null; this.box.hidden = false; this.draw(); }
  end() { this.box.hidden = true; this.n = null; }
  draw() {
    const [title, text] = STEPS[this.n];
    this.box.replaceChildren(el('p.dim', {}, `First steps, ${this.n + 1} of ${STEPS.length}`), el('h3', {}, title), el('p', {}, text),
      el('div.row', {}, el('button.btn.tiny', { onclick: () => this.next() }, 'Skip'), el('button.btn.tiny', { onclick: () => this.end() }, 'I can manage')));
  }
  next() { if (++this.n >= STEPS.length) return this.end(); this.at = performance.now(); this.draw(); }
  /** Look at the latest report. */
  watch(d, outline) {
    if (this.n == null || !d.top?.have) return;
    this.memo ??= { start: [...d.top.have], from: [...outline] };
    this.memo.moved ||= Math.abs(outline[0] - this.memo.from[0]) + Math.abs(outline[5] - this.memo.from[5]) > 12;
    if (this.done || !STEPS[this.n][2](d, this.memo)) return;
    this.done = true;
    this.sound('research_done');
    this.box.querySelector('h3').insertAdjacentHTML('afterbegin', glyph('check'));
    this.box.classList.add('done');
    setTimeout(() => { this.done = false; this.box.classList.remove('done'); if (this.n != null) this.next(); }, 1300);
  }
}
