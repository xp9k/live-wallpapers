'use strict';
// Watches the animals picture by picture, without a browser: 24 moments a second of their life by day and by night.
// Used by verify.cjs. By hand it tells the largest value of every kind, and where it was seen:
//   node build/motion.cjs [--hours=12,22] [--seconds=1200] [--animals=many] [--only=cat,fox] [--top=8]
// The birds are painted by shaders: nobody needs them here.
require('node:module').registerHooks({load: (url, context, next) => /\.(vert|frag|glsl)$/.test(url) ? {format: 'module', source: 'export default ""', shortCircuit: true} : next(url, context)});
const {owl} = require('../src/modules/birds/owl.js');
const {cat} = require('../src/modules/animals/cat.js');
const {rabbit} = require('../src/modules/animals/rabbit.js');
const {squirrel, climber} = require('../src/modules/animals/squirrel.js');
const {hedgehog} = require('../src/modules/animals/hedgehog.js');
const {fox} = require('../src/modules/animals/fox.js');
const {shiba, moment: dogMoment} = require('../src/modules/animals/shiba.js');
const {pawFrame} = require('../src/modules/animals/scratch.js');
const {facing, climbing} = require('../src/modules/animals/body.js');
const {along, ways} = require('../src/modules/animals/way.js');

// Lengths are centimetres of the animal, angles degrees, each for one twenty-fourth of a second.
//   canvas: how far a joint may lie outside the picture of the animal, ground: how deep a paw below the ground,
//   aside: angle between the body and its way, turn: turn of the body, place: way of the whole animal,
//   slide: way of a paw that stands, snap: how much farther a joint goes in one picture than before and after it.
const limits = {canvas: 0, ground: .6, aside: 14, turn: 20, place: 18, slide: 2, snap: 6, bone: .01, overlap: 0, unsupported: 0, socket: 0, support: .01, inverted: 0};
// What is quick on purpose: the kick of a rabbit that leaps for joy, its push at the start of a dash, paws that scrape the earth.
const meant = {'rabbit joy snap': 7.5, 'rabbit hop snap': 7, 'rabbit dig slide': 3.2};
const allowed = (kind, name, act) => meant[`${name} ${act.split(' ')[0]} ${kind}`] ?? limits[kind];
const cast = () => [cat(), rabbit(0), rabbit(1), rabbit(2), rabbit(3), squirrel(), climber(), hedgehog(), fox(), shiba()];
const notJoints = new Set(['eyes', 'look', 'ears', 'mouth', 'turn']);
// Half of a body, to the side and into the depth.
const half = {cat: [20, 9], rabbit: [13, 7], squirrel: [9, 5], hedgehog: [10, 6], fox: [20, 8], shiba: [22, 10]};
const rad = Math.PI / 180, low = .225;

function light(hour) {
  const sunUp = hour > 6 && hour < 18.2 ? 1 : 0;
  return {hour, sunUp, moonUp: 1 - sunUp, toLamp: [-.4, .8, .45]};
}
// The joints of a drawing on the picture, and how high each is above the ground.
function joints({pose, frame, x, y, scale, lean = 0, lift = 0}) {
  const view = frame ? frame.bend || climbing(frame.forward, frame.up) : facing(pose.turn[0]);
  const c = Math.cos(lean * rad), s = Math.sin(lean * rad), out = {};
  for (const [key, joint] of Object.entries(pose)) {
    if (notJoints.has(key) || joint.length < 3) continue;
    const [u, v] = view(joint[0], joint[1], joint[2]), a = c * u - s * v, b = s * u + c * v;
    out[key] = {a, b, x: x + a * scale, y: y - lift + b * scale, high: joint[1], round: joint[3] || 0};
  }
  return out;
}
const other = key => key.endsWith('N') ? key.slice(0, -1) + 'F' : key.endsWith('F') ? key.slice(0, -1) + 'N' : key;
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Check the skeleton before projection. Two paws can coincide on the screen
// while remaining on opposite sides of the chest.
const dogBones = ['N', 'F'].flatMap(side => [
  ['shoulder', 'elbow', 8.5], ['elbow', 'wrist', 10.8], ['wrist', 'paw', 5.1],
  ['thigh', 'knee', 9.6], ['knee', 'hock', 11.7], ['hock', 'heel', 6.9], ['heel', 'toe', 3.95]
].map(([a, b, length]) => [a + side, b + side, length]));
const dogFeet = ['pawN', 'pawF', 'toeN', 'toeF'];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function checkShiba(pose, trot, say) {
  for (const side of ['N', 'F']) {
    // A chain of the correct length can still detach at the top or fold through the floor.
    say('socket', distance(pose.chest, pose['shoulder' + side]) - pose.chest[3], 'shoulder' + side);
    say('socket', distance(pose.hip, pose['thigh' + side]) - pose.hip[3], 'thigh' + side);
    for (const joint of ['elbow', 'wrist', 'knee', 'hock', 'heel']) {
      const p = pose[joint + side];
      say('ground', p[3] - p[1], joint + side);
    }
  }
  for (const [a, b, length] of dogBones) {
    const error = Math.abs(distance(pose[a], pose[b]) - length);
    if (!(error < 1e-6)) say('bone', error, a + '-' + b);
  }
  let planted = 0;
  for (let i = 0; i < dogFeet.length; i++) {
    const foot = pose[dogFeet[i]];
    if (foot[1] <= 2.801) planted++;
    for (let j = 0; j < i; j++) {
      const apart = distance(foot, pose[dogFeet[j]]);
      if (apart < 5) say('overlap', 5 - apart, dogFeet[i] + '-' + dogFeet[j]);
    }
  }
  // Only a running trot has a suspension phase.
  if (!trot && planted < 2) say('unsupported', 2 - planted);
}

// In the seated scratch the shin folds down from the raised knee and
// the foot reaches back up to the ear. Check this in both orientations.
function checkScratch(p, dog, say) {
  const side = p.toeN[1] > p.toeF[1] ? 'N' : 'F', toe = p['toe' + side], heel = p['heel' + side];
  const knee = p['knee' + side], hock = p['hock' + side];
  for (const key of ['pawN', 'pawF', other('toe' + side)]) {
    const level = dog ? 2.8 : key.startsWith('paw') ? 1.9 : 1.7;
    say('support', Math.abs(p[key][1] - level), key);
  }
  if (!dog) {
    say('bone', Math.abs(distance(knee, hock) - 7.8), 'shin' + side);
    say('bone', Math.abs(distance(hock, heel) - 4.4), 'hock' + side);
    say('bone', Math.abs(distance(heel, toe) - 3), 'foot' + side);
  }
  if (toe[1] < p.hip[1] + (dog ? 12 : 7)) return;
  const pad = pawFrame(heel, toe, side, 1);
  if (!(hock[1] < knee[1] && hock[1] < heel[1] && toe[1] > heel[1] && toe[0] > hock[0])) say('inverted', 1, 'hock' + side);
  if (!(distance(pad(0, -1), p.neck) < distance(pad(0, 1), p.neck))) say('inverted', 1, 'sole' + side);
}

// Sample both directions explicitly, even when today's plan skips a transition.
// On a tuck sit the forefeet brace throughout. Once the pelvis is down,
// the hind feet stay parked while the elbows fold or push the chest up.
function checkShibaSupport(tell) {
  for (const turn of [22.5, 135]) for (const [from, to] of [['stand', 'sit'], ['sit', 'stand'], ['sit', 'down'], ['down', 'sit']]) {
    const step = {act: 'look', pose: to, start: 0, move: 1, length: 3, data: {turn, at: {}}};
    const standing = from === 'stand' || to === 'stand', paws = standing ? ['pawN', 'pawF'] : ['toeN', 'toeF'];
    const first = {}, pose = {};
    for (let frame = 0; frame <= 24; frame++) {
      const t = frame / 24;
      dogMoment(pose, {}, step, {pose: from}, t, t);
      const check = (v, key) => {
        if (!(v <= limits.support)) tell('support', v, 'shiba', from + '-' + to + ' ' + key, turn + ' degrees, frame ' + frame);
      };
      for (const key of paws) {
        if (!frame) first[key] = pose[key].slice();
        check(distance(first[key], pose[key]), key);
      }
      if (pose.hip[1] < 16) for (const key of ['toeN', 'toeF']) check(Math.abs(pose[key][1] - 2.8), key);
    }
  }
}

// tell(kind, value, animal, act, where) hears every value that is not nought.
function watch({hours, seconds, animals = 'many', only}, tell) {
  const settings = {animals, wind: 1, timeMode: 'manual'}, acts = {};
  if (!only || only.includes('shiba')) checkShibaSupport(tell);
  for (const hour of hours) {
    const values = light(hour), clock = () => hour;
    for (const one of cast()) {
      if (only && !only.includes(one.name)) continue;
      const [left, top, right, bottom] = one.box, seen = acts[one.name] ??= {};
      let last = null, floor = Infinity;
      for (let i = 0; i < seconds * 24; i++) {
        const state = one.at(i / 24, values, settings, clock);
        if (!state) { last = null; continue; }
        const {x, y, scale, act, pose} = state, where = `${hour}:00, second ${(i / 24).toFixed(2)}`;
        const say = (kind, value, part = '') => { if (value > 0 || value !== value) tell(kind, value, one.name, act + (part && ' ' + part), where); };
        if (one.name === 'shiba') checkShiba(pose, state.trot, say);
        const scratching = (one.name === 'shiba' || one.name === 'cat') &&
          (act === 'scratch' || (last?.scratching && act === 'look' && Math.max(pose.toeN[1], pose.toeF[1]) > 3));
        if (scratching) checkScratch(pose, one.name === 'shiba', say);
        seen[act] = (seen[act] || 0) + 1 / 24;
        const now = {x, y, scale, scratching, turn: state.frame ? null : pose ? pose.turn[0] : state.look.turn, points: pose ? joints(state) : {}, way: {}};
        if (![x, y, scale].every(Number.isFinite)) say('place', NaN);
        for (const [key, p] of Object.entries(now.points)) {
          if (!Number.isFinite(p.x + p.y)) say('place', NaN, key);
          say('canvas', Math.max(left - p.a + p.round, p.a + p.round - right, top - p.b + p.round, p.b + p.round - bottom), key);
          if (!state.frame && !state.branch && !state.high && /^(paw|toe)/.test(key)) { floor = Math.min(floor, p.high); say('ground', .9 - p.high, key); }
        }
        if (last) {
          const dx = x - last.x, dy = y - last.y, k = (scale + last.scale) / 2;
          say('place', Math.hypot(dx, dy) / k);
          if (now.turn !== null) {
            say('turn', Math.abs(ways(last.turn, now.turn)));
            if (Math.hypot(dx, dy / low) / k > .5 && !state.high) say('aside', Math.abs(ways(now.turn, along(dx, dy))));
          }
          // A body drawn as in a mirror has exchanged the names of its sides: what lies nearer is the same paw.
          const pairs = Object.keys(now.points).filter(key => other(key) !== key && last.points[key]);
          const crossed = pairs.reduce((sum, key) => sum + gap(now.points[key], last.points[other(key)]) - gap(now.points[key], last.points[key]), 0) < -.01;
          for (const key of Object.keys(now.points)) {
            const from = crossed ? other(key) : key, a = now.points[key], b = last.points[from];
            if (!b) continue;
            const step = gap({x: a.x - dx, y: a.y - dy}, b) / k;
            now.way[key] = {step, before: last.way[from]?.step};
            if (last.way[from]?.before !== undefined) say('snap', last.way[from].step - Math.max(last.way[from].before, step), key);
            if (/^(paw|toe)/.test(key) && !state.frame && !state.high && !state.lift && Math.max(a.high, b.high) < floor + .1) say('slide', gap(a, b) / k, key);
          }
        }
        last = now;
      }
    }
  }
  return acts;
}
// Two of them that stand in one another, four moments a second. Gives texts.
function meetings({hours, seconds, animals = 'many'}) {
  const settings = {animals, wind: 1, timeMode: 'manual'}, found = [];
  for (const hour of hours) {
    const all = cast().filter(one => one.name !== 'climber'), values = light(hour);
    for (let i = 0; i < seconds * 4; i++) {
      const there = [];
      for (const one of all) {
        const o = one.at(i / 4, values, settings, () => hour);
        if (o && !o.high && !o.up && !(o.deep > .8)) there.push({name: one.name, x: o.x, y: o.y, scale: o.scale, act: o.act, size: half[one.name]});
      }
      there.forEach((a, n) => there.slice(n + 1).forEach(b => {
        const k = (a.scale + b.scale) / 2;
        const apart = Math.hypot((a.x - b.x) / ((a.size[0] + b.size[0]) * k), (a.y - b.y) / ((a.size[1] + b.size[1]) * k * .6));
        if (apart < .9) found.push(`${a.name} (${a.act}) and ${b.name} (${b.act}) at ${hour}:00, second ${i / 4}: ${apart.toFixed(2)}`);
      }));
    }
  }
  return found;
}
// The owl, whose drawings are put on the picture one by one: it sits on one spot, its body is never mirrored, its head
// turns step by step and never jumps, not at the start and not on landing either. Gives texts.
function owlFaults({hours, seconds, animals = 'many', timeMode = 'manual', starts = [0]}) {
  const found = [], count = {landings: 0, sits: 0};
  for (const hour of hours) for (const start of starts) {
    let put = [];
    const bird = owl({settings: {animals, timeMode, hour, hours: Math.floor(hour), minutes: hour % 1 * 60}}, {put: (...one) => put.push(one)}), values = light(hour);
    bird.seek(start);
    let last = null, landed = -9;
    for (let i = 0; i < seconds * 24; i++) {
      const t = start + i / 24, where = ` at ${hour}:00, second ${t.toFixed(2)}`, say = text => found.push(text + where);
      put = [];
      bird.step(t);
      bird.draw(values);
      // Each drawing hides those before it as far as it covers them: the head is where the eye sees most of it.
      const bodies = put.filter(([name]) => !/Arm|Hand|Fan/.test(name)), head = [0, 0];
      let seen = 0, k = 0, most = 0, name, x, y, ax, ay, bx, by;
      for (const one of bodies.toReversed()) {
        const share = (one[9] ?? 1) * (1 - seen), side = one[0] === 'owlTrunk', far = side ? 18 : /Away|Near/.test(one[0]) ? 5 : 39.4;
        seen += share;
        k += share * (side ? Math.hypot(one[5], one[6]) : Math.hypot(one[3], one[4]));
        head[0] += share * (one[1] + far * one[side ? 3 : 5]);
        head[1] += share * (one[2] + far * one[side ? 4 : 6]);
        if (share > most) { most = share; [name, x, y, ax, ay, bx, by] = one; }
      }
      if (seen < .5) { last = null; continue; }
      if (!put.flat().every(v => v === undefined || typeof v === 'string' || Number.isFinite(v))) say('No number');
      head[0] /= seen; head[1] /= seen; k /= seen;
      const flying = put.length > bodies.length, side = name === 'owlTrunk';
      const turn = /^owl[0-3]/.test(name) ? Number(name[3]) * (name.endsWith('Left') ? -1 : 1) : name === 'owlBlink' || name === 'owlBare' ? 0 : null;
      if (!side && ax * by >= 0) say(name + ' is mirrored');
      const now = {name, x, y, flying, turn, head, k, step: 0, before: 0};
      if (last) {
        now.step = Math.hypot(head[0] - last.head[0], head[1] - last.head[1]) / k;
        now.before = last.step;
        const jump = last.step - Math.max(last.before, now.step);
        if (jump > 5) say(`The head jumps by ${jump.toFixed(1)} cm (${last.name})`);
        if (!flying && !last.flying && Math.hypot(x - last.x, y - last.y) > .01) say('It does not sit on one spot');
        if (turn !== null && last.turn !== null && Math.abs(turn - last.turn) > 1) say(`The head turns at once, ${last.name} to ${name}`);
        if (last.flying && !flying) { landed = t; count.landings++; }
      }
      if (!flying && t - landed < .5 && turn) say('It looks aside just after landing');
      if (!flying) count.sits += 1 / 24;
      last = now;
    }
  }
  return Object.assign(found, count);
}
module.exports = {allowed, watch, meetings, owlFaults, joints, light};

if (require.main === module) {
  const a = Object.fromEntries(process.argv.slice(2).map(s => { const [k, ...v] = s.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
  const how = {hours: (a.hours || '6.2,8,12,15,17.6,18.4,19.3,22,2').split(',').map(Number), seconds: Number(a.seconds || 1200), animals: a.animals, only: a.only && a.only.split(',')};
  const most = {};
  const acts = watch(how, (kind, value, name, act, where) => {
    const key = name + ' ' + act;
    if (!((most[kind] ??= {})[key]?.value >= value)) most[kind][key] = {value, where};
  });
  for (const [kind, list] of Object.entries(most)) {
    console.log(`${kind}, at most ${limits[kind]}`);
    for (const [key, {value, where}] of Object.entries(list).sort((p, q) => q[1].value - p[1].value).slice(0, Number(a.top || 8))) {
      const [name, act] = key.split(/ (.*)/), most = allowed(kind, name, act);
      console.log(`  ${value.toFixed(2)}  ${key}  ${where}${value <= most ? '' : '  TOO MUCH, at most ' + most}`);
    }
  }
  for (const text of new Set(meetings(how).slice(0, 40))) console.log('touch: ' + text);
  const owls = owlFaults(how);
  for (const text of owls.slice(0, 40)) console.log('owl: ' + text);
  console.log(`owl: sits ${Math.round(owls.sits)} s, ${owls.landings} landings, ${owls.length} faults`);
  for (const [name, list] of Object.entries(acts)) console.log(name + ': ' + Object.entries(list).sort((p, q) => q[1] - p[1]).map(([act, time]) => act + ' ' + Math.round(time)).join(', '));
}
