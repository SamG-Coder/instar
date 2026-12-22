// The field guide: every insect, mound and study, and how to play.

import { el, clock } from './util.js';
import { glyph, pic, emblem } from './icons.js';

const ico = (html) => el('span', { html }).firstChild;
const HOW = [
  ['The aim', ['Raise a colony from a single mound, moult through four instars and outlast everyone else.', 'A side also wins by keeping an Amber Monument standing for ten minutes, or every Amber Heart in its Shrines for eight, if the table allows it.']],
  ['The first minutes', ['Select your Great Mound (H) and keep Foragers hatching. They are the whole economy.', 'Send most of them to nectar first, a few to fibre. Put a Nectary next to blossoms and a Fibre Yard next to grass: short walks matter more than anything.', 'Every insect needs shelter. Build a Brood Cell before the count at the top turns red.', 'Moult at the Great Mound once you have two different buildings of your instar and enough in store. Each instar opens new mounds, insects and studies.']],
  ['Who beats whom', ['Pincers stop beetles. Beetles run down spitters. Spitters wear out slow infantry. Biters are cheap and good against buildings and Nasutes.', 'High ground helps whoever shoots down from it. Moss and tall grass hide little, but they do slow the view.', 'Siege animals break walls and mounds, and die quickly when something gets close.', 'Luminaries mend friends, sway enemies and are the only ones who can lift an Amber Heart.']],
  ['Commanding', ['Left button: select. Drag a box for many, double-click for all of a kind, Shift to add.', 'Right button: do the sensible thing. Move, gather, attack, build, enter, mend.', 'Shift with an order queues it. Ctrl with a number makes a group, the number recalls it, twice to go there.', 'The letters on the honeycomb are its keys, laid out like your keyboard. Esc goes back a step.']],
  ['Looking around', ['Arrow keys or the edge of the screen scroll. Hold the middle button to drag.', 'The wheel zooms in until you can count the hairs. Alt with the middle button turns the view, Backspace straightens it.', 'Full stop finds idle Foragers, comma idle soldiers: Shift takes all of them, Ctrl with the comma your whole army. Space jumps to the last alarm.', 'P pauses, plus and minus change the pace in a match against the computer. F10 opens the menu, Enter the chat.']],
];

export function guide(codex, start) {
  const list = el('div.index'), page = el('article');
  const name = (id) => codex.buildings[id].name;
  const cost = (c) => el('div.cost', { html: c.map((n, i) => (n ? `<span>${pic(`r${i}`)}${n}</span>` : '')).join('') });
  const stat = (i, label, v) => el('li', { title: label }, ico(glyph(i)), el('span', {}, label), el('b', {}, v));
  const tabs = {
    Colonies: () => codex.factions.map((f) => [emblem(f.id), f.name, () => [
      el('div.hero', { html: emblem(f.id) }), el('h2', {}, f.name, el('i', {}, f.people)), el('p', {}, f.blurb), el('ul.perks', {}, f.perks.map((p) => el('li', {}, p))),
      el('h3', {}, 'Champion'), line('u', codex.units[f.unique]), el('h3', {}, 'Secret study'), line('t', codex.techs[f.tech])]]),
    Insects: () => codex.units.map((u) => [pic(`u${u.id}`), u.name, () => [
      el('div.hero', { html: pic(`u${u.id}`) }), el('h2', {}, u.name, el('i', {}, u.class)), el('p', {}, u.desc), u.cost.some(Boolean) ? cost(u.cost) : '',
      el('ul.stats', {}, stat('hp', 'Health', u.hp), u.attack ? stat('attack', 'Attack', u.attack) : '', stat('armor', 'Armour / pierce', u.armor.join(' / ')), u.range > 1 ? stat('range', 'Range', +u.range.toFixed(1)) : '', stat('speed', 'Tiles a second', u.speed.toFixed(1)), u.at != null ? stat('clock', 'Hatches in', clock(u.time)) : ''),
      u.at != null ? el('p.dim', {}, `From the ${name(u.at)}, ${codex.ages[u.age]} instar.`) : el('p.dim', {}, 'Found in the wild.'),
      u.tiers.length ? el('p', {}, `Grows into: ${u.tiers.join(', then ')}.`) : '']]),
    Buildings: () => codex.buildings.map((b) => [pic(`b${b.id}`), b.name, () => [
      el('div.hero', { html: pic(`b${b.id}`) }), el('h2', {}, b.name), el('p', {}, b.desc), cost(b.cost),
      el('ul.stats', {}, stat('hp', 'Health', b.hp), stat('clock', 'One Forager builds it in', clock(b.time)), stat('box', 'Ground', b.size.join(' × '))),
      el('p.dim', {}, `${codex.ages[b.age]} instar${b.needs != null ? `, after a ${name(b.needs)}` : ''}.`),
      ...group('Raises', codex.units.filter((u) => u.at === b.id).map((u) => line('u', u))), ...group('Studies', codex.techs.filter((t) => t.at === b.id).map((t) => line('t', t)))]]),
    Studies: () => codex.techs.map((t) => [pic(`t${t.id}`), t.name, () => [
      el('div.hero', { html: pic(`t${t.id}`) }), el('h2', {}, t.name), el('p', {}, t.desc), cost(t.cost), el('ul.stats', {}, stat('clock', 'Takes', clock(t.time))),
      el('p.dim', {}, `At the ${name(t.at)}, ${codex.ages[t.age]} instar${t.needs != null ? `, after ${codex.techs[t.needs].name}` : ''}${t.faction != null ? `. ${codex.factions[t.faction].name} only` : ''}.`)]]),
    'How to play': () => HOW.map(([h, ps], i) => [glyph(['crown', 'home', 'attack', 'rally', 'eye'][i]), h, () => [el('h2', {}, h), ...ps.map((p) => el('p', {}, p))]]),
  };
  const line = (k, x) => el('button.line', { onclick: () => open(k === 'u' ? 'Insects' : 'Studies', codex[k === 'u' ? 'units' : 'techs'].indexOf(x)) }, ico(pic(k + x.id)), el('b', {}, x.name), el('span', {}, x.desc));
  const group = (title, rows) => (rows.length ? [el('h3', {}, title), ...rows] : []);
  const bar = el('div.tabs', {}, Object.keys(tabs).map((t) => el('button', { onclick: () => open(t, 0) }, t)));
  function open(tab, n) {
    [...bar.children].forEach((b) => b.setAttribute('aria-pressed', b.textContent === tab));
    const items = tabs[tab]();
    list.replaceChildren(...items.map(([i, t, f], k) => el('button', { onclick: () => choose(k), 'aria-pressed': k === n }, ico(i), el('span', {}, t))));
    const choose = (k) => { [...list.children].forEach((b, j) => b.setAttribute('aria-pressed', j === k)); page.replaceChildren(...items[k][2]().filter(Boolean)); page.scrollTop = 0; };
    choose(n);
    list.children[n]?.scrollIntoView({ block: 'nearest' });
  }
  open(start ?? 'How to play', start ? 0 : 1);
  return [bar, el('div.guide', {}, list, page)];
}
