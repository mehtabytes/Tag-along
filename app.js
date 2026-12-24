const KEY = 'tagalong-v1';
const GOAL = 1000; // squad trail length in steps
const DAY = 86400000;

// Beginner moves. "db" ones are used only if the user has dumbbells.
const MOVES = {
  strength: ['Wall push-ups', 'Chair squats', 'Glute bridges', 'Knee plank', 'Calf raises'],
  stamina: ['March in place', 'Step jacks', 'High knees (slow)', 'Shadow boxing', 'Side steps'],
  move: ['Arm circles', 'Hip circles', 'March in place', 'Cat-cow stretch', 'Chair squats'],
  db: ['Dumbbell rows', 'Dumbbell press', 'Goblet squats']
};
const SAMPLE = [{ n: 'Asha (sample)', s: 180 }, { n: 'Kabir (sample)', s: 90 }];

let state = { user: null, steps: 0, last: null, friends: SAMPLE };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

state.id ||= Math.random().toString(36).slice(2, 10);
state.claimed ||= [];
save();

const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().setHours(0, 0, 0, 0);
const daysAway = () => state.last === null ? 0 : Math.round((today() - state.last) / DAY);
const comeback = () => daysAway() >= 2; // missed at least one full day

// A friend's link carries their id, name, steps, active days and maybe a gift.
function readInvite() {
  if (!location.hash.startsWith('#f=')) return;
  try {
    const f = JSON.parse(decodeURIComponent(location.hash.slice(3)));
    if (f.id !== state.id) { // ignore my own link
      const friend = { id: f.id, n: String(f.n).slice(0, 20), s: Math.max(0, Number(f.s) || 0), d: Array.isArray(f.d) ? f.d.slice(-7) : [] };
      state.friends = [...state.friends.filter(x => f.id && x.id ? x.id !== f.id : x.n !== friend.n), friend];
      const g = f.gift;
      // one waiting gift at most, and each gift works only once
      if (g && (!g.to || g.to === state.id) && !state.pending && !state.claimed.includes(g.id)) {
        state.pending = { from: friend.n };
        state.claimed.push(g.id);
      }
      save();
    }
  } catch {}
  history.replaceState(null, '', location.pathname);
}

function show(html, nav = true, tab = '') {
  $('#screen').innerHTML = html;
  $('#nav').hidden = !nav;
  document.querySelectorAll('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === tab));
  scrollTo(0, 0);
}

function onboarding() {
  let { goal = 'move', db = false, level = 'new' } = state.user || {};
  show(`<h1>Every rep moves you forward.</h1><p>Three quick questions. No account.</p>
    <input id="name" maxlength="20" placeholder="Your first name">
    <p>What do you want?</p>
    <div class="row" id="goal"><button data-v="strength">Get stronger</button><button data-v="stamina">More stamina</button><button data-v="move" class="on">Just move</button></div>
    <p>Your fitness level?</p>
    <div class="row" id="level"><button data-v="new" class="on">Just starting</button><button data-v="some">Some experience</button></div>
    <p>Do you have dumbbells?</p>
    <div class="row" id="db"><button data-v="" class="on">No</button><button data-v="1">Yes</button></div>
    <button class="main" id="go">${state.user ? 'Save' : 'Join the trail'}</button>
    ${state.user ? '<button id="back">Back</button>' : ''}`, false);
  if (state.user) {
    $('#name').value = state.user.name;
    $('#back').onclick = home;
  }
  const pick = (id, set) => $(id).onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    [...$(id).children].forEach(x => x.classList.toggle('on', x === b));
    set(b.dataset.v);
  };
  pick('#goal', v => goal = v);
  pick('#db', v => db = !!v);
  pick('#level', v => level = v);
  // show the saved answers when editing
  for (const [id, v] of [['#goal', goal], ['#db', db ? '1' : ''], ['#level', level]])
    [...$(id).children].forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('#go').onclick = () => {
    state.user = { name: $('#name').value.trim() || 'You', goal, db, level };
    save(); home();
  };
}

const CAMPS = [[0, 'Base camp'], [250, 'Pine bend'], [500, 'Halfway rock'], [750, 'Cloud ridge'], [1000, 'Summit']];
const PATH = 'M40 330 C300 320 300 260 170 245 S20 180 130 160 S300 120 210 85 S120 50 170 24';
const squadList = () => [...state.friends, { n: state.user.name, s: state.steps, me: true }];
const total = () => squadList().reduce((sum, p) => sum + p.s, 0);

// The mountain: the lime line is the squad's shared progress, each dot is a person.
function mountain() {
  return `<svg id="map" viewBox="0 0 320 350" role="img" aria-label="Squad trail map">
    <path class="peak" d="M0 350 L90 150 L130 200 L185 20 L260 190 L285 160 L320 230 V350Z"/>
    <path class="track" d="${PATH}"/><path id="lit" d="${PATH}"/></svg>`;
}
function drawPeople() {
  const lit = $('#lit'), len = lit.getTotalLength();
  lit.style.transition = 'none'; // hide the line instantly first
  lit.style.strokeDasharray = len;
  lit.style.strokeDashoffset = len;
  lit.getBoundingClientRect();
  lit.style.transition = ''; // then let it grow from zero
  lit.style.strokeDashoffset = len * (1 - Math.min(1, total() / GOAL));
  squadList().sort((a, b) => a.s - b.s).forEach((p, i) => {
    const pt = lit.getPointAtLength(len * Math.min(1, p.s / GOAL));
    $('#map').insertAdjacentHTML('beforeend', `<g class="${p.me ? 'me' : ''}" transform="translate(${pt.x + (i % 3) * 14 - 14} ${pt.y})">
      <circle r="13"/><text y="5">${esc(p.n[0])}</text></g>`);
  });
}
const nextCamp = () => CAMPS.find(c => c[0] > total());

function week() {
  return `<div class="week">${[6, 5, 4, 3, 2, 1, 0].map(n => {
    const d = new Date(today()); d.setDate(d.getDate() - n);
    return `<span class="${(state.days || []).includes(d.getTime()) ? 'hit' : ''}">${'SMTWTFS'[d.getDay()]}</span>`;
  }).join('')}</div>`;
}

let energy = 10;
function home() {
  const camp = nextCamp();
  show(`<h1>${comeback() ? 'Your spot is saved, ' : 'Climb with your squad, '}${esc(state.user.name)}.</h1>
    <p>${camp ? `${camp[0] - total()} steps to ${camp[1]}` : 'Your squad reached the summit!'}</p>
    ${mountain()}${week()}
    ${comeback() ? '<p class="boost">Comeback Boost is on: double steps.</p>' : ''}
    ${state.pending ? `<div class="card boost">🎁 ${esc(state.pending.from)} left you 20 steps. Finish one move to claim them.</div>` : ''}
    <div class="row" id="energy">${[['Low', 5], ['Okay', 10], ['Good', 20]].map(([e, m]) =>
      `<button data-m="${m}" class="${m === energy ? 'on' : ''}">${e}<br>${m} min</button>`).join('')}</div>
    <button class="main" id="start">Start climbing</button>
    <div class="card ai"><b>✨ AI coach</b><p>Tell it how you feel and it picks your moves. Your note is sent to an AI service.</p>
      <input id="feel" maxlength="200" placeholder="Tired, knees hurt…">
      <button id="ask">Build my plan with AI</button></div>
    <button id="edit">Edit my details</button>
    <button id="demo">Demo: pretend I missed 3 days</button>`, true, 'today');
  drawPeople();
  $('#energy').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    energy = +b.dataset.m;
    [...$('#energy').children].forEach(x => x.classList.toggle('on', x === b));
  };
  $('#start').onclick = () => workout(energy);
  $('#ask').onclick = () => $('#feel').value.trim() ? coach(energy, $('#feel').value.trim()) : $('#feel').focus();
  $('#edit').onclick = onboarding;
  $('#demo').onclick = () => { state.last = today() - 4 * DAY; state.days = []; save(); home(); };
}

const movesFor = () => {
  const { goal, db } = state.user;
  return db ? [...MOVES.db, ...MOVES[goal]] : MOVES[goal];
};

// Ask the AI to pick from our safe list. Any problem means the normal workout.
async function coach(minutes, feeling) {
  if (!feeling) return workout(minutes);
  show('<h1>Picking your moves…</h1>', false);
  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feeling, allowed: movesFor() }),
      signal: AbortSignal.timeout(28000)
    });
    if (!res.ok) throw new Error();
    const plan = await res.json();
    workout(minutes, null, plan.moves, plan.message);
  } catch {
    workout(minutes, null, null, 'AI is unavailable, so here is your usual plan.');
  }
}

let timer;
function workout(minutes, friend = null, moves = null, message = '') {
  const list = moves?.length ? moves : movesFor();
  const restFor = state.user.level === 'some' ? 15 : 30; // seconds of each minute
  let i = 0, done = 0;
  const next = completed => {
    clearInterval(timer);
    if (completed) { done++; navigator.vibrate?.(80); }
    if (++i >= minutes) return finish(done, friend);
    play();
  };
  const play = () => {
        const end = Date.now() + 60000;
    show(`<div class="bars">${Array.from({ length: minutes }, (_, k) => `<i class="${k < i ? 'hit' : ''}"></i>`).join('')}</div>
      ${friend ? `<p class="boost">This set is for ${esc(friend.n)}.</p>` : message ? `<p class="boost">${esc(message)}</p>` : ''}
      <h1>${list[i % list.length]}</h1>
      <div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><circle id="arc" cx="50" cy="50" r="45" pathLength="100"/></svg>
        <div><span class="big" id="t"></span><p id="phase"></p></div></div>
      <p>Next: ${i + 1 < minutes ? list[(i + 1) % list.length] : 'you’re done'}. Stop if anything hurts.</p>
      <button class="main" id="done">Done, next move</button>
      <div class="row"><button id="skip">Skip</button><button id="quit">${done ? 'Finish here' : 'Back'}</button></div>`, false);
    const tick = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) return next(true);
      const rest = left <= restFor;
      $('#t').textContent = rest ? left : left - restFor;
      $('#phase').textContent = rest ? 'Breathe' : 'Your pace';
      $('#arc').style.strokeDashoffset = 100 - (rest ? left / restFor : (left - restFor) / (60 - restFor)) * 100;
    };
    timer = setInterval(tick, 250);
    tick();
    $('#done').onclick = () => next(true);
    $('#skip').onclick = () => next(false);
    $('#quit').onclick = () => { clearInterval(timer); finish(done, friend); };
  };
  play();
}

function finish(done, friend) {
  if (!done) return home();
  const boost = comeback() ? 2 : 1;
  const gift = state.pending ? 20 : 0;
  const earned = done * 10 * boost + gift;
  delete state.pending;
  const before = total();
  state.steps += earned;
  state.last = today();
  state.days = [...new Set([...(state.days || []), today()])].slice(-7);
  save();
  const reached = CAMPS.filter(c => c[0] > before && c[0] <= total()).pop();
  show(`${Array.from({ length: 30 }, (_, k) => `<i class="confetti" style="left:${k * 37 % 100}%;animation-delay:${k % 10 / 10}s"></i>`).join('')}
    <div class="big">+${earned}</div><h1>${reached ? `Squad reached ${reached[1]}!` : boost > 1 ? 'Comeback Boost!' : 'You moved everyone up.'}</h1>
    ${gift ? '<p class="boost">Includes your 20-step head start.</p>' : ''}${mountain()}
    ${friend ? `<button class="main" id="send">Send ${esc(friend.n)} a head start</button>` : ''}
    <button class="${friend ? '' : 'main'}" id="see">See your squad</button>`, false);
  if (friend) $('#send').onclick = () => invite(`${friend.n}, I did a set for you. 20 steps are waiting. Join when you're ready.`,
    { id: Math.random().toString(36).slice(2, 10), to: friend.id || '' });
  drawPeople();
  $('#see').onclick = squad;
}

const invite = (text, gift) => {
  const data = { id: state.id, n: state.user.name, s: state.steps, d: state.days || [], gift };
  const link = location.origin + location.pathname + '#f=' + encodeURIComponent(JSON.stringify(data));
  open('https://wa.me/?text=' + encodeURIComponent(`${text} ${link}`));
};

const activeDays = p => (p.me ? state.days || [] : p.d || []).filter(t => t > today() - 7 * DAY).length;

function squad() {
  const people = squadList().sort((a, b) => activeDays(b) - activeDays(a) || b.s - a.s);
  show(`<h1>Your squad</h1><p>${total()} of ${GOAL} steps together. Ranked by days shown up this week.</p>
    ${people.map((p, i) => `<div class="card person"><span>${esc(p.n)}${p.me ? ' (you)' : ''}<br><small>${activeDays(p)} of 7 days, ${p.s} steps</small></span>
      ${p.me ? '' : `<button data-i="${i}">Do a set for them</button>`}</div>`).join('')}
    <button class="main" id="share">Invite a friend</button>`, true, 'squad');
  $('#share').onclick = () => invite('Climb with me on TagAlong.');
  document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => workout(2, people[b.dataset.i]));
}

$('#nav').onclick = e => {
  const go = e.target.dataset.go;
  if (go) (go === 'squad' ? squad : home)();
};
addEventListener('hashchange', () => { readInvite(); if (state.user) squad(); });
readInvite();
state.user ? home() : onboarding();