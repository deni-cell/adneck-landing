/* Motion for every section except "Ask once" (that one is ask.js).
   Hero connectors, the three "How it works" cards, the goal chat, the tools grid, the questions and the closing blocks.
   Each picture is a function of time, runs only while it is on screen, and shows its finished state with reduced motion.
   All times are in seconds. */
const PACE = {
  hero: { every: 1.25, speed: 150 },   // a dot arrives every 1.25 s, speed in pixels per second
  fan: { every: 1.3, speed: 82 },
  glow: 1.7,                           // how long the light takes to go round the orange square
  icons: { pull: .36, reach: 150 },    // tools grid: an icon leans up to about 15px towards the mouse, only from within 150px (the box under it and the nearest)
};

// Safari runs scripts before the stylesheets (fonts included) are in, and would measure an unstyled page: wait for them
Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.sheet || new Promise(done => { l.addEventListener('load', done); l.addEventListener('error', done); }))).then(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  still.addEventListener('change', () => location.reload());

  /* ---------- questions: one open at a time. The block keeps its height, whichever question is open. ---------- */
  {
    const list = document.querySelector('.list'), items = [...list.children].map(d => { const p = d.querySelector('p'), box = document.createElement('div'); box.className = 'fold'; p.replaceWith(box); box.append(p); d.removeAttribute('name'); return { d, box }; });
    const turn = (it, open) => {
      const from = it.d.open ? it.box.offsetHeight : 0; it.run?.cancel(); it.d.open = true; it.d.classList.toggle('shut', !open);
      const run = it.run = it.box.animate({ height: [from + 'px', (open ? it.box.scrollHeight : 0) + 'px'] }, { duration: still.matches ? 0 : 380, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
      run.onfinish = () => { if (!open) it.d.open = false; run.cancel(); };
    };
    items.forEach(it => it.d.firstElementChild.addEventListener('click', e => {
      e.preventDefault(); const open = !it.d.open || it.d.classList.contains('shut');
      items.forEach(x => { if (x !== it && x.d.open && !x.d.classList.contains('shut')) turn(x, false); }); turn(it, open);
    }));
    let width = 0;
    const size = () => { // room for all questions plus the longest answer
      const was = items.map(x => x.d.open); items.forEach(x => { x.d.open = true; });
      const tall = items.map(x => x.box.firstChild.getBoundingClientRect().height), rows = items.reduce((h, x) => h + x.d.getBoundingClientRect().height - x.box.getBoundingClientRect().height, 0);
      items.forEach((x, i) => { x.d.open = was[i]; }); list.style.minHeight = Math.ceil(rows + Math.max(...tall)) + 'px';
    };
    new ResizeObserver(() => { if (list.clientWidth !== width) { width = list.clientWidth; size(); } }).observe(list); document.fonts.ready.then(size);
  }

  /* ---------- buttons: the light starts where the mouse comes in and withdraws to where it leaves ---------- */
  for (const b of document.querySelectorAll('a.btn, button.btn')) {
    const aim = e => { const r = b.getBoundingClientRect(); b.style.setProperty('--from', Math.round(Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI)); };
    const lit = () => +getComputedStyle(b).getPropertyValue('--s');
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && lit() < .05) aim(e); });
    b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && lit() > .95) aim(e); });
  }

  /* ---------- pricing: monthly or yearly. The prices are in the page, from adneck.com. ---------- */
  {
    const bill = document.querySelector('.bill'), both = [...bill.querySelectorAll('button')], plans = document.querySelector('.plans'), cells = [...plans.querySelectorAll('[data-y]')];
    let turn = 0;
    const choose = year => {
      const k = year ? 'y' : 'm', id = ++turn; both.forEach((b, i) => b.setAttribute('aria-pressed', i == year)); bill.classList.toggle('year', year); plans.classList.toggle('year', year);
      for (const a of plans.querySelectorAll('.plan:not(:first-child) a.btn')) { const u = new URL(a.href); year ? u.searchParams.set('bill', 'yearly') : u.searchParams.delete('bill'); a.href = u; }
      const start = performance.now(), run = cells.map(c => { const price = c.tagName === 'B'; if (!price) { c.classList.add('swap'); setTimeout(() => { if (id === turn) { c.textContent = c.dataset[k]; c.classList.remove('swap'); } }, still.matches ? 0 : 160); } return price && { c, from: +c.textContent.slice(1), to: +c.dataset[k].slice(1) }; }).filter(Boolean);
      const step = now => { if (id !== turn) return; const p = still.matches ? 1 : Math.min(1, Math.max(0, now - start) / 450), q = 1 - (1 - p) ** 3; run.forEach(({ c, from, to }) => { c.textContent = '$' + Math.round(from + (to - from) * q); }); if (p < 1) requestAnimationFrame(step); };
      step(start);
    };
    both.forEach((b, i) => b.addEventListener('click', () => choose(!!i)));
  }

  /* ---------- footer: copy the address ---------- */
  {
    const bar = document.querySelector('.mcp'), said = bar.querySelector('em'), url = 'https://' + bar.querySelector('b').textContent; let back = 0;
    bar.querySelector('button').addEventListener('click', async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(url); }
      catch { const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; bar.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
      said.textContent = ok ? 'Copied' : 'Press Ctrl+C'; bar.classList.toggle('copied', ok); if (!ok) { said.style.opacity = 1; getSelection().selectAllChildren(bar.querySelector('b')); }
      clearTimeout(back); back = setTimeout(() => { bar.classList.remove('copied'); said.style.opacity = ''; }, 1800);
    });
  }

  if (still.matches) { const yes = document.querySelector('.btns button'); yes.addEventListener('click', () => { yes.textContent = 'Approved'; yes.disabled = true; }); return; }

  /* ---------- shared helpers ---------- */
  const $ = (s, at = document) => at.querySelector(s), $$ = (s, at = document) => [...at.querySelectorAll(s)];
  const unit = v => v < 0 ? 0 : v > 1 ? 1 : v, mix = (a, b, p) => a + (b - a) * p, r2 = n => Math.round(n * 100) / 100;
  const line = p => p, out = p => 1 - (1 - p) ** 3, soft = p => 1 - (1 - p) ** 4, inOut = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, smooth = p => p * p * (3 - 2 * p);
  const back = p => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
  const ramp = (t, at, length, ease = out) => ease(unit((t - at) / length));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, p) => a.map((v, i) => mix(v, b[i], p)), css = c => `rgb(${c.map(Math.round)})`;
  const make = (tag, cls = '', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const style = (e, o) => { const was = e._was ??= {}; for (const k in o) if (was[k] !== o[k]) e.style[k] = was[k] = o[k]; };
  const text = (e, s) => { if (e._text !== s) e.textContent = e._text = s; };

  /* One clock for all of them. A player runs while `start` of it is on screen and waits below `stop`. */
  const running = new Set(), players = {}; let raf = 0, last = 0;
  const tick = now => {
    const step = Math.min(.05, Math.max(0, now - last) / 1000); last = now; raf = 0;
    for (const p of running) { if (p.wait?.(p.t, step)) continue; p.t += step; if (p.end && p.t >= p.end) { p.t = p.end; p.pause(); p.done = true; } p.frame(p.t); if (p.done) p.finish?.(); }
    wake();
  };
  const wake = () => { if (running.size && !raf) raf = requestAnimationFrame(tick); };
  function player(name, el, frame, o = {}) {
    const p = players[name] = {
      t: 0, frame, end: o.end, wait: o.wait, finish: o.finish, done: false,
      play() { if (p.done || running.has(p)) return; if (!running.size) last = performance.now(); running.add(p); wake(); },
      pause() { running.delete(p); },
      seek(t) { p.pause(); p.held = true; p.t = t; frame(t); },
      get playing() { return running.has(p); },
    };
    const { start = .45, stop = .15 } = o;
    new IntersectionObserver(all => {
      const e = all[all.length - 1], seen = e.intersectionRect.height / Math.min(e.boundingClientRect.height, e.rootBounds.height);
      if (p.held) return;
      if (!seen && o.again && p.t) { p.pause(); p.t = 0; p.done = false; o.again(); frame(0); return; } // gone from the screen: starts over next time
      if (seen >= start) p.play(); else if (seen < stop) p.pause();
    }, { threshold: Array.from({ length: 41 }, (_, i) => i / 40) }).observe(el);
    frame(0); return p;
  }

  /* ---------- connectors: dots travel to the orange square, light follows them along the line and goes round the square ---------- */
  const ORANGE = '255,118,66';
  const spark = (() => { // a soft round light, drawn once
    const c = make('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 10; i++) f.addColorStop(i / 10, `rgba(${ORANGE},${(1 - smooth(i / 10)) ** 1.5})`);
    g.fillStyle = f; g.fillRect(0, 0, 64, 64); return c;
  })();
  function connect(name, box, { paths, view, every, speed, ground, first = .2 }) {
    const hub = $('.hub', box), canvas = make('canvas', 'flow'), ctx = canvas.getContext('2d'), halo = make('span', 'halo');
    const lit = make('span', 'lit', '<b><i></i></b>'), inner = $('i', lit);
    $('svg', box).after(canvas, halo); hub.prepend(lit); box.classList.add('flowing');
    const lanes = paths.map(d => { // evenly spaced points along each line
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d);
      const L = p.getTotalLength(); return Array.from({ length: 121 }, (_, i) => { const q = p.getPointAtLength(L * i / 120); return [q.x, q.y]; });
    });
    const loop = every * lanes.length; let W, H, k, dots = [];
    function fit() {
      const b = box.getBoundingClientRect(), zoom = b.width / box.clientWidth, h = hub.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio) * zoom;
      W = box.clientWidth; H = box.clientHeight; k = Math.max(.62, Math.min(1, W / view[0]));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      const size = h.width / zoom, cx = (h.left - b.left) / zoom + size / 2, cy = (h.top - b.top) / zoom + size / 2, grow = 5 * k;
      Object.assign(halo.style, { left: cx - size / 2 - grow + 'px', top: cy - size / 2 - grow + 'px', width: size + grow * 2 + 'px', height: size + grow * 2 + 'px' });
      const fast = speed * Math.max(.5, Math.min(1, W / view[0]));
      dots = lanes.map(points => {
        const at = points.map(([x, y]) => [x * W / view[0], y * H / view[1]]), far = [0];
        for (let i = 1; i < at.length; i++) far.push(far[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
        let i = 0; while (i < 120 && (Math.abs(at[i][0] - cx) > size / 2 || Math.abs(at[i][1] - cy) > size / 2)) i++; // where it enters the square
        return { at, far, length: far[120], fast, enter: far[i] / fast, angle: Math.atan2(at[i][0] - cx, cy - at[i][1]) * 180 / Math.PI };
      });
      even();
    }
    // long lines start earlier, so the dots arrive one by one at an even pace
    const even = () => { const most = Math.max(...dots.map(d => d.enter)), least = Math.min(...dots.map((d, i) => i * every + most - d.enter)); dots.forEach(d => { d.late = most - d.enter - least; }); };
    const spot = (d, s) => { let i = 1; while (i < 120 && d.far[i] < s) i++; const p = (s - d.far[i - 1]) / (d.far[i] - d.far[i - 1]); return [mix(d.at[i - 1][0], d.at[i][0], p), mix(d.at[i - 1][1], d.at[i][1], p)]; };
    const N = 36; let dark = false;
    function frame(t) {
      ctx.clearRect(0, 0, W, H);
      const ring = new Float32Array(N), tail = 96 * k, r = 5 * k; let glowing = false;
      dots.forEach((d, i) => {
        const since = t - first - i * every - d.late; if (since < 0) return;
        const own = since % loop, s = own * d.fast;
        // the line warms up behind the dot and cools down again
        if (s < d.length + tail) {
          const head = Math.min(s, d.length), n = 16;
          for (let j = n; j >= 0; j--) {
            const q = s - tail * j / n; if (q < 0 || q > d.length) continue;
            const a = (1 - j / n) ** 1.6, [x, y] = spot(d, q), z = 15 * k; ctx.globalAlpha = a * .15; ctx.drawImage(spark, x - z, y - z, z * 2, z * 2);
          }
          ctx.lineWidth = 2.2 * k; ctx.lineCap = 'butt';
          for (let j = n; j > 0; j--) {
            const a = s - tail * j / n, b = s - tail * (j - 1) / n; if (b <= 0 || a >= d.length) continue;
            const p = spot(d, Math.max(0, a)), q = spot(d, Math.min(d.length, b + .4)); ctx.globalAlpha = (1 - (j - .5) / n) ** 1.5 * .75;
            ctx.strokeStyle = '#ffa57f'; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          if (s < d.length) { const [x, y] = spot(d, head); ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.fillStyle = ground; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r - 1.5 * k, 0, 7); ctx.fillStyle = '#ff895e'; ctx.fill(); }
        }
        // inside: the light spreads from where the dot came in, both ways round, and dissolves where the two meet
        let age = own - d.enter; if (age < 0 && since >= loop) age += loop;
        if (age < 0 || age > PACE.glow) return;
        glowing = true;
        const p = age / PACE.glow, front = smooth(p) * 1.12, power = smooth(unit(p / .16)) * (1 - smooth(unit((p - .5) / .5)));
        for (let a = 0; a < N; a++) {
          let far = Math.abs((a * 360 / N - d.angle + 540) % 360 - 180) / 180; far = far - front;
          ring[a] += power * Math.exp(-((far / (far < 0 ? .42 : .2)) ** 2));
        }
      });
      if (!glowing) { if (!dark) { dark = true; halo.style.opacity = inner.style.opacity = 0; } return; }
      dark = false;
      const round = (c, top) => `conic-gradient(${Array.from({ length: N + 1 }, (_, a) => `rgba(${c},${r2(Math.min(1, ring[a % N]) * top)})`)})`;
      halo.style.opacity = inner.style.opacity = 1; halo.style.background = round(ORANGE, .5); inner.style.background = round('255,226,204', .6);
    }
    fit(); const p = player(name, box, frame, { start: .4, stop: .1 });
    let size = W + 'x' + H; new ResizeObserver(() => { if (box.clientWidth + 'x' + box.clientHeight !== size) { fit(); size = W + 'x' + H; frame(p.t); } }).observe(box);
  }
  connect('hero', $('.map'), {
    view: [1294, 277], ground: '#131314', ...PACE.hero, first: .5,
    paths: ['M229 57H318C397 57 391 129 475 129H647', 'M953 150H647', 'M229 243H318C397 243 391 171 475 171H647', 'M1065 57H976C897 57 903 129 819 129H647', 'M341 150H647', 'M1065 243H976C897 243 903 171 819 171H647'],
  });
  connect('fan', $('.fan'), {
    view: [227, 188], ground: '#18181a', ...PACE.fan,
    paths: ['M26 26H54c62 0 46 68 103 68H188', 'M26 162H54c62 0 46-68 103-68H188', 'M26 94H188'],
  });

  /* ---------- switches: the accounts are turned on one by one, then off again ---------- */
  {
    const list = $('.acc'), rows = $$('li', list), ON = [.5, 1.2, 1.9], OFF = [4.3, 4.75, 5.2], LOOP = 6.4;
    list.classList.add('live');
    player('switches', list.closest('.pic'), t => { const own = t % LOOP; rows.forEach((row, i) => { const on = own >= ON[i] && own < OFF[i]; row.classList.toggle('off', !on); row.lastElementChild.classList.toggle('on', on); }); });
  }

  /* ---------- messages: never more than two. The stack glides up as one piece: the top one fades out, then the new one fades in at the bottom.
     The browser itself runs these (not the clock above), so nothing else on the page can make them stutter. ---------- */
  {
    const pic = $('.talk'), INTRO = 3.2, LOOP = 10, STEPS = [0, 1.75, 5, 6.75], MOVE = 1, GAP = 16, GLIDE = 'cubic-bezier(.5,0,.15,1)', FADE = 'cubic-bezier(.4,0,.6,1)';
    pic.append(...[['q', 'And which one should I pause?'], ['a', 'Studio shot. 1 in 3 orders come back.']].map(([c, s]) => { const p = make('p', c); p.textContent = s; p.setAttribute('aria-hidden', true); return p; }));
    const all = $$('p', pic); pic.classList.add('live'); let runs = [], size = '', on = false;
    const at = y => `translate3d(0,${y}px,0)`, now = () => runs[1]?.currentTime ?? 0; // the loop's clock (its delay is the intro)
    function fit() {
      const H = pic.clientHeight, h = all.map(p => p.offsetHeight), time = now(); size = pic.clientWidth + 'x' + H; runs.forEach(r => r.cancel());
      // the two places of a pair, centred and on whole pixels, so the text stays sharp
      const top = (a, b) => Math.round((H - h[a] - h[b] - GAP) / 2), low = (a, b) => top(a, b) + h[a] + GAP;
      const way = all.map(() => []), seen = all.map(() => []), k = (s, v, easing) => ({ offset: s / LOOP, ...v, easing });
      STEPS.forEach((s, i) => { // i leaves, i + 1 moves up, i + 2 comes in, all by the same distance
        const [a, b, c] = [i, i + 1, i + 2].map(n => n % 4), d = low(a, b) - top(b, c);
        [[a, top(a, b)], [b, low(a, b)], [c, low(b, c) + d]].forEach(([n, y]) => way[n].push(k(s, { transform: at(y) }, GLIDE), k(s + MOVE, { transform: at(y - d) }, 'linear')));
        seen[a].push(k(s, { opacity: 1 }, FADE), k(s + .45, { opacity: 0 }, 'linear')); seen[c].push(k(s + .4, { opacity: 0 }, FADE), k(s + MOVE, { opacity: 1 }, 'linear'));
      });
      const whole = list => { const l = list.sort((x, y) => x.offset - y.offset); return [...(l[0].offset ? [{ ...l[0], offset: 0, easing: 'linear' }] : []), ...l, { ...l[l.length - 1], offset: 1 }]; };
      runs = all.flatMap((p, n) => {
        const first = n > 1 ? [{ opacity: 0 }, { opacity: 0 }] : (s => { const y = n ? low(0, 1) : top(0, 1), o = v => v / INTRO; return [{ offset: 0, opacity: 0, transform: at(y + 14) }, { offset: o(s), opacity: 0, transform: at(y + 14), easing: 'cubic-bezier(.2,.6,.2,1)' }, { offset: o(s + .6), opacity: 1, transform: at(y) }, { offset: 1, opacity: 1, transform: at(y) }]; })(n ? 1 : .15);
        const loop = { delay: INTRO * 1000, duration: LOOP * 1000, iterations: Infinity };
        return [p.animate(first, { duration: INTRO * 1000 }), p.animate(whole(way[n]), loop), p.animate(whole(seen[n]), loop)];
      });
      runs.forEach(r => { r.pause(); r.currentTime = time; if (on) r.play(); });
    }
    const p = players.talk = {
      // built again each time it comes into view: phones can drop running animations (after a tab switch, for one), which left the messages piled at the top
      play() { if (on) return; on = true; fit(); }, pause() { on = false; runs.forEach(r => r.pause()); },
      seek(t) { p.held = true; p.pause(); runs.forEach(r => { r.currentTime = t * 1000; }); }, get t() { return now() / 1000; }, get playing() { return on; },
    };
    fit();
    new IntersectionObserver(a => { if (p.held) return; const r = a[a.length - 1].intersectionRatio; if (r >= .45) p.play(); else if (r < .15) p.pause(); }, { threshold: [0, .1, .15, .2, .4, .45, .5] }).observe(pic);
    const refit = () => { if (pic.clientWidth + 'x' + pic.clientHeight !== size) fit(); };
    new ResizeObserver(refit).observe(pic); document.fonts.ready.then(fit);
    addEventListener('pageshow', fit); document.addEventListener('visibilitychange', () => { if (!document.hidden) fit(); });
  }

  /* ---------- goal: one place to look at a time. The chat is alone in the middle until the answer is there, then it moves aside and
     hands over to the budget, which hands back for the approval. The side that waits is dimmed. Plays once and stays. ---------- */
  {
    const stage = $('.stage'), chat = $('.chat', stage), card = $('.card', stage), wire = $('.wire', stage), signal = $('i', wire);
    const ask = $(':scope > .q', chat), work = $('.work', chat), reply = $('.reply', chat), btns = $('.btns', chat), box = $('.box', chat), yes = $('button', btns);
    const SAID = ask.textContent, HINT = box.textContent, N = 130, A = 60, M = 45;
    box.replaceChildren(make('span')); const typed = box.firstChild;

    // the moments, in seconds. On a phone nothing plays by itself: the chat is already answered when it comes into view,
    // and only Approve moves anything: the page goes down to the budget, the approval travels along the line and the dial plays.
    const PHONE = innerWidth <= 860;
    const T = PHONE ? { show: -1, type: -10, send: -9.5, work: -9, run: [-9, -9, -9], check: [-8.9, -8.9, -8.9], think: -8.5, say: -8.3, say2: -8.2,
      hand: -6, dot: -5.5, line: -5.5, card: -5.5, land: -5.5, lines: -5, back: -2, press: .3,
      signal: 1.05, move: 1.75, set: 3.3, rest: 4.1, end: 4.7 } : { show: 0, type: .35, send: 2.7, // types from the first moment
      work: 3.3, run: [3.9, 5.2, 6.5], check: [5.05, 6.35, 7.65], think: 8.1, say: 9.1, say2: 10.5,
      hand: 11.7,                   // the chat moves aside
      dot: 12.35, line: 12.45, card: 12.7, land: 13.08, // its dot opens, the line grows out of it, the budget comes to meet it, the second dot opens where they touch
      lines: 13.35, move: 15.1,
      back: 16.65, press: 17.7,     // back to the chat, and here it waits: nothing moves until someone clicks Approve
      signal: 17.95, set: 18.55, rest: 19.45, end: 20.05 };
    let approved = false;

    // spinners next to the three checks
    const items = $$('li', work).map(li => {
      const spin = make('span', 'spin', '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke-width="1.5"><circle cx="8" cy="8" r="6" stroke="#4a4a4e"/><path d="M8 2a6 6 0 0 1 6 6" stroke="#ff6336" stroke-linecap="round"/></svg>'); li.append(spin);
      const path = $('.ck path', li); path.setAttribute('pathLength', 1); path.setAttribute('stroke-dasharray', '1 1.2');
      return { li, spin, arc: $('path', spin), path, count: $('span', li) };
    });
    const tally = $('p span', work);
    const words = $$('p', reply).map(p => { p.innerHTML = p.textContent.split(' ').map(w => `<span>${w}</span>`).join(' '); return $$('span', p); });
    const wait = make('span', 'wait', '<i></i><i></i><i></i>'); words[0][0].parentNode.before(wait);

    // the dial
    const ticks = $$('.dial rect', card), GREY = rgb('#bfb8a6');
    const full = ticks.map((_, i) => blend([222, 60, 8], [255, 112, 64], Math.min(i / 104, 1))), more = ticks.map((_, i) => blend([255, 104, 56], [255, 150, 104], unit((i - A) / 44)));
    const dial = $('.dial', card), plus = $('p', dial), now = make('p', '', '<b>$130</b>a day'), set = make('p', 'set', '<svg viewBox="-13 -13 52 52" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.5l5 5 9.500-11"/></svg>Set for next week'); plus.after(now, set);
    now.setAttribute('aria-hidden', true);
    const total = $('.top span', card), rows = $$('.row', card).map(r => ({ row: r, old: $('.old', r), fresh: $('.new', r), value: $('b', r) }));

    // the side that waits is dimmed with the page colour on top, not with transparency: the dot grid behind must not show through
    const [chatDim, cardDim] = [chat, card].map(e => { const d = make('span', 'dim'); e.append(d); return d; });

    let tall, aside = 0, size = '';
    function fit() {
      stage.classList.remove('live'); [stage, chat, card].forEach(e => { e.style.minHeight = e.style.height = ''; delete e._was?.height; });
      rows.forEach(r => { text(r.value, r === rows[0] ? '$105' : '$25'); r.fresh.style.width = r.fresh.style.marginLeft = ''; delete r.fresh._was; r.w = r.fresh.offsetWidth; });
      const end = chat.offsetHeight, foot = e => { let y = e.offsetHeight; for (; e !== chat; e = e.offsetParent) y += e.offsetTop; return y + 20 + 68; };
      const ps = $$('p', reply), p1 = ps[0], p2 = ps[ps.length - 1];
      tall = { chat: [137, foot(ask), foot(work), foot(p1), foot(p2), end].map(v => Math.min(v, end)) };
      aside = innerWidth > 1140 ? (stage.clientWidth - chat.offsetWidth) / 2 - (chat.offsetLeft - stage.offsetLeft) : 0; // from its place to the middle
      stage.style.minHeight = stage.offsetHeight + 'px'; stage.classList.add('live'); size = stage.clientWidth;
    }
    const steps = (t, values, times, length = .8) => times.reduce((v, at, i) => v + (values[i + 1] - values[i]) * ramp(t, at, length, soft), values[0]);
    const rise = (e, p, y = 10) => style(e, { opacity: r2(p), transform: p === 1 ? 'none' : `translateY(${r2(y * (1 - p))}px)` });

    function frame(t) {
      const side = innerWidth > 1140, CHAT = .42, CARD = .55;
      const over = ramp(t, T.hand + .5, .6, inOut), back2 = ramp(t, T.back - .1, .55, inOut), set2 = ramp(t, T.signal + .25, .5, inOut), all = ramp(t, T.rest, .6, inOut);
      const chatLit = PHONE ? 1 : mix(1, CHAT, Math.max(0, over - back2 + set2 - all)), cardLit = PHONE ? 1 : mix(1, CARD, Math.max(0, back2 - set2));
      const inn = ramp(t, T.show, .7), slide = ramp(t, T.hand, 1, inOut), shown = ramp(t, T.card, .75);
      style(chatDim, { opacity: r2(1 - chatLit) }); style(cardDim, { opacity: r2(1 - cardLit) });
      style(chat, { opacity: r2(inn), transform: inn === 1 && (slide === 1 || !aside) ? 'none' : `translate(${r2(aside * (1 - slide))}px,${r2(16 * (1 - inn))}px)`, height: r2(steps(t, tall.chat, [T.send, T.work, T.think, T.say2 - .2, T.back])) + 'px' });
      style(card, { opacity: r2(shown), transform: shown === 1 ? 'none' : side ? `translateX(${r2(34 * (1 - shown))}px)` : `translateY(${r2(24 * (1 - shown))}px)` });
      const grow = ramp(t, T.line, .75, smooth), one = ramp(t, T.dot, .45, back), two = ramp(t, T.land, .45, back);
      style(wire, { visibility: one ? 'visible' : 'hidden', transform: slide === 1 || !aside ? 'none' : `translateX(${r2(aside * (1 - slide))}px)`, backgroundSize: side ? `${r2(grow * 100)}% 100%` : `100% ${r2(grow * 100)}%` });
      if (wire._one !== one) wire.style.setProperty('--one', wire._one = one); if (wire._two !== two) wire.style.setProperty('--two', wire._two = two);
      if (wire._ring !== cardLit) wire.style.setProperty('--ring', `rgba(245,242,234,${wire._ring = cardLit})`);

      // typed, then sent
      const n = Math.floor(unit((t - T.type) / 1.9) * SAID.length), typing = t >= T.type && t < T.send;
      text(typed, typing && n ? SAID.slice(0, n) : HINT); style(typed, { color: typing && n ? '#f7f5ef' : '', opacity: r2(t < T.send ? 1 : ramp(t, T.send, .4)) });
      rise(ask, ramp(t, T.send + .05, .5), 22);

      // the approval travels along the line
      const going = t >= T.signal && t < T.signal + .6, go = going ? inOut((t - T.signal) / .6) : 0, path = going ? side ? wire.offsetWidth : wire.offsetHeight : 0;
      style(signal, { opacity: going ? 1 : 0, [side ? 'left' : 'top']: r2(go * path - 4) + 'px' });

      // the three checks
      rise(work, ramp(t, T.work + .2, .5));
      items.forEach((it, i) => {
        const run = t >= T.run[i], ok = ramp(t, T.check[i], .35, inOut);
        style(it.li, { color: run ? '' : '#77777b' }); style(it.count, { opacity: r2(ok) });
        style(it.spin, { opacity: r2(1 - ok), transform: run ? `rotate(${Math.round((t - T.run[i]) * 400)}deg)` : 'none' }); style(it.arc, { opacity: run ? 1 : 0 });
        style(it.path, { strokeDashoffset: 1 - ok, visibility: ok ? 'visible' : 'hidden' });
      });
      text(tally, T.check.filter(a => t >= a).length + ' of 3');

      // the answer, word by word
      style(reply, { opacity: r2(ramp(t, T.think + .15, .4)) });
      style(wait, { opacity: r2(1 - ramp(t, T.say - .15, .15)), visibility: t < T.say ? 'visible' : 'hidden' });
      [...wait.children].forEach((d, i) => style(d, { opacity: r2(.62 + .38 * Math.cos((t - T.think) * 6.3 - i * .95)) }));
      words.forEach((list, k) => list.forEach((w, i) => style(w, { opacity: r2(ramp(t, [T.say, T.say2, T.say2 + words[1].length * .04][k] + i * .04, .3)) })));
      rise(btns, ramp(t, T.back + .2, .5)); text(yes, t > T.press ? 'Approved' : 'Approve'); yes.disabled = t < T.back + .5 || t > T.press; btns.classList.toggle('waits', t >= T.press - .1 && t <= T.press);

      // the dial
      const moved = ramp(t, T.move, .5, inOut);
      style(total, { opacity: r2(ramp(t, T.move + .2, .4)) });
      const face = (e, p) => style(e, { opacity: r2(p), transform: p === 1 ? 'none' : `scale(${r2(mix(.95, 1, p))})` });
      face(now, ramp(t, T.lines - .2, .4) * (1 - ramp(t, T.move - .05, .25))); face(plus, ramp(t, T.move + .12, .4) * (1 - ramp(t, T.set - .05, .25))); face(set, ramp(t, T.set + .12, .4));
      ticks.forEach((r, i) => {
        const grown = ramp(t, T.lines + i * .006, .45, back), used = i < A ? 1 : 0, longer = i >= A && i < A + M ? ramp(t, T.move + .1 + (i - A) * .022, .4, back) : 0, rest = longer ? ramp(t, T.set + (i - A) * .01, .4) : 0;
        let c = longer ? blend(blend(GREY, more[i], unit(longer)), full[i], rest) : blend(GREY, full[i], used);
        const h = r2(Math.max(0, 34 * grown * (1 + .32 * longer * (1 - rest)))), fill = css(c);
        if (r._h !== h) { r._h = h; r.setAttribute('height', h); r.setAttribute('y', r2(-121 - h / 2)); } if (r._c !== fill) { r._c = fill; r.setAttribute('fill', fill); }
      });
      const added = Math.round(M * unit((t - T.move - .1) / (M * .022)));
      rows.forEach((r, i) => {
        style(r.old, { color: css(blend([27, 27, 25], [141, 139, 131], moved)) });
        style(r.fresh, { opacity: r2(moved), width: r2(r.w * moved) + 'px', marginLeft: r2(-10 * (1 - moved)) + 'px' }); text(r.value, '$' + (i ? 70 - added : 60 + added));
      });
    }
    fit();
    const p = player('goal', stage.parentNode, frame, {
      start: .2, stop: .05, end: T.end, // the headline is on screen
      // so nothing is missed: a few letters in, typing waits until the chat is on screen, and on a phone the budget (below the chat) waits too
      wait: (t, step) => {
        if (t < T.press && t + step >= T.press && !approved) { if (t !== T.press - .001) { p.t = T.press - .001; frame(p.t); } return true; }
        // scrolled past the chat on a phone: the rest of it runs in half a second, so the budget is never an empty space
        if (innerWidth <= 1140 && t < T.card && chat.getBoundingClientRect().top < -.2 * tall.chat[5]) { p.t = Math.min(T.card, t + step * T.card / .5); return false; }
        const at = [[T.type + .3, chat, .75], [T.hand, card, .45]].find(([at]) => t < at && t + step >= at); if (!at) return false;
        const b = at[1].getBoundingClientRect(); return b.top + b.height * at[2] > innerHeight;
      },
      again: () => { approved = false; fit(); },
      finish() { stage.classList.remove('live'); stage.style.minHeight = ''; [chat, card].forEach(e => { e.style.height = ''; }); rows.forEach(r => { r.fresh.style.width = ''; }); },
    });
    yes.addEventListener('click', () => { approved = true; p.t = Math.max(p.t, T.press - .001); if (PHONE) card.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    const refit = () => { if (p.done) return; fit(); frame(p.t); };
    new ResizeObserver(() => { if (stage.clientWidth !== size) refit(); }).observe(stage); document.fonts.ready.then(refit);
  }

  /* ---------- tools grid: icons near the mouse lean towards it, like a weak magnet. The boxes never move.
     Each box the mouse passes takes a faint wash of its logo's own colour and lets it go slowly, and the grid lines
     near the mouse light up a little, with a short trail behind. Only with a mouse: nothing changes on touch screens. ---------- */
  {
    const list = $('.apps ul'), area = list.parentNode, icons = $$('li', list).map(li => ({ li, img: $('img', li), x: 0, y: 0, vx: 0, vy: 0, v: 0 }));
    let mouse = null, raf = 0, last = 0, box = null;
    const soft = document.createElement('canvas'), sharp = document.createElement('canvas'), sc = soft.getContext('2d'), hc = sharp.getContext('2d'), lines = document.createElement('canvas');
    soft.className = 'soft'; sharp.className = 'sharp'; list.append(soft, sharp);
    const LOW = 4, LIFE = .85, KICK = .95, trail = [];
    const burst = a => a < .12 ? 1 - (1 - a / .12) ** 4 : a < .17 ? 1 : a < .52 ? 1 - ((a - .17) / .35) ** 2.6 : -.1 * Math.sin(Math.PI * (a - .52) / .16) * Math.exp(-(a - .52) / .11); // the colour layer is drawn at a quarter size: it is only light
    // the colour of each logo, from its own pixels; one-colour logos give a neutral light
    const tint = i => {
      try {
        const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 24; g.drawImage(i.img, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data; let r = 0, gg = 0, b = 0, w = 0;
        for (let k = 0; k < d.length; k += 4) { const hi = Math.max(d[k], d[k + 1], d[k + 2]), lo = Math.min(d[k], d[k + 1], d[k + 2]), q = d[k + 3] / 255 * (hi - lo) / 255; r += d[k] * q; gg += d[k + 1] * q; b += d[k + 2] * q; w += q; }
        i.rgb = w > 4 ? [r / w, gg / w, b / w].map(Math.round) : [235, 233, 228];
      } catch { i.rgb = [235, 233, 228]; }
    };
    const fit = () => {
      const b = list.getBoundingClientRect(), W = Math.round(b.width), H = Math.round(b.height), k = Math.min(2, devicePixelRatio);
      for (const i of icons) { const r = i.li.getBoundingClientRect(); Object.assign(i, { l: r.left - b.left, t: r.top - b.top, w: r.width, h: r.height, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2, shown: r.width > 0 }); if (!i.rgb && i.img.complete) tint(i); }
      if (box && box.W === W && box.H === H) return; box = { W, H, k };
      soft.width = Math.ceil(W / LOW); soft.height = Math.ceil(H / LOW); sharp.width = lines.width = W * k; sharp.height = lines.height = H * k;
      for (const c of [soft, sharp]) { c.style.width = W + 'px'; c.style.height = H + 'px'; }
      const g = lines.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#8d8d93'; // the grid lines, lighter, to be shown only near the mouse
      for (const i of icons) { if (!i.shown) continue; const s = getComputedStyle(i.li); if (parseFloat(s.borderRightWidth)) g.fillRect(i.l + i.w - 1, i.t, 1, i.h); if (parseFloat(s.borderBottomWidth)) g.fillRect(i.l, i.t + i.h - 1, i.w, 1); }
    };
    // light at the mouse and along the trail behind it, fading with age
    const light = (g, radius, strength, now) => {
      const spots = trail.map(p => [p.x, p.y, 1 - (now - p.at) / 1000 / LIFE]); if (mouse) spots.push([mouse.x, mouse.y, 1]);
      for (const [x, y, life] of spots) {
        if (life <= 0) continue; const a = strength * life * life, r = radius * (.7 + .3 * life), gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgb(255 255 255 / ${a})`); gr.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    };
    const move = now => {
      const step = Math.min(.032, Math.max(.001, (now - last) / 1000)), { pull, reach } = PACE.icons; last = now; let busy = !!mouse;
      for (const i of icons) {
        let tx = 0, ty = 0;
        if (mouse) { const dx = mouse.x - i.cx, dy = mouse.y - i.cy, far = (dx * dx + dy * dy) / (reach * reach); if (far < 1) { const f = pull * (1 - far) ** 2; tx = dx * f; ty = dy * f; } }
        // clicks: a quick burst out, a short hold, then pulled home like a magnet (slow at first, faster as it gets close) with a small settle
        let kx = 0, ky = 0;
        if (i.kicks?.length) {
          i.kicks = i.kicks.filter(k => now - k.at < KICK * 1000);
          for (const k of i.kicks) { const e = burst((now - k.at) / 1000); kx += k.x * e; ky += k.y * e; }
          const m = Math.hypot(kx, ky), cap = 42; if (m > cap) { kx *= cap / m; ky *= cap / m; } if (i.kicks.length) busy = true;
        }
        // a damped spring that never overshoots
        const w = mouse ? 9 : 6; i.vx += (w * w * (tx - i.x) - 2 * w * i.vx) * step; i.vy += (w * w * (ty - i.y) - 2 * w * i.vy) * step; i.x += i.vx * step; i.y += i.vy * step;
        if (Math.abs(tx - i.x) + Math.abs(ty - i.y) + Math.abs(i.vx) + Math.abs(i.vy) > .03) busy = true; else { i.x = tx; i.y = ty; i.vx = i.vy = 0; }
        const px = i.x + kx, py = i.y + ky; i.img.style.transform = px || py ? `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0)` : '';
        // a box takes its logo's colour quickly while the mouse is in it, and lets it go slowly
        const inside = mouse && mouse.x >= i.l && mouse.x < i.l + i.w && mouse.y >= i.t && mouse.y < i.t + i.h;
        i.v = inside ? i.v + (1 - i.v) * Math.min(1, step * 12) : i.v * Math.exp(-step / .45); if (i.v < .004) i.v = 0; else busy = true;
      }
      while (trail.length && now - trail[0].at > LIFE * 1000) trail.shift(); if (trail.length) busy = true;
      if (box) {
        const { k } = box; sc.clearRect(0, 0, soft.width, soft.height); hc.setTransform(1, 0, 0, 1, 0, 0); hc.clearRect(0, 0, sharp.width, sharp.height);
        for (const i of icons) if (i.v && i.rgb && i.shown) {
          const x = i.cx / LOW, y = i.cy / LOW, gr = sc.createRadialGradient(x, y, 0, x, y, Math.max(i.w, i.h) * .75 / LOW);
          gr.addColorStop(0, `rgb(${i.rgb.join(' ')} / ${.15 * i.v})`); gr.addColorStop(1, `rgb(${i.rgb.join(' ')} / ${.04 * i.v})`); sc.fillStyle = gr; sc.fillRect(i.l / LOW, i.t / LOW, i.w / LOW, i.h / LOW);
        }
        // the lit lines: light first, then only where the lines are
        hc.setTransform(k, 0, 0, k, 0, 0); light(hc, 170, .6, now); hc.setTransform(1, 0, 0, 1, 0, 0);
        hc.globalCompositeOperation = 'source-in'; hc.drawImage(lines, 0, 0); hc.globalCompositeOperation = 'source-over';
      }
      raf = busy ? requestAnimationFrame(move) : 0;
    };
    const go = () => { if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(move); } };
    area.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return; if (!mouse) fit(); const b = list.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, p = trail[trail.length - 1];
      if (!still.matches && (!p || Math.hypot(x - p.x, y - p.y) > 7)) trail.push({ x, y, at: performance.now() }); mouse = { x, y }; go();
    });
    area.addEventListener('pointerleave', () => { if (mouse) { mouse = null; go(); } });
    // a click pushes the icons around it a little away; the same spring brings them back. Clicks add up, so it can be played with
    area.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button || still.matches || e.target.closest('a')) return; fit(); const b = list.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, R = 300;
      const at = performance.now();
      for (const i of icons) {
        if (!i.shown) continue; const dx = i.cx - x, dy = i.cy - y, d = Math.hypot(dx, dy); if (d >= R) continue;
        const f = 32 * (1 - d / R) ** 1.5 / Math.max(d, 1); (i.kicks ||= []).push({ x: dx * f, y: dy * f, at });
      }
      if (!mouse) mouse = { x, y }; go();
    });
    addEventListener('resize', () => { box = null; });
  }

  /* ---------- closing blocks: a row rises as soon as it is on screen, from the outside in, the logo last.
     Only rows you can see: scroll fast and they all come at once, one after the other. ---------- */
  {
    const wall = $('.blocks'), all = [...wall.children].map(e => { const c = +e.style.getPropertyValue('--c'), pc = +e.style.getPropertyValue('--pc'), r = +e.style.getPropertyValue('--r'); return { e, r, c: c > 9 ? 19 - c : c, pc: 5 - Math.abs(pc - 5), logo: e.tagName === 'SPAN' }; });
    wall.classList.add('live'); let shown = 0;
    const check = () => {
      const b = wall.parentNode.getBoundingClientRect();
      if (b.top > innerHeight) { if (shown) { shown = 0; all.forEach(x => x.e.classList.remove('in')); } return; } // scrolled back up: ready to play again
      const w = wall.getBoundingClientRect(), cell = all[0].e.offsetWidth, first = innerWidth <= 1140 ? 1 : 0, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4, phone = innerWidth <= 640;
      // on a phone the blocks frame the text, top and bottom: rows are counted from where they sit
      for (const x of all) { x.row = phone ? Math.round(x.e.offsetTop / cell) + 1 : x.r; x.col = phone ? x.pc : x.c; }
      const reach = end ? 99 : Math.floor((innerHeight - w.top) / cell - .3 + first); // the lowest row with a third of it on screen
      if (reach <= shown) return;
      for (const x of all) if (x.row > shown && x.row <= reach) { x.e.style.setProperty('--d', ((x.row - Math.max(1, shown + 1)) * .055 + x.col * .035 + (x.logo ? .06 : 0)).toFixed(2) + 's'); x.e.classList.add('in'); }
      shown = reach;
    };
    let due = 0; const later = () => { due ||= requestAnimationFrame(() => { due = 0; check(); }); };
    new IntersectionObserver(a => { if (a[a.length - 1].isIntersecting) { addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); } else { removeEventListener('scroll', later); removeEventListener('resize', later); } later(); }).observe(wall.parentNode);
  }
  /* ---------- closing grid under the mouse: only the cell the mouse is over lights up, an outlined cell with a faint Kiln wash
     and a thin Kiln line, an orange block a little warmer. It lets go quickly, so a short trail follows the mouse.
     Leaving the section clears it almost at once. Over the middle box with the headline nothing lights up. The logos stay still. Only with a mouse. ---------- */
  {
    const end = $('.end'), wall = $('.blocks'), say = $('.say'), parts = [...wall.children];
    const FILL = .14, LINE = .6, HOLD = .3, GONE = .1; // how strong, and how fast a cell lets go inside the grid and after leaving it
    let mouse = null, raf = 0, last = 0, g = null;
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.className = 'gridlight'; end.prepend(canvas);
    const fit = () => { // the grid: 20 columns, lines on every whole cell
      const b = end.getBoundingClientRect(), W = Math.round(b.width), H = Math.round(b.height), cell = W / 20, k = Math.min(2, devicePixelRatio), cols = 20, rows = Math.ceil(H / cell);
      const blocks = new Map(); for (const e of parts) { const r = e.getBoundingClientRect(); blocks.set(Math.round((r.left - b.left) / cell) + ',' + Math.round((r.top - b.top) / cell), e); }
      if (!g || g.W !== W || g.H !== H) { canvas.width = W * k; canvas.height = H * k; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; }
      // the middle box: the page colour behind the headline covers the grid there
      const m = getComputedStyle(say, '::before'), s = say.getBoundingClientRect(), box = m.display === 'none' ? null : { l: s.left - b.left + parseFloat(m.left), t: s.top - b.top + parseFloat(m.top), w: parseFloat(m.width), h: parseFloat(m.height) };
      g = { W, H, cell, k, cols, rows, blocks, box, v: g && g.cols === cols && g.rows === rows ? g.v : new Float32Array(cols * rows) };
    };
    const move = now => {
      const step = Math.min(.032, Math.max(.001, (now - last) / 1000)); last = now; let busy = !!mouse;
      if (!g) fit(); const { cols, rows, cell, k, v, blocks } = g, inBox = mouse && g.box && mouse.x >= g.box.l - 1 && mouse.x < g.box.l + g.box.w + 1 && mouse.y >= g.box.t - 1 && mouse.y < g.box.t + g.box.h + 1, over = mouse && !inBox && [Math.floor(mouse.x / cell), Math.floor(mouse.y / cell)], hold = mouse ? HOLD : GONE;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(k, 0, 0, k, 0, 0);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, on = over && over[0] === c && over[1] === r;
        v[i] = still.matches ? +!!on : on ? v[i] + (1 - v[i]) * Math.min(1, step * 16) : v[i] * Math.exp(-step / hold);
        if (v[i] < .004) v[i] = 0; else busy = true;
        const a = v[i], block = blocks.get(c + ',' + r);
        if (block) { block.style.setProperty('--hl', a.toFixed(3)); continue; }
        if (!a) continue;
        const x0 = Math.round(c * cell), y0 = Math.round(r * cell), x1 = Math.round((c + 1) * cell), y1 = Math.round((r + 1) * cell);
        ctx.fillStyle = `rgb(255 99 54 / ${FILL * a})`; ctx.fillRect(x0 + 1, y0 + 1, x1 - x0 - 1, y1 - y0 - 1);
        ctx.fillStyle = `rgb(255 99 54 / ${LINE * a})`; ctx.fillRect(x0, y0, x1 - x0 + 1, 1); ctx.fillRect(x0, y1, x1 - x0 + 1, 1); ctx.fillRect(x0, y0, 1, y1 - y0); ctx.fillRect(x1, y0, 1, y1 - y0);
      }
      raf = busy ? requestAnimationFrame(move) : 0;
    };
    const go = () => { if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(move); } };
    end.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (!mouse) fit(); const b = end.getBoundingClientRect(); mouse = { x: e.clientX - b.left, y: e.clientY - b.top }; go(); });
    end.addEventListener('pointerleave', () => { if (mouse) { mouse = null; go(); } });
    addEventListener('resize', () => { g = null; });
  }

  window.adneckMotion = players;
});
