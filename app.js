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

const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().setHours(0, 0, 0, 0);
const daysAway = () => state.last === null ? 0 : Math.round((today() - state.last) / DAY);
const comeback = () => daysAway() >= 2; // missed at least one full day

// A friend's link looks like  app/#f={"n":"Ravi","s":120}
function readInvite() {
  if (!location.hash.startsWith('#f=')) return;
  try {
    const f = JSON.parse(decodeURIComponent(location.hash.slice(3)));
    const friend = { n: String(f.n).slice(0, 20), s: Math.max(0, Number(f.s) || 0) };
    state.friends = [...state.friends.filter(x => x.n !== friend.n), friend];
    save();
  } catch {}
  history.replaceState(null, '', location.pathname);
}

function show(html, nav = true) {
  $('#screen').innerHTML = html;
  $('#nav').hidden = !nav;
  scrollTo(0, 0);
}

function onboarding() {
  let goal = 'move', db = false;
  show(`<h1>Every rep moves you forward.</h1><p>Three quick questions. No account.</p>
    <input id="name" maxlength="20" placeholder="Your first name">
    <p>What do you want?</p>
    <div class="row" id="goal"><button data-v="strength">Get stronger</button><button data-v="stamina">More stamina</button><button data-v="move" class="on">Just move</button></div>
    <p>Do you have dumbbells?</p>
    <div class="row" id="db"><button data-v="" class="on">No</button><button data-v="1">Yes</button></div>
    <button class="main" id="go">Join the trail</button>`, false);
  const pick = (id, set) => $(id).onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    [...$(id).children].forEach(x => x.classList.toggle('on', x === b));
    set(b.dataset.v);
  };
  pick('#goal', v => goal = v);
  pick('#db', v => db = !!v);
  $('#go').onclick = () => {
    state.user = { name: $('#name').value.trim() || 'You', goal, db };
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
  lit.style.strokeDasharray = len;
  lit.style.strokeDashoffset = len;
  lit.getBoundingClientRect(); // lets the line animate from zero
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
    <div class="row" id="energy">${[['Low', 5], ['Okay', 10], ['Good', 20]].map(([e, m]) =>
      `<button data-m="${m}" class="${m === energy ? 'on' : ''}">${e}<br>${m} min</button>`).join('')}</div>
    <button class="main" id="start">Start climbing</button>
    <button id="demo">Demo: pretend I missed 3 days</button>`);
  drawPeople();
  $('#energy').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    energy = +b.dataset.m;
    [...$('#energy').children].forEach(x => x.classList.toggle('on', x === b));
  };
  $('#start').onclick = () => workout(energy);
  $('#demo').onclick = () => { state.last = today() - 4 * DAY; state.days = []; save(); home(); };
}

let timer;
function workout(minutes) {
  const { goal, db } = state.user;
  const list = db ? [...MOVES.db, ...MOVES[goal]] : MOVES[goal];
  let i = 0, done = 0;
  const next = completed => {
    clearInterval(timer);
    if (completed) { done++; navigator.vibrate?.(80); }
    if (++i >= minutes) return finish(done);
    play();
  };
  const play = () => {
    // each minute: 40s work, 20s rest
    const end = Date.now() + 60000;
    show(`<div class="bars">${Array.from({ length: minutes }, (_, k) => `<i class="${k < i ? 'hit' : ''}"></i>`).join('')}</div>
      <h1>${list[i % list.length]}</h1>
      <div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><circle id="arc" cx="50" cy="50" r="45" pathLength="100"/></svg>
        <div><span class="big" id="t"></span><p id="phase"></p></div></div>
      <p>Next: ${i + 1 < minutes ? list[(i + 1) % list.length] : 'you’re done'}. Stop if anything hurts.</p>
      <button class="main" id="done">Done, next move</button>
      <div class="row"><button id="skip">Skip</button><button id="quit">Finish here</button></div>`, false);
    const tick = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) return next(true);
      const rest = left <= 20;
      $('#t').textContent = rest ? left : left - 20;
      $('#phase').textContent = rest ? 'Breathe' : 'Your pace';
      $('#arc').style.strokeDashoffset = 100 - (rest ? left / 20 : (left - 20) / 40) * 100;
    };
    timer = setInterval(tick, 250);
    tick();
    $('#done').onclick = () => next(true);
    $('#skip').onclick = () => next(false);
    $('#quit').onclick = () => { clearInterval(timer); finish(done); };
  };
  play();
}

function finish(done) {
  if (!done) return home();
  const boost = comeback() ? 2 : 1;
  const earned = done * 10 * boost;
  const before = total();
  state.steps += earned;
  state.last = today();
  state.days = [...new Set([...(state.days || []), today()])].slice(-7);
  save();
  const reached = CAMPS.filter(c => c[0] > before && c[0] <= total()).pop();
  show(`${Array.from({ length: 30 }, (_, k) => `<i class="confetti" style="left:${k * 37 % 100}%;animation-delay:${k % 10 / 10}s"></i>`).join('')}
    <div class="big">+${earned}</div><h1>${reached ? `Squad reached ${reached[1]}!` : boost > 1 ? 'Comeback Boost!' : 'You moved everyone up.'}</h1>
    ${mountain()}<button class="main" id="see">See your squad</button>`, false);
  drawPeople();
  $('#see').onclick = squad;
}

const invite = text => {
  const link = location.origin + location.pathname + '#f=' + encodeURIComponent(JSON.stringify({ n: state.user.name, s: state.steps }));
  open('https://wa.me/?text=' + encodeURIComponent(`${text} ${link}`));
};

function squad() {
  show(`<h1>Your squad</h1><p>${total()} of ${GOAL} steps together</p>
    ${squadList().sort((a, b) => b.s - a.s).map(p => `<div class="card person"><span>${esc(p.n)}<br><small>${p.s} steps</small></span>
      ${p.me ? '' : `<button data-n="${esc(p.n)}">Cheer</button>`}</div>`).join('')}
    <button class="main" id="share">Invite a friend</button>`);
  $('#share').onclick = () => invite('Climb with me on TagAlong.');
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => invite(`${b.dataset.n}, your spot on our trail is waiting.`));
}

$('#nav').onclick = e => {
  const go = e.target.dataset.go;
  if (go) (go === 'squad' ? squad : home)();
};
addEventListener('hashchange', () => { readInvite(); if (state.user) squad(); });
readInvite();
state.user ? home() : onboarding();