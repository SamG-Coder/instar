// Everything that is not the match itself: title, table, guide, settings, saves,
// the closing account.

import { $, el, clock, pick, roman } from './util.js';
import { glyph, pic, emblem, POINTERS } from './icons.js';
import { settings, saves, lastMatch, secret } from './store.js';
import { lonely, roomless } from './net.js';
import { lines } from './chart.js';
import { guide } from './guide.js';

const icon = (name, cls) => el('span.ico', { html: glyph(name, cls) });
const select = (value, options, onchange, props = {}) => {
  const s = el('select', { onchange: () => onchange(s.value), ...props }, options.map(([v, t, off]) => el('option', { value: v, disabled: !!off }, t)));
  s.value = value;
  return s;
};
const button = (text, onclick, cls = '', ico) => el(`button.btn${cls}`, { onclick }, ico ? icon(ico) : '', text);

const LEVELS = [['ai0', 'Computer, gentle'], ['ai1', 'Computer, standard'], ['ai2', 'Computer, hard'], ['ai3', 'Computer, merciless']];

export class Menu {
  /** hooks: start, resume, quit, save, load, sound, stats */
  constructor(root, game, codex, wire, hooks) {
    Object.assign(this, { root, game, codex, wire, hooks });
    this.colors = codex.colors.map((c) => `rgb(${c.rgb.join(' ')})`);
    this.name = null;
    root.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest('.btn,.entry') && !e.target.closest('.btn,.entry').contains(e.relatedTarget)) hooks.sound('hover'); });
    root.addEventListener('click', (e) => { if (e.target.closest('button')) hooks.sound('click'); });
  }

  /** Show a screen, or nothing. */
  show(name, arg) {
    this.name = name;
    this.root.hidden = !name;
    this.root.dataset.screen = name ?? '';
    this.popup?.remove();
    if (!name) { this.root.replaceChildren(); return; }
    this.root.replaceChildren(this[`page_${name}`](arg));
    $('[autofocus]', this.root)?.focus();
  }
  back() { this.hooks.inGame() ? this.show('pause') : this.show('main'); }

  frame(title, body, { foot, wide, onback = () => this.back() } = {}) {
    return el(`section.sheet.plate${wide ? '.wide' : ''}`, {},
      el('header', {}, el('button.btn.round', { onclick: onback, title: 'Back', 'aria-label': 'Back' }, icon('back')), el('h1', {}, title)),
      el('div.body', {}, body), foot ? el('footer', {}, foot) : '');
  }

  // ---------------------------------------------------------- title

  page_main() {
    const entry = (title, sub, f, cls = '') => el(`button.entry${cls}`, { onclick: f }, el('b', {}, title), el('span', {}, sub));
    const steps = (cls) => entry('First steps', 'A short, friendly match that shows you around', () => this.hooks.tutorial(), cls);
    const last = lastMatch.get();
    const page = el('div.main', {},
      el('h1.logo', {}, el('img', { src: 'assets/ui/title.avif', alt: 'INSTAR', onerror: (e) => e.target.replaceWith('INSTAR') }), el('span', {}, 'Kingdoms of the Leaf Litter')),
      el('nav', {},
        last?.code ? entry('Return to your match', `Room ${last.code} may still be running`, () => this.rejoin(last.code), '.hot') : '',
        entry('Skirmish', 'Your colony against the computer', () => this.openTable(false)),
        entry('Multiplayer', 'Browser to browser, two to eight players', () => this.show('online')),
        entry('Load a match', 'Pick up where you left off', () => this.show('load')),
        settings.get('first') ? '' : steps(),
        entry('Field guide', 'Insects, mounds, studies and how to play', () => this.show('guide')),
        entry('Settings', 'Picture, sound and controls', () => this.show('settings'))),
      el('p.foot', {}, 'Every insect, sound and tune in here was made by code.'));
    if (settings.get('first')) $('nav', page).prepend(steps('.hot'));
    return page;
  }

  // ---------------------------------------------------------- multiplayer

  page_online(arg = {}) {
    const code = el('input.code', { maxlength: 4, placeholder: 'CODE', autocomplete: 'off', spellcheck: false, value: arg.code ?? '', 'aria-label': 'Room code', autofocus: true, oninput: () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); go.disabled = code.value.length !== 4; }, onkeydown: (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); } });
    const go = button('Join', () => this.join(code.value), '.gold');
    go.disabled = code.value.length !== 4;
    const list = el('div.rooms', {}, el('p.dim', {}, 'Looking for open rooms…')), alone = roomless();
    const fill = async () => {
      if (!list.isConnected && list.childElementCount > 1) return;
      try {
        const rooms = await this.wire.list();
        list.replaceChildren(...(rooms.length ? rooms.map((r) => el('button.room', { onclick: () => this.join(r.code) }, el('b', {}, String(r.info.name ?? '')), el('span', {}, `${r.info.players} of ${r.info.seats} seats, ${this.codex.maps[r.info.map]?.name ?? ''}`), el('kbd', {}, r.code))) : [el('p.dim', {}, 'No public rooms right now. Host one and invite a friend.')]));
      } catch (e) { list.replaceChildren(el('p.dim', {}, e.message)); }
      this.later = setTimeout(() => this.name === 'online' && fill(), 4000);
    };
    clearTimeout(this.later);
    if (!alone) fill();
    const name = el('input', { value: settings.get('name'), maxlength: 20, spellcheck: false, 'aria-label': 'Your name', onchange: () => settings.set('name', name.value.trim() || settings.get('name')) });
    const note = el('textarea', { rows: 3, placeholder: 'Paste the invitation here', spellcheck: false, value: arg.invitation ?? '', 'aria-label': 'Invitation' });
    const reply = el('div.reply');
    const answer = async () => {
      reply.replaceChildren(el('p.dim', {}, 'Preparing your reply…'));
      try {
        const { reply: text, joined } = await this.wire.answer(note.value);
        reply.replaceChildren(el('p', {}, 'Send this reply back to your friend. The table opens as soon as they paste it.'), this.copyBox(text));
        joined.then(() => this.show('table', { online: true })).catch((e) => this.name === 'online' && this.trouble(e.message));
      } catch (e) { reply.replaceChildren(el('p.bad', {}, e.message)); }
    };
    const byHand = [note, button('Make my reply', answer, alone ? '.gold' : ''), reply];
    if (arg.invitation) answer();
    const you = el('div.card', {}, el('h2', {}, 'Your name'), name, el('h2', {}, 'Host a match'),
      el('p.dim', {}, `You set the table and ${alone ? 'send each friend an invitation' : 'get a code for your friends'}. The match runs directly between your browsers.`), button('Host a match', () => this.openTable(true), '.gold'));
    if (alone) return this.frame('Multiplayer', [el('div.cols', {}, you, el('div.card', {}, el('h2', {}, 'Join a friend'), el('p.dim', {}, 'Open the invitation link they sent you, or paste it here. Then send them the reply.'), byHand))]);
    return this.frame('Multiplayer', [
      el('div.cols', {}, you,
        el('div.card', {}, el('h2', {}, 'Join with a code'), el('div.joinrow', {}, code, go), el('h2', {}, 'Open rooms'), list)),
      el('details', { open: !!arg.invitation }, el('summary', {}, 'Invited by hand, without a room code?'), el('p.dim', {}, 'Paste what your friend sent you, then send the reply back to them.'), byHand)]);
  }
  copyBox(text) {
    const t = el('textarea.copy', { rows: 4, readOnly: true, value: text, onfocus: () => t.select() });
    const b = button('Copy', async () => { try { await navigator.clipboard.writeText(text); } catch { t.select(); document.execCommand('copy'); } b.lastChild.textContent = 'Copied'; setTimeout(() => (b.lastChild.textContent = 'Copy'), 1500); }, '', 'copy');
    return el('div.copybox', {}, t, b);
  }

  async join(code) {
    this.busy(`Joining ${code}…`, () => { this.wire.reset(); this.show('online', { code }); });
    try {
      await this.wire.join(code);
      this.show('table', { online: true });
    } catch (e) {
      if (this.name !== 'busy') return;
      this.show('online', { code });
      this.trouble(e.message);
    }
  }
  async rejoin(code) {
    this.busy('Finding your colony…', () => { this.wire.reset(); lastMatch.clear(); this.show('main'); });
    if (!(await this.wire.rejoin(code)) && this.name === 'busy') {
      lastMatch.clear();
      this.show('main');
      this.trouble('That match is over, or nobody is left to let you in.');
    }
  }
  busy(text, cancel) {
    this.waiting = { text, cancel };
    this.show('busy');
  }
  page_busy() {
    return el('section.sheet.plate.small', {}, el('div.spin', { html: emblem(0) }), el('p', {}, this.waiting.text), button('Cancel', this.waiting.cancel));
  }
  trouble(text) {
    this.hooks.sound('error');
    const p = el('div.toast.plate', { role: 'alert' }, text);
    this.toast?.remove();
    this.toast = p;
    document.body.append(p);
    setTimeout(() => p.remove(), 7000);
  }
  ask(text, yes, f, no = 'Cancel') {
    const d = el('dialog.plate', { onclose: () => d.remove() }, el('p', {}, text), el('div.row', {}, button(no, () => d.close()), button(yes, () => { d.close(); f(); }, '.gold')));
    document.body.append(d);
    d.showModal();
  }

  // ---------------------------------------------------------- the table

  async openTable(online) {
    this.game.table_open(settings.get('name'), secret(), Math.floor(Math.random() * 2 ** 31));
    if (online) {
      // Whoever has the code finds a seat; those left over do not take part.
      for (let i = 1; i < 8; i++) this.set('kind', 'open', i);
      this.show('table', { online });
      try { await this.wire.host(); } catch (e) { this.trouble(e.message); }
      if (this.name === 'table') this.draw_table();
    } else {
      this.show('table', { online });
    }
  }
  set(k, v, seat) { this.game.table_edit(JSON.stringify({ k, v, seat })); }

  page_table({ online }) {
    this.online = online;
    this.tableKey = '';
    this.log ??= [];
    if (!online) this.log = [];
    const box = el('div');
    this.tableBox = box;
    queueMicrotask(() => this.draw_table());
    return box;
  }
  /** The table changed, or we did. */
  draw_table() {
    if (this.name !== 'table') return;
    const t = JSON.parse(this.game.table());
    if (!t) return;
    const typed = $('.talk input', this.tableBox)?.value ?? '', talking = document.activeElement === $('.talk input', this.tableBox);
    if (this.online && this.wire.hosting) this.publish(t);
    const { isHost } = t, humans = t.seats.filter((s) => s.kind === 'human').length;
    const taken = new Set(t.seats.filter((s) => s.kind === 'human' || s.kind.startsWith('ai')).map((s) => s.color));
    const rows = t.seats.map((s, i) => {
      const here = s.kind === 'human' || s.kind.startsWith('ai'), mine = i === t.me, may = mine || (isHost && s.kind.startsWith('ai'));
      if (!here && !isHost && s.kind === 'closed') return '';
      const kinds = [...(this.online ? [['open', 'Open seat']] : []), ['closed', 'Closed'], ...LEVELS];
      const who = mine && !this.online ? select(this.hooks.watching() ? 1 : 0, [[0, s.name], [1, 'Computer (just watch)']], (v) => this.hooks.watching(+v === 1), { 'aria-label': 'Who leads this colony' })
        : s.kind === 'human' ? el('span.name', {}, s.name, i === t.host && this.online ? el('span.tag', { title: 'Host', html: glyph('crown') }) : '')
        : isHost ? select(s.kind, kinds, (v) => this.set('kind', v, i), { 'aria-label': `Seat ${i + 1}` })
          : el('span.name.dim', {}, here ? s.name : 'Open seat');
      const kick = s.kind === 'human' && isHost && !mine ? el('button.btn.round.tiny', { title: 'Close this seat', onclick: () => this.set('kind', 'open', i) }, icon('delete')) : '';
      return el(`div.seat${here ? '' : '.empty'}${mine ? '.mine' : ''}`, { style: { '--pc': this.colors[s.color] } },
        el('i.no', {}, i + 1), el('div.who', {}, who, kick),
        here ? select(s.faction, [[-1, 'Any colony'], ...this.codex.factions.map((f) => [f.id, f.name])], (v) => this.set('faction', +v, i), { disabled: !may, 'aria-label': 'Colony' }) : el('span'),
        here ? el('button.swatch', { disabled: !may, title: this.codex.colors[s.color].name, 'aria-label': `Colour: ${this.codex.colors[s.color].name}`, onclick: (e) => this.palette(e.currentTarget, taken, (c) => this.set('color', c, i)) }) : el('span'),
        here ? select(s.team, t.seats.map((_, k) => [k, `Team ${k + 1}`]), (v) => this.set('team', +v, i), { disabled: !may, 'aria-label': 'Team' }) : el('span'),
        s.kind === 'human' && this.online ? (i === t.host ? el('span.dim', {}, 'Host') : el(`span.ready${s.ready ? '.yes' : ''}`, { title: `${s.ping} ms` }, s.ready ? icon('check') : `${s.ping || '…'} ms`)) : el('span'));
    });
    const f = this.codex.factions[t.seats[t.me]?.faction];
    const u = f && this.codex.units[f.unique];
    const about = f ? el('div.colony', {}, el('div.crest', { html: emblem(f.id) }), el('div', {}, el('h2', {}, f.name, el('i', {}, f.people)), el('p', {}, f.blurb), el('ul', {}, f.perks.map((p) => el('li', {}, p)))), el('div.unique', { html: pic(`u${f.unique}`), title: u.desc }, ''))
      : el('div.colony', {}, el('div.crest', { html: emblem(9) }), el('div', {}, el('h2', {}, 'Any colony'), el('p', {}, 'Chance decides which people you lead. Choose a colony in your row to read about it.')));
    const opt = (label, node) => el('label.opt', {}, el('span', {}, label), node);
    const sel = (k, v, list, num = true) => select(v, list, (x) => this.set(k, num ? +x : x), { disabled: !isHost });
    const flag = (k, v) => el('input', { type: 'checkbox', checked: v, disabled: !isHost, onchange: (e) => this.set(k, e.target.checked) });
    const map = this.codex.maps[t.map];
    const rules = el('div.rules', {},
      this.sample(t.map),
      opt('Ground', sel('map', t.map, this.codex.maps.map((m) => [m.id, m.name]))),
      el('p.dim', {}, map.desc),
      opt('Size', sel('size', t.size, [[0, 'Automatic'], [96, 'Tiny'], [120, 'Small'], [144, 'Medium'], [168, 'Large'], [200, 'Huge']])),
      opt('Stores', sel('start', t.start, [[0, 'Lean'], [1, 'Ample'], [2, 'Overflowing']])),
      opt('First instar', sel('startAge', t.startAge, this.codex.ages.map((a, i) => [i, `${roman(i)}. ${a}`]))),
      opt('Colony limit', sel('popCap', t.popCap, [75, 100, 150, 200, 250, 300].map((n) => [n, n]))),
      opt('Pace', sel('speed', t.speed, [[10, 'Calm, 1×'], [15, 'Normal, 1.5×'], [17, 'Brisk, 1.7×'], [20, 'Fast, 2×']])),
      opt('Win by Hearts or Monument', flag('standard', t.standard)),
      opt('Ground known from the start', flag('explored', t.explored)));
    const chat = this.online ? el('div.talk', {}, el('div.log', {}, this.log.map((m) => el('p', {}, el('b', { style: { color: this.colors[m.color] } }, m.name), ` ${m.text}`))),
      el('input', { maxlength: 200, placeholder: 'Say something', 'aria-label': 'Message', value: typed, onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const v = e.target.value; e.target.value = ''; this.game.chat(false, v); } } })) : '';
    const code = this.wire.code;
    const room = !this.online ? '' : el('div.roombar', {},
      code ? [el('span', {}, 'Room'), el('b.big', {}, code), button('Copy link', (e) => this.copyLink(e.currentTarget), '', 'copy')] : isHost ? el('span.dim', {}, roomless() ? 'Every friend gets an invitation of their own.' : 'No room code: invite by hand.') : '',
      isHost ? button(roomless() ? 'Invite a friend' : 'Invite by hand', () => this.inviteByHand(), roomless() ? '.gold' : '', 'chat') : '',
      isHost && code ? el('label.opt.inline', {}, el('input', { type: 'checkbox', checked: !!this.public, onchange: (e) => { this.public = e.target.checked; this.publish(JSON.parse(this.game.table())); } }), el('span', {}, 'Show in the list of rooms')) : '',
      isHost && lonely() && !this.wire.at && !settings.get('meet') ? el('p.dim', {}, 'This page is served to your computer only. Start the server with --lan so that others on your network can open it, or invite by hand.') : '');
    const me = t.seats[t.me];
    const go = isHost ? button(this.online ? 'Start the match' : 'Begin', () => { const why = this.game.table_start(); if (why) this.trouble(why); }, '.gold.big')
      : button(me?.ready ? 'Not ready after all' : 'Ready', () => this.set('ready', !me.ready, t.me), me?.ready ? '.big' : '.gold.big', me?.ready ? null : 'check');
    if (isHost) go.disabled = !!t.why;
    const leave = () => { const f = () => { this.wire.leave(); this.log = []; this.show(this.online ? 'online' : 'main'); }; this.online && humans > 1 ? this.ask(isHost ? 'Close this room? Everyone will be sent away.' : 'Leave this room?', 'Leave', f) : f(); };
    const page = this.frame(this.online ? 'The table' : 'Skirmish', [room, el('div.table', {}, el('div', {}, el('div.seats', {}, rows), about, chat), rules)],
      { wide: true, onback: leave, foot: [el('span.why', {}, isHost ? t.why ?? '' : 'The host starts the match when everyone is ready.'), go] });
    const scroll = $('.body', this.tableBox)?.scrollTop ?? 0;
    this.tableBox.replaceChildren(page);
    $('.body', page).scrollTop = scroll;
    const log = $('.talk .log', page);
    if (log) log.scrollTop = 1e6;
    if (talking) $('.talk input', page).focus();
  }
  palette(anchor, taken, f) {
    this.popup?.remove();
    const b = anchor.getBoundingClientRect();
    this.popup = el('div.palette.plate', { style: { left: `${b.left}px`, top: `${b.bottom + 6}px` } }, this.codex.colors.map((c, i) => el(`button.swatch${taken.has(i) ? '.taken' : ''}`, { title: c.name + (taken.has(i) ? ' (swap)' : ''), style: { '--pc': this.colors[i] }, onclick: () => { this.popup.remove(); f(i); } })));
    document.body.append(this.popup);
    setTimeout(() => addEventListener('pointerdown', (e) => { if (!e.target.closest('.palette')) this.popup?.remove(); }, { once: true }));
  }
  /** An example of the chosen ground, not the one that will be played. */
  sample(kind) {
    this.samples ??= new Map();
    let c = this.samples.get(kind);
    if (!c) {
      const px = this.hooks.sample(kind), n = Math.sqrt(px.length / 4), low = el('canvas', { width: n, height: n });
      low.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), n, n), 0, 0);
      c = el('canvas.sample', { width: 360, height: 360, title: 'An example of this kind of ground' });
      const g = c.getContext('2d'), k = 360 / (2 * n);
      g.setTransform(k, k, -k, k, 180, 0);
      g.imageSmoothingQuality = 'high';
      g.drawImage(low, 0, 0);
      this.samples.set(kind, c);
    }
    return c;
  }
  publish(t) {
    const seats = t.seats.filter((s) => s.kind !== 'closed');
    const info = this.public && !t.started ? { name: t.seats[t.host].name, players: seats.filter((s) => s.kind !== 'open').length, seats: seats.length, map: t.map } : null;
    const key = JSON.stringify(info);
    if (key !== this.told) { this.told = key; this.wire.tell(info); }
  }
  link() { return `${(lonely() && this.wire.at) || location.origin + location.pathname}#${this.wire.code}`; }
  async copyLink(b) {
    try { await navigator.clipboard.writeText(this.link()); b.lastChild.textContent = 'Copied'; } catch { prompt('Send this link to your friends:', this.link()); }
    setTimeout(() => { if (b.isConnected) b.lastChild.textContent = 'Copy link'; }, 1500);
  }
  async inviteByHand() {
    const head = () => el('h2', {}, roomless() ? 'Invite a friend' : 'Invite by hand');
    const d = el('dialog.plate.hand', { onclose: () => d.remove() }, head(), el('p', {}, 'Preparing an invitation…'));
    document.body.append(d);
    d.showModal();
    const text = await this.wire.invite();
    const back = el('textarea', { rows: 3, spellcheck: false, placeholder: 'Paste the reply here', 'aria-label': 'Reply' });
    const say = el('p.bad');
    // Nobody else can open a page that only this computer sees, so there the bare text has to do.
    const [what, box] = lonely() ? ['1. Send this text to one friend. They open Multiplayer and paste it under "Invited by hand".', text]
      : ['1. Send this link to one friend. The game opens and gives them a reply to send back.', `${location.origin + location.pathname}#${text}`];
    d.replaceChildren(head(), el('p', {}, what), this.copyBox(box),
      el('p', {}, '2. Paste the reply they send back.'), back, say,
      el('div.row', {}, button('Close', () => d.close()), button('Connect', async () => { say.textContent = 'Connecting…'; try { await this.wire.finish(back.value); d.close(); } catch (e) { say.textContent = e.message; } }, '.gold')));
  }
  heard(m) { this.log ??= []; this.log.push(m); if (this.log.length > 60) this.log.shift(); this.draw_table(); }

  // ---------------------------------------------------------- guide, settings, saves

  page_guide(arg) { return this.frame('Field guide', guide(this.codex, arg), { wide: true }); }

  page_settings() {
    const row = (label, node, hint, cls = '') => el(`label.opt${cls}`, {}, el('span', {}, label, hint ? el('small', {}, hint) : ''), node);
    const choice = (k, list) => select(settings.get(k), list, (v) => settings.set(k, isNaN(+v) ? v : +v));
    const slide = (k, max = 1, min = 0) => el('input', { type: 'range', min, max, step: 0.05, value: settings.get(k), oninput: (e) => settings.set(k, +e.target.value) });
    const tick = (k) => el('input', { type: 'checkbox', checked: settings.get(k), onchange: (e) => settings.set(k, e.target.checked) });
    const name = el('input', { value: settings.get('name'), maxlength: 20, onchange: () => settings.set('name', name.value.trim() || settings.get('name')) });
    const full = button(document.fullscreenElement ? 'Leave full screen' : 'Full screen', async () => { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); full.lastChild.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }, '', 'full');
    const meet = el('input', { spellcheck: false, value: settings.get('meet'), placeholder: 'example.org or 192.168.1.5:8790', onchange: () => settings.set('meet', meet.value.trim()) });
    const ice = el('textarea', { rows: 2, spellcheck: false, value: settings.get('ice'), placeholder: 'turn:example.org name password', onchange: () => settings.set('ice', ice.value) });
    return this.frame('Settings', el('div.cols', {},
      el('div.card', {}, el('h2', {}, 'Picture'),
        row('Quality', choice('quality', [[-1, 'Automatic'], [0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Lavish']])),
        row('Textures', choice('textures', [[0, 'Full'], [512, 'Half'], [256, 'Small']]), 'Takes effect after reloading'),
        row('Light', choice('mood', this.codex.moods.map((m, i) => [i, m]))),
        row('Interface size', slide('scale', 1.4, 0.7)),
        row('Cursor', choice('pointer', Object.entries(POINTERS).map(([k, [name]]) => [k, name]))),
        row('Cursor size', choice('pointersize', [[0.75, 'Small'], [1, 'Normal'], [1.5, 'Large'], [2, 'Huge']]), 'Not for your computer\u2019s own cursor'),
        row('Health bars on everyone', tick('bars')),
        row('Real spiders', tick('spiders'), 'Off: friendly pebbles with eyes instead'), full),
      el('div.card', {}, el('h2', {}, 'Sound'), row('Effects', slide('sound')), row('Music', slide('music')), row('Nature', slide('nature')),
        el('h2', {}, 'Controls'), row('Scroll at the screen edge', tick('edge')), row('Scroll speed', slide('pace', 2, 0.4)), row('Your name', name)),
      el('div.card', {}, el('h2', {}, 'Connections'), row('Ask public STUN servers for a route', tick('stun'), 'Needed to play over the internet. They see your address, nothing else.'),
        row('More servers', ice, 'One per line, for strict firewalls', '.tall'),
        row('Meeting point', meet, 'Where rooms are kept. Empty: at the address of this page.', '.tall'))));
  }

  page_load() {
    const list = el('div.saves', {}, el('p.dim', {}, 'Looking…'));
    const fill = async () => {
      const all = await saves.list();
      list.replaceChildren(...(all.length ? all.map((s) => el('div.save', {},
        el('button.room', { onclick: async () => { try { this.hooks.load(await saves.get(s.id)); } catch (e) { this.trouble(String(e.message ?? e)); } } }, el('b', {}, s.title), el('span', {}, `${s.map}, ${clock(s.time)} played`), el('time', {}, new Date(s.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))),
        el('button.btn.round.tiny', { title: 'Delete', 'aria-label': 'Delete', onclick: () => this.ask(`Delete "${s.title}"?`, 'Delete', async () => { await saves.drop(s.id); fill(); }) }, icon('delete')))) : [el('p.dim', {}, 'Nothing saved yet. Matches against the computer are saved every few minutes, and whenever you ask.')]));
    };
    fill();
    return this.frame('Load a match', list);
  }

  // ---------------------------------------------------------- during a match

  page_pause() {
    const on = this.hooks.online(), over = this.hooks.over();
    const leave = () => this.ask(on ? 'Leave the match? The computer will take over your colony.' : 'Leave the match? Save it first if you want to return.', 'Leave', () => this.hooks.quit());
    return el('section.sheet.plate.small', {}, el('h1', {}, 'INSTAR'), el('nav.stack', {},
      button(this.game.who() < 255 ? 'Back to the colony' : 'Keep watching', () => this.hooks.resume(), '.gold'),
      !on && !over ? button('Save', async () => { await this.hooks.save(); this.trouble('Saved.'); }) : '',
      button('Field guide', () => this.show('guide')), button('Settings', () => this.show('settings')),
      !over && this.game.who() < 255 ? button('Resign', () => this.ask('Give up the match?', 'Resign', () => { this.hooks.resume(); this.game.resign(); })) : over ? button('The closing account', () => this.show('end')) : '',
      button('Leave the match', leave)));
  }

  tribute(to, player, may) {
    const d = el('dialog.plate', { onclose: () => d.remove() }, el('h2', {}, `Send to ${player.name}`),
      el('p.dim', {}, may ? 'A quarter more is lost on the way.' : 'Only an Exchange can send goods. Build one first.'),
      el('div.gifts', {}, this.codex.res.map((r, i) => el('div', {}, el('span', { html: pic(`r${i}`) }, r), [100, 500].map((n) => { const b = button(String(n), () => this.game.tribute(to, i, n)); b.disabled = !may; return b; })))),
      el('div.row', {}, button('Done', () => d.close(), '.gold')));
    document.body.append(d);
    d.showModal();
  }

  // ---------------------------------------------------------- the end

  page_end() {
    const r = JSON.parse(this.game.result()), me = r.players[r.me];
    const won = me && r.winner === me.team, done = r.winner != null;
    const title = !me ? 'The match is over' : won ? 'Victory' : done || !me.alive ? 'Defeat' : 'So far';
    const list = [...r.players].sort((a, b) => b.score - a.score);
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const best = (f) => Math.max(...r.players.map(f));
    const cols = [
      ['Score', (p) => p.score], ['Gathered', (p) => sum(p.gathered)], ['Raised', (p) => p.made], ['Lost', (p) => p.lost, true], ['Defeated', (p) => p.kills], ['Razed', (p) => p.razed],
      ['Studies', (p) => p.techs], ['Most Foragers', (p) => p.peakForagers], ['Largest army', (p) => p.peakArmy], ['Ground seen', (p) => p.explored, false, '%'],
    ];
    const table = el('table.tally', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Colony'), cols.map((c) => el('th', {}, c[0])))),
      el('tbody', {}, list.map((p) => el(`tr${p === me ? '.me' : ''}`, { style: { '--pc': this.colors[p.color] } }, el('th', {}, el('i.chip'), p.name, p.won ? el('span.tag', { html: glyph('crown') }) : ''),
        cols.map(([, f, low, unit = '']) => { const v = f(p); return el(!low && v && v === best(f) ? 'td.top' : 'td', {}, v + unit); })))));
    const what = [['Score', 0], ['Foragers', 1], ['Army', 2]];
    const plot = el('div');
    const tabs = el('div.tabs', {}, what.map(([t, i]) => el('button', { onclick: () => draw(i) }, t)));
    const draw = (i) => {
      [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      const series = r.players.map((p) => ({ name: p.name, color: this.colors[p.color], me: p === me, values: p.timeline.map((x) => x[i]) }));
      plot.replaceChildren(series.some((s) => s.values.length > 1) ? lines(series, 20, what[i][0]) : el('p.dim', {}, 'The match was too short to draw.'));
    };
    draw(0);
    return el('section.sheet.plate.wide.end', { data: { won: won ? 1 : 0 } }, el('header', {}, el('h1', {}, title), el('p.dim', {}, `${r.map}, ${clock(r.time)}`)),
      el('div.body', {}, el('div.scroll', {}, table), tabs, plot),
      el('footer', {}, button('Keep watching', () => this.hooks.resume()), button('To the title', () => this.hooks.quit(), '.gold')));
  }
}
