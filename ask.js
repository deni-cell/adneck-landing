/* "Ask once and the ad work gets done."
   One clock runs everything. The first question is typed and the icons pop out once. After that a change of tab is one step,
   on its own or on a click: the next question is simply there, and the picture starts at once.
   One orange line runs through all six: it bends from left to right out of the old picture into the new one, while the old
   picture clears from left to right. So the stage is never empty, and the lit tab always matches the picture.
   All times are in seconds. Change the numbers here to change the pace of all six tabs at once. */
const TIME = {
  tab: 7.5,       // length of every tab, and of the orange line above it
  type: .35,      // the first message starts typing
  typeFor: .95,   // how long the typing takes
  icons: 1.95,    // the finished message rests for a moment, then the icons pop out from behind it
  iconsFor: .75,
  picture: 1.95,  // the first picture starts together with the icons
  bend: .65,      // the orange line of the old picture bends into the line of the new one, this long at every point
  clear: .6,      // the old picture is gone this fast, from left to right
  swap: .3,       // the old question makes room for the new one
};
const START_AT = .7;   // starts once this much of the section is on screen
const STOP_AT = .25;   // freezes when less than this is left, and goes on from there when it is back on screen

// Safari runs scripts before the stylesheets (fonts included) are in, and would measure an unstyled page: wait for them
Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.sheet || new Promise(done => { l.addEventListener('load', done); l.addEventListener('error', done); }))).then(() => {
  const section = document.querySelector('.ask');
  const shows = section.querySelector('.shows'), week = section.querySelector('.week');
  const row = section.querySelector('.askq'), bubble = row.querySelector('.q'), deck = row.querySelector('.deck');
  const tabs = [...section.querySelectorAll('.tabs button')];
  const ORANGE = '#ff6336', DOT = '#ff895e', TEXT = '#f7f5ef', SUB = '#a9a9ac', AXIS = '#8d8d91';

  /* ---------- easing and timeline ---------- */
  const unit = v => v < 0 ? 0 : v > 1 ? 1 : v, mix = (a, b, p) => a + (b - a) * p, r1 = n => Math.round(n * 10) / 10;
  const E = {
    line: p => p,
    out: p => 1 - (1 - p) ** 3,
    inOut: p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2,
    sweep: p => .5 - Math.cos(Math.PI * p) / 2,
    back: p => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2,
  };
  // the share of the time at which a sweep has covered `x` (0 to 1)
  const sweepTime = x => Math.acos(1 - 2 * x) / Math.PI;

  class Timeline {
    tracks = [];
    add(start, length, fn, ease = E.out) { this.tracks.push({ start, length, fn, ease, last: -1 }); return this; }
    seek(t) { for (const k of this.tracks) { const p = unit((t - k.start) / k.length); if (p !== k.last) { k.last = p; k.fn(k.ease(p)); } } }
    fade(el, at, length = .4) { return this.add(at, length, p => { el.style.opacity = p; }); }
    rise(el, at, y = 10, x = 0, length = .55) { return this.add(at, length, p => { el.style.opacity = p; el.style.transform = `translate(${x * (1 - p)}px,${y * (1 - p)}px)`; }); }
    pop(el, at, from = .5, length = .45) { this.add(at, length * .5, p => { el.style.opacity = p; }); return this.add(at, length, p => { el.style.transform = `scale(${mix(from, 1, p)})`; }, E.back); }
    // uncovers from left to right with a soft edge
    reveal(el, at, length, ease = E.sweep, edge = 70) {
      const W = el.getBoundingClientRect().width;
      return this.add(at, length, p => { const x = p * (W + edge); el.style.maskImage = p === 1 ? 'none' : `linear-gradient(90deg, #000 ${r1(x - edge)}px, #0000 ${r1(x)}px)`; }, ease);
    }
    grow(el, at, length = .3) { return this.add(at, length, p => { el.style.transform = `scaleY(${p})`; }); }
    draw(el, at, length, ease = E.inOut) { el.setAttribute('pathLength', 1); el.setAttribute('stroke-dasharray', '1 1.1'); return this.add(at, length, p => { el.setAttribute('stroke-dashoffset', 1 - p); el.style.visibility = p ? '' : 'hidden'; }, ease); }
    count(el, at, length, from, to, text = n => n, ease = E.inOut) { return this.add(at, length, p => { el.textContent = text(Math.round(mix(from, to, p))); }, ease); }
  }

  /* ---------- drawing helpers ---------- */
  const LOGO = { meta: 'meta', google: 'google-ads', tiktok: 'tiktok-on-white', instagram: 'instagram', youtube: 'youtube', note: 'tiktok' };
  const el = (cls, css, html = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; e.innerHTML = html; return e; };
  const low = H => H < 400 ? H - 32 : H - 52;  // where the small print sits on small screens; under 400 tall means phone
  const pen = (box, W, H) => {
    const put = e => (box.append(e), e);
    const api = {
      put,
      svg: inner => put(el('', `left:0;top:0;width:${W}px;height:${H}px`, `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none">${inner}</svg>`)),
      text: (t, x, y, o = {}) => {
        const { f = 'm', s = 16, lh = 24, ls = -1.8, c = TEXT, a = 'l' } = o;
        return put(el('', `left:${x}px;top:${y}px;font:${f == 'm' ? 500 : 400} ${s}px/${lh}px ${f == 's' ? 'var(--serif)' : 'var(--sans)'};letter-spacing:${ls / 100}em;color:${c};text-align:${{ l: 'left', r: 'right', c: 'center' }[a]};translate:${{ l: '0', r: '-100%', c: '-50%' }[a]}`, t));
      },
      sub: (t, x, y, o) => api.text(t, x, y, { f: 'r', s: 14, lh: 20, ls: -1.4, c: SUB, ...o }),
      big: (t, x, y, s, o) => api.text(t, x, y, { f: 's', s, lh: Math.round(s * 1.1), ls: -3, ...o }),
      axis: (t, x, y, a = 'l') => api.text(t, x, y, { f: 'r', s: 13, lh: 18, ls: -.5, c: AXIS, a }),
      pair: (t, b, x, y, a = 'l') => api.text(`${t}<br><span class="s2">${b}</span>`, x, y, { a }),
      tile: (logo, x, y) => put(el('tl', `left:${x}px;top:${y}px`, `<img src="assets/logos/${LOGO[logo]}.svg" alt="">`)),
      logo: (logo, x, y) => put(el('', `left:${x}px;top:${y}px`, `<img src="assets/logos/${LOGO[logo]}.svg" alt="" style="width:16px;height:16px;object-fit:contain">`)),
      dot: (x, y) => put(el('dot', `left:${x - 6}px;top:${y - 6}px`)),
      stem: (x, a, b) => put(el('stem', `left:${x - .5}px;top:${a}px;height:${b - a}px`)),
      columns: (tl, at, names = []) => { for (let i = 1; i < 7; i++) { const c = put(el('daycol', `left:${Math.round(i * W / 7)}px`)); tl.fade(c, at(i / 7), .5); } return names.map((n, i) => api.axis(n, r1(W / 7 * (i + .5)), low(H), 'c')); },
    };
    return api;
  };

  /* ---------- the orange line each picture hands over ----------
     at: the line at a time in the picture, as [height, strength] for 161 places from left to right. reach: when it has to be in place there.
     over: from here on the picture draws the line itself. els: the line inside the picture. */
  const N = 160, Q = Array.from({ length: N + 1 }, (_, i) => i / N);
  const along = (path, kx = 1, ky = 1) => { const L = path.getTotalLength(), raw = []; for (let i = 0; i <= 480; i++) { const p = path.getPointAtLength(L * i / 480), x = p.x * kx; if (!i || x > raw[raw.length - 1][0] + .01) raw.push([x, p.y * ky]); } return raw; };
  const spread = (raw, strong = () => 1) => { // no line left or right of its ends
    const W = week.clientWidth, s = W / N, [x0] = raw[0], [x1] = raw[raw.length - 1]; let i = 1;
    return Q.map(q => {
      const x = q * W; while (i < raw.length - 1 && raw[i][0] < x) i++; const [ax, ay] = raw[i - 1], [bx, by] = raw[i];
      return [mix(ay, by, bx > ax ? unit((x - ax) / (bx - ax)) : 0), strong(q) * (x0 < 1 ? 1 : unit((x - x0) / s + .5)) * (x1 > W - 2 ? 1 : unit((x1 - x) / s + .5))];
    });
  };
  const ink = (tl, at, reach, o) => { tl.ink = { at: Array.isArray(at) ? () => at : at, reach, width: 2.2, els: [], ...o }; };
  const pace = (sweep, x) => sweep * (.1 + .78 * x); // keeps just ahead of a sweep, without its steep ends

  /* ---------- 1 Signals: the week draws itself, each signal appears as the line reaches it ---------- */
  function signals(tl) {
    const sweep = 1.9, trend = week.querySelector('.trend'), path = trend.querySelector('[stroke]'), b = trend.getBoundingClientRect();
    ink(tl, spread(along(path, b.width / 1294, b.height / 440)), q => pace(sweep, q), { over: sweep + .2, els: [path] });
    tl.reveal(week.querySelector('.trend'), 0, sweep);
    week.querySelectorAll('.days li').forEach((d, i) => tl.fade(d, sweep * sweepTime((i + .2) / 7), .5));
    week.querySelectorAll('.sig').forEach(s => {
      const at = sweep * sweepTime(parseFloat(s.style.getPropertyValue('--x')) / 100) + .03;
      tl.pop(s.querySelector('i'), at, 0, .35);
      tl.add(at + .08, .28, p => s.style.setProperty('--stem', p));
      tl.pop(s.querySelector('.tl'), at + .2);
      tl.rise(s.querySelector('span:last-child'), at + .3, 0, s.classList.contains('l') ? 8 : -8);
    });
  }

  /* ---------- 2 Competitor ads: seven weeks pass, ads come and go, one keeps running ---------- */
  function rivals(tl, d, W, H, small) {
    const pad = small ? 20 : 47, day = W / 49, X = k => W - k * day, phone = H < 400, top = phone ? 12 : 44, tall = small && !phone ? 104 : 84, sweep = 2;
    const rows = [[[45, 12, 'Quality care'], [29, 9, 'Meet the team'], [15, 10, 'Whitening week']], [[40, 9, 'Winter check-up'], [26, 13, 'New patient price']], [[36, 13, 'Before and after'], [19, 11, 'Kids go free']]];
    const first = phone ? 112 : small ? 170 : 150, step = phone ? 48 : small ? 74 : 56, thick = phone ? 36 : small ? 54 : 46;
    d.columns(tl, x => sweep * sweepTime(x));
    const now = d.put(el('now', ''));
    rows.forEach((r, i) => r.forEach(([from, long, name]) => {
      const x = X(from), w = long * day, b = d.put(el('rival', `left:${x}px;top:${first + i * step}px;height:${thick}px;line-height:${thick - 2}px`, w > name.length * 7.2 + 30 ? name : ''));
      tl.add(0, sweep, p => { const n = Math.min(w, p * W - x); b.style.width = Math.max(0, n) + 'px'; b.style.visibility = n > 2 ? '' : 'hidden'; }, E.sweep);
      tl.add(sweep * sweepTime(Math.min(1, (x + w) / W)), .5, p => b.style.setProperty('--live', 1 - p));
    }));
    const winner = d.put(el('winner' + (small ? ' tight' : '') + (phone ? ' flat' : ''), `left:${pad}px;top:${top}px;height:${tall}px`, `<span class="tl"><img src="assets/logos/meta.svg" alt=""></span><b>Free first visit, ends Sunday</b><em></em>`)), days = winner.lastChild;
    ink(tl, spread([[pad + 10, top + 1], [W, top + 1]], q => mix(.45, 1, unit(q / .7))), q => sweep * (.06 + .82 * q), { over: sweep + .1, width: 2 });
    if (small) winner.style.fontSize = Math.min(26, (W - 116) / 12) + 'px';
    tl.add(0, sweep, p => {
      const n = Math.max(0, p * W - pad + 14 * unit((p - .96) / .04)); winner.style.width = n + 'px'; winner.style.visibility = n > 4 ? '' : 'hidden';
      days.style.opacity = small ? 1 : unit((n - 780) / 80);
    }, E.sweep);
    tl.count(days, 0, sweep, 0, 47, n => `${n} day${n == 1 ? '' : 's'} and running`, E.sweep);
    tl.add(0, sweep, p => { now.style.transform = `translateX(${p * W}px)`; now.style.opacity = Math.min(1, p * 12, (1 - p) * 12); }, E.sweep);
    const gap = first + step * 3, deep = phone ? 42 : small ? 54 : 58;
    const lane = d.svg(`<path d="M${W} ${gap}H${pad + 12}a12 12 0 0 0 -12 12v${deep - 24}a12 12 0 0 0 12 12H${W}" stroke="${ORANGE}" stroke-opacity=".8" stroke-width="1.4" stroke-dasharray="4 6" stroke-linecap="round"/>`);
    const none = d.text('Nobody nearby offers evenings', pad + 16, gap + deep / 2 - 12);
    tl.reveal(lane, sweep + .1, .75); tl.rise(none, sweep + .3, 0, -8);
    tl.fade(d.axis('7 weeks ago', pad, low(H)), .15); tl.fade(d.axis('Today', W - pad, low(H), 'r'), sweep - .35);
  }

  /* ---------- 3 New ads: your new ad against your competitor's over a week. Theirs starts ahead and wears out, yours passes it and ends with twice the bookings ---------- */
  // a smooth line through points given as [share of the width, height from the floor (0) to the top (1)]
  const smooth = (pts, X, Y) => {
    const p = pts.map(([a, b]) => [X(a), Y(b)]); let s = `M${r1(p[0][0])} ${r1(p[0][1])}`;
    for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; s += `C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${r1(c[0])} ${r1(c[1])}`; }
    return s;
  };
  // where a line is at x, read off the drawn path
  const yAt = (path, x) => { const pts = along(path); let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++; const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return mix(ay, by, unit((x - ax) / (bx - ax || 1))); };
  // a dot on the line, a stem to a logo tile, and two lines of words beside the tile (to the left when there is no room on the right)
  function callout(d, W, x, y, ty, logo, a, b) {
    const out = [d.dot(x, y), ty > y ? d.stem(x, y + 8, ty) : d.stem(x, ty + 46, y - 8), d.tile(logo, x - 23, ty)];
    let words = d.pair(a, b, x + 37, ty + 1);
    if (x + 37 + words.offsetWidth > W - 12 && x - 37 - words.offsetWidth > 12) { words.remove(); words = d.pair(a, b, x - 37, ty + 1, 'r'); }
    return [...out, words];
  }

  function ads(tl, d, W, H, small) {
    const phone = H < 400, pad = small ? 20 : 47, top = phone ? 112 : 170, floor = phone ? H - 58 : H - 82, X = a => a * W, Y = b => floor - b * (floor - top);
    // the race: one sweep draws the week and both lines, the crossing lights up as the sweep reaches it, the result comes last
    const sweep = 1.9, from = .35, when = x => from + sweep * sweepTime(unit(x / W));
    d.columns(tl, q => from + sweep * sweepTime(q), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).forEach((n, i) => tl.fade(n, from + sweep * sweepTime((i + .2) / 7), .5));
    const theirs = d.svg(`<path d="${smooth([[0, .5], [.2, .52], [.4, .5], [.6, .46], [.8, .42], [1, .4]], X, Y)}" stroke="#8d8d91" stroke-width="1.6"/>`), path = theirs.querySelector('path');
    const yours = d.svg(`<defs><linearGradient id="nb" x1="0" y1="${top}" x2="0" y2="${floor}" gradientUnits="userSpaceOnUse"><stop stop-color="${ORANGE}" stop-opacity=".2"/><stop offset="1" stop-color="${ORANGE}" stop-opacity="0"/></linearGradient></defs><path d="${smooth([[0, .04], [.15, .18], [.3, .4], [.45, .6], [.6, .72], [.8, .84], [1, .92]], X, Y)}V${floor}H0Z" fill="url(#nb)"/><path d="${smooth([[0, .04], [.15, .18], [.3, .4], [.45, .6], [.6, .72], [.8, .84], [1, .92]], X, Y)}" stroke="${ORANGE}" stroke-width="2.2"/>`), line = yours.querySelector('[stroke]');
    // a line's name near its right end: a dot on the line in the line's colour, the name just before it, above or below the line
    const end = W - pad, key = (name, on, up, c) => { const y = yAt(on, end), dot = d.dot(end, y); dot.style.background = c; return [dot, d.text(name, end - 16, up ? y - (phone ? 38 : 32) : y + (phone ? 12 : 6), { a: 'r' })]; };
    let x = X(.1); while (x < W && yAt(line, x) > yAt(path, x)) x += 2; const y = yAt(line, x);
    tl.reveal(theirs, from, sweep); tl.reveal(yours, from, sweep);
    const [dot, stem, tile, words] = callout(d, W, x, y, y - 120, 'instagram', phone ? 'You pass them' : 'You pass them on Wednesday', phone ? 'On Wednesday' : 'Same spend, more bookings'), hit = when(x);
    stem.style.transformOrigin = '0 100%'; // grows up from the dot
    tl.pop(dot, hit - .05, 0, .4); tl.grow(stem, hit + .1); tl.pop(tile, hit + .25); tl.rise(words, hit + .38, 0, -8);
    [key('Your ad', line, !phone, DOT), key('Your competitor', path, phone, '#8d8d91')].forEach(([k, name], i) => { const at = when(end) + i * .12; tl.pop(k, at - .05, 0, .4); tl.rise(name, at + .1, 0, 8); });
    const big = d.big('2×', pad, phone ? 6 : 36, phone ? 44 : 64), say = d.sub(phone ? 'their bookings by Sunday' : 'your competitor’s bookings by Sunday', pad, phone ? 56 : 110);
    tl.rise(big, from + sweep + .15, 10); tl.rise(say, from + sweep + .27, 10);
    ink(tl, spread(along(line)), q => from + pace(sweep, q), { over: from + sweep + .2, els: [line] });
  }

  /* ---------- 4 Budget moves: $45 leaves Instagram and flows up to Google Search ---------- */
  function budget(tl, d, W, H, small) {
    const phone = H < 400, k = phone ? 1.5 : small ? 2.05 : 1.7, g = phone ? 18 : small ? 28 : 24, pad = small ? 20 : 47, R = W - pad, x1 = W * (small ? .42 : .286), x2 = W * (small ? .73 : .714), m = (x1 + x2) / 2;
    const G = phone ? 12 : 46, T = G + 60 * k + g, I = T + 40 * k + g, up = I - (G + 60 * k), num = small ? 22 : 30, main = phone ? 42 : small ? 46 : 64;
    const g0 = small ? .4 : .2, g1 = small ? .56 : .42; // where the orange starts to show
    const curve = (a, b) => `${r1(a)}H${r1(x1)}C${r1(m)} ${r1(a)} ${r1(m)} ${r1(b)} ${r1(x2)} ${r1(b)}H${W}`;
    const band = (a, b, t) => `M0 ${curve(a, b)}V${r1(b + t)}H${r1(x2)}C${r1(m)} ${r1(b + t)} ${r1(m)} ${r1(a + t)} ${r1(x1)} ${r1(a + t)}H0Z`;
    const grad = (id, stops) => `<linearGradient id="${id}" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
    const grey = d.svg(`<defs>${grad('bg', [[0, '#2c2c2f'], [1, '#252528']])}</defs><path d="${band(G, G, 60 * k)}" fill="url(#bg)"/><path d="M0 ${G + .5}H${W}" stroke="#fff" stroke-opacity=".09"/><path class="t" fill="url(#bg)"/><path class="te" stroke="#fff" stroke-opacity=".09"/><path class="m" fill="url(#bg)"/><path d="${band(I + 45 * k - .5, I + 45 * k - .5, 25 * k + .5)}" fill="url(#bg)"/>`);
    const tik = d.big('$40', R, 0, num, { a: 'r' });
    const move = d.svg(`<defs>${grad('mf', [[g0, '#2b2b2e'], [g1, '#171718']])}${grad('mv', [[g0, ORANGE, 0], [g1 + .08, ORANGE, .14], [1, ORANGE, .24]])}${grad('me', [[g0, ORANGE, 0], [g1, ORANGE]])}</defs><path fill="url(#mf)"/><path fill="url(#mv)"/><path stroke="url(#me)" stroke-width="2"/><path stroke="url(#me)" stroke-width="2"/>`);
    const [base, tint, rimA, rimB] = move.querySelectorAll('svg>path'), q = s => grey.querySelector(s);
    const mid = num * .55, ins = d.big('$70', R, 0, num, { a: 'r' }), goo = d.big('$60', R, G + 30 * k - main * .55, main, { a: 'r' });
    const more = d.big('$45 more', R, G + 82.5 * k - mid, num, { a: 'r', c: '#fff' });
    const left = [['google', 'Google Search', '$60 a day', G + 30 * k], ['tiktok', 'TikTok', '$40 a day', T + 20 * k], ['instagram', 'Instagram', '$70 a day', I + 35 * k]].map(([l, a, b, y]) => [d.tile(l, pad, y - 23), d.pair(a, b, pad + 60, y - 22)]);
    goo.style.transformOrigin = '100% 50%';
    const bow = Q.map(q => { const x = q * W; if (x <= x1) return 0; if (x >= x2) return 1; let a = 0, b = 1; for (let i = 0; i < 18; i++) { const s = (a + b) / 2, v = 1 - s; (v ** 3 * x1 + 3 * v * v * s * m + 3 * v * s * s * m + s ** 3 * x2 < x) ? a = s : b = s; } return a * a * (3 - 2 * a); });
    ink(tl, t => { const o = mix(I, I - up, E.inOut(unit((t - 1.35) / 1.2))) + 1; return Q.map((q, i) => [mix(I + 1, o, bow[i]), unit((q - g0) / (g1 - g0))]); }, q => .25 + .5 * q, { over: 1.3, width: 2, front: true, els: [rimA] });
    tl.reveal(grey, 0, .9, E.inOut);
    left.forEach(([t, p], i) => { tl.pop(t, .1 + i * .1); tl.rise(p, .2 + i * .1, 0, -8); });
    [goo, tik, ins].forEach((n, i) => tl.fade(n, .65 + i * .08, .35));
    tl.fade(move, .85, .4);
    tl.add(1.35, 1.2, p => {
      const t = mix(T, T + 45 * k, p), o = mix(I, I - up, p);
      q('.t').setAttribute('d', band(T, t, 40 * k)); q('.te').setAttribute('d', 'M0 ' + curve(T + .5, t + .5));
      [q('.m'), base, tint].forEach(e => e.setAttribute('d', band(I, o, 45 * k)));
      rimA.setAttribute('d', 'M0 ' + curve(I, o + 1)); rimB.setAttribute('d', 'M0 ' + curve(I + 45 * k, o + 45 * k - 1));
      tik.style.top = t + 20 * k - mid + 'px';
    }, E.inOut);
    tl.add(.95, .5, p => { ins.style.top = mix(I + 35 * k, I + 57.5 * k, p) - mid + 'px'; }, E.inOut);
    tl.count(ins, 1.35, 1.1, 70, 25, n => '$' + n); tl.count(goo, 1.6, 1.1, 60, 105, n => '$' + n);
    tl.add(1.6, 1.1, p => { goo.style.transform = `scale(${mix(num / main, 1, p)})`; }, E.inOut);
    tl.rise(more, 2.35, 10);
    const y = small ? low(H) : H - 48; tl.fade(d.axis('Today', pad, y), .2); tl.fade(d.axis('From tomorrow', R, y, 'r'), 1.4, .5);
  }

  /* ---------- 5 Learning: results stream in and become three lessons, then forty ---------- */
  function learning(tl, d, W, H, small) {
    let seed = 77; const rnd = () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 | 0) >>> 0) / 4294967296;
    const phone = H < 400, K = phone ? [46, 126, 206] : small ? [86, 206, 326] : [92, 206, 320], tiny = W < 345, kx = tiny ? 38 : small ? 64 : W * 520 / 1294, u = kx / 520, ex = small ? W - 36 : W - 214, ey = phone ? 270 : small ? 440 : 206, n = 45, deep = phone ? 280 : small ? 400 : 392;
    let threads = '', dots = ''; const wires = [], rides = [];
    for (let i = 0; i < n; i++) {
      const y = 8 + i * deep / (n - 1), b = Math.min(2, Math.floor(i / 15)), j = i % 7 == 3 ? (b + 1) % 3 : i % 11 == 5 ? (b + 2) % 3 : b, o = r1(.35 + rnd() * .5), c1 = (200 + rnd() * 80) * u, c2 = 340 * u;
      threads += '<path pathLength="1" stroke-dasharray="1 1.1"/>'; wires.push({ y, j, o, c1, c2, near: j == b });
      for (let q = 0; q < 2; q++) { const t = .05 + rnd() * .5; if (rnd() < .62) { dots += `<circle r="${r1((1.8 + rnd() * 1.2) * (small ? .7 : 1))}" fill="#8d8d91"/>`; rides.push([i, t]); } }
    }
    /* The web: two wires shoot to each point and light its dot, then small bundles follow in uneven waves and the wires that cross over come last.
       A wire flies in bright and slack, snaps tight when it lands, and cools down to grey. */
    const lit = [0, .17, .36], land = [];
    for (const j of [0, 1, 2]) {
      const go = (w, at, hot = 0) => Object.assign(w, { at, hot, len: (hot ? .4 : .44 + rnd() * .16) + Math.abs(w.y - K[j]) / deep * .4, slack: (12 + rnd() * 20) * (w.y < deep / 2 ? 1 : -1) * Math.max(u, .3) });
      const near = wires.filter(w => w.near && w.j == j), [a] = near.splice(9, 1), [b] = near.splice(3, 1), runs = [];
      go(a, lit[j], 1); go(b, lit[j] + .07, 1); land.push(lit[j] + a.len * .88);
      while (near.length) runs.push(near.splice(0, 2 + Math.floor(rnd() * 3)));
      for (let k = 0; runs.length; k++) { const at = lit[j] + .26 + k * .17 + rnd() * .06; runs.splice(Math.floor(rnd() * runs.length), 1)[0].forEach((w, q) => go(w, at + q * .04)); }
      wires.filter(w => !w.near && w.j == j).forEach((w, q) => go(w, lit[j] + .62 + q * .13));
    }
    const web = [...d.svg(threads).querySelectorAll('path')], specks = [...d.svg(dots).querySelectorAll('circle')], last = Math.max(...wires.map(w => w.at + w.len)) + .9;
    const HOT = [[214, 211, 204], [255, 99, 54]], COLD = [91, 91, 97];
    tl.add(0, last, p => {
      const t = p * last;
      wires.forEach((w, i) => {
        const go = unit((t - w.at) / w.len), since = unit((t - w.at - w.len) / .9), done = since === 1 ? 2 : go ? 1 : 0;
        if (done === w.done && done !== 1) return;
        w.done = done; w.head = go * go * (3 - 2 * go);
        const pull = w.slack * (1 - since) ** 3 * Math.cos(since * 13), heat = (1 - since) ** 2, hot = HOT[w.hot];
        w.y1 = w.y + pull; w.y2 = K[w.j] - pull * .7;
        web[i].style.visibility = go ? '' : 'hidden';
        web[i].setAttribute('d', `M0 ${r1(w.y)}C${r1(w.c1)} ${r1(w.y1)} ${r1(w.c2)} ${r1(w.y2)} ${r1(kx)} ${K[w.j]}`);
        web[i].setAttribute('stroke-dashoffset', 1 - w.head);
        web[i].setAttribute('stroke', `rgb(${COLD.map((c, k) => Math.round(mix(c, hot[k], heat)))})`);
        web[i].setAttribute('stroke-opacity', mix(w.o, .95, heat));
      });
      specks.forEach((s, i) => {
        const w = wires[rides[i][0]], x = Math.min(w.head * .62, rides[i][1] * E.out(unit((t - w.at) / 1.5))), v = 1 - x;
        s.setAttribute('cx', r1(3 * v * v * x * w.c1 + 3 * v * x * x * w.c2 + x ** 3 * kx)); s.setAttribute('cy', r1(v ** 3 * w.y + 3 * v * v * x * w.y1 + 3 * v * x * x * w.y2 + x ** 3 * K[w.j]));
        s.style.opacity = unit(w.head * 4);
      });
    }, E.line);
    const turn = Math.max(mix(kx, ex, .535), kx + 284), bend = k => `H${r1(turn)}C${r1(mix(turn, ex, .54))} ${k} ${r1(mix(turn, ex, .46))} ${ey} ${ex} ${ey}`;
    const end = small ? `H${ex - 16}a16 16 0 0 1 16 16V${ey}` : null;
    const lines = d.svg(K.map(k => `<path d="M${r1(kx)} ${k}${end || bend(k)}" stroke="${ORANGE}" stroke-width="2.2"/>`).join('')).querySelectorAll('path');
    ink(tl, spread(along(lines[1])), q => .3 + .5 * q, { over: land[1] + 1.2, els: [lines[1]] });
    const rings = d.svg(K.map(k => `<circle cx="${r1(kx)}" cy="${k}" stroke="${ORANGE}"/>`).join('')).querySelectorAll('circle'), sum = land[0] + 1; // the first line reaches the forty
    [['Studio shots get returned more', '250 orders matched to ads'], ['Evening offers fill quiet nights', '11 weeks of bookings'], ['People who search are ready to book', '37 booked visits']].forEach(([a, b], i) => {
      const at = land[i];
      tl.pop(d.dot(kx, K[i]), at, 0, .28); tl.draw(lines[i], at + .06, 1.1);
      tl.add(at + .07, .6, p => { const r = rings[i]; r.setAttribute('r', mix(6, small ? 15 : 24, p)); r.style.opacity = p ? .8 * (1 - p) : 0; });
      tl.rise(d.text(a, kx + 2, K[i] - 38, tiny ? { s: 14 } : W < 385 ? { s: 14.5 } : {}), at + .12, 0, -8); tl.rise(d.sub(b, kx + 2, K[i] + 11), at + .22, 0, -8);
    });
    tl.pop(d.dot(ex, ey), sum, 0, .28);
    const forty = small ? d.big('40', ex - 22, phone ? 234 : 388, phone ? 56 : 72, { ls: -4, a: 'r' }) : d.big('40', ex + 32, 154, 96, { ls: -4 });
    const label = small ? d.sub('lessons remembered', ex - 22, phone ? 294 : 466, { a: 'r' }) : d.sub('lessons remembered', ex + 36, 258);
    tl.fade(forty, sum, .3); tl.count(forty, sum, 1.1, 0, 40, v => v, E.out); tl.rise(label, sum + .25, 8);
    const y = small ? low(H) : H - 48, pad = small ? 20 : 47;
    if (W > 344) { tl.fade(d.axis('Your ads and results', pad, y), .2); if (!small) tl.fade(d.axis('What they mean', kx, y), land[0]); tl.fade(d.axis('What the next ad starts with', W - pad, y, 'r'), sum + .25); }
  }

  /* ---------- 6 Your limits: spend climbs, meets the cap, and asks ---------- */
  function limits(tl, d, W, H, small) {
    const phone = H < 400, cap = phone ? 104 : 150, pad = small ? 20 : 47, hx = r1(W * (small ? .36 : 712 / 1294)), base = small ? H - 150 : 352, floor = phone ? H - 36 : small ? H - 60 : 400, u = hx / 712, sweep = 1.9, from = .55;
    const X = v => r1(v * u), Y = v => r1(cap + (v - 150) * (base - cap) / 202);
    const when = x => from + sweep * sweepTime(x);
    d.columns(tl, when, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).forEach((n, i) => tl.fade(n, when((i + .2) / 7), .5));
    let h = ''; for (let x = -160; x < W; x += 12) h += `M${x} ${cap}L${x + 150} 0`;
    const past = d.svg(`<defs><linearGradient id="hf" x1="0" y1="0" x2="0" y2="${cap}" gradientUnits="userSpaceOnUse"><stop stop-color="#3a3a3e" stop-opacity="0"/><stop offset="1" stop-color="#3a3a3e"/></linearGradient></defs><path d="${h}" stroke="url(#hf)"/>`), line = d.svg(`<path d="M0 ${cap}H${W}" stroke="#8d8d91"/>`);
    const curve = `M0 ${base}C${X(150)} ${Y(330)} ${X(200)} ${Y(322)} ${X(300)} ${Y(296)}C${X(440)} ${Y(260)} ${X(520)} ${cap} ${hx} ${cap}H${W}`;
    const spend = d.svg(`<defs><linearGradient id="lf" x1="0" y1="${cap}" x2="0" y2="${floor}" gradientUnits="userSpaceOnUse"><stop stop-color="${ORANGE}" stop-opacity=".2"/><stop offset="1" stop-color="${ORANGE}" stop-opacity="0"/></linearGradient></defs><path d="${curve}V${floor}H0Z" fill="url(#lf)"/><path d="${curve}" stroke="${ORANGE}" stroke-width="2.2"/>`);
    const wide = small ? W - hx - 30 : 298 * W / 1294, top = phone ? 34 : small ? 52 : 40, tip = phone ? 130 : 206;
    const free = d.svg(`<path d="M${hx} ${cap}C${r1(hx + wide * .36)} ${cap} ${r1(hx + wide * .63)} ${phone ? 46 : 70} ${r1(hx + wide)} ${top}" stroke="${DOT}" stroke-width="1.6" stroke-dasharray="2 7" stroke-linecap="round"/>`);
    const without = small ? d.sub('$140 without a cap', W - 16, phone ? 8 : 24, { a: 'r' }) : d.sub('$140 without a cap', hx + wide + 12, 24);
    const amount = d.big('$120', pad, phone ? 42 : small ? 82 : 66, small ? 48 : 64), daily = small ? d.sub('your daily cap', pad, phone ? 22 : 60) : d.sub('your daily cap', pad + 135, 112);
    const stem = d.stem(hx, cap + 8, tip), dot = d.dot(hx, cap), tile = d.tile('google', hx - 23, tip), tx = small ? hx - 23 : hx + 37, ty = phone ? 182 : small ? 260 : 207;
    const ask = d.pair('Search could use $140 a day', 'It stops here and asks you first', tx, ty), bx = tx, by = phone ? 236 : small ? 316 : 266;
    const yes = document.createElement('button'); yes.type = 'button'; yes.tabIndex = -1; yes.className = 'mini orange'; yes.style.cssText = `left:${bx}px;top:${by}px`; d.put(yes);
    const [say, note] = [ask.firstChild, ask.querySelector('.s2')], dots = free.querySelector('path'), set = ok => {
      yes.textContent = ok ? 'Approved' : 'Approve'; yes.disabled = ok; note.textContent = ok ? 'Done. $140 a day from tomorrow' : 'It stops here and asks you first'; without.textContent = ok ? '$140 from tomorrow' : '$140 without a cap';
      dots.setAttribute('stroke', ok ? ORANGE : DOT); dots.setAttribute('stroke-width', ok ? 2.2 : 1.6); dots.setAttribute('stroke-dasharray', ok ? 'none' : '2 7');
    };
    set(false); tl.reset = () => set(false);
    yes.addEventListener('click', () => { set(true); hold = false; t = Math.min(t, TIME.tab - 2.7); }); // time to see what it did
    yes.addEventListener('pointerenter', e => { hold = e.pointerType === 'mouse'; }); yes.addEventListener('pointerleave', () => { hold = false; });
    ink(tl, spread(along(spend.querySelector('[stroke]'))), q => from + pace(sweep, q), { over: from + sweep + .2, els: [spend.querySelector('[stroke]')] });
    const begin = d.pair(W < 345 ? '$105' : '$105 a day', phone ? 'Google' : 'Google Search', pad, small ? base + 16 : 268);
    tl.reveal(line, .1, .9, E.inOut); tl.fade(past, .35, .6); tl.rise(amount, .3); tl.rise(daily, .42);
    tl.reveal(spend, from, sweep); tl.rise(begin, from + .15, 8);
    const hit = from + sweep * sweepTime(hx / W);
    tl.pop(dot, hit - .05, 0, .4);
    tl.add(hit + .05, .8, p => { free.style.clipPath = p === 1 ? 'none' : `inset(-30px ${W - hx - wide * p}px -30px 0)`; free.style.visibility = p ? '' : 'hidden'; });
    tl.rise(without, hit + .6, 0, -8);
    tl.grow(stem, hit + .1); tl.pop(tile, hit + .25); tl.rise(ask, hit + .38, small ? 8 : 0, small ? 0 : -8); tl.pop(yes, hit + .6, .8);
  }

  /* ---------- the message ---------- */
  let typing = { shift: 0, x: [] };
  const done = document.createElement('span'), caret = document.createElement('i'), rest = document.createElement('span');
  caret.className = 'caret'; rest.className = 'rest'; bubble.replaceChildren(done, caret, rest);
  const icons = [...deck.children];
  function measure(text) {
    bubble.style.width = ''; done.textContent = text; rest.textContent = '';
    const node = done.firstChild, range = document.createRange(), widths = [0], scale = bubble.getBoundingClientRect().width / bubble.offsetWidth || 1;
    range.setStart(node, 0);
    for (let i = 1; i <= text.length; i++) { range.setEnd(node, i); widths.push(range.getBoundingClientRect().width / scale); }
    const wraps = range.getBoundingClientRect().height > 30;
    // a little quicker inside words, a small breath between them
    const steps = [0]; let sum = 0; for (let i = 0; i < text.length; i++) { sum += text[i] == ' ' ? 1.7 : .8 + (i * 7 % 5) * .1; steps.push(sum); }
    typing = { text, widths, wraps, steps: steps.map(s => s / sum), pad: parseFloat(getComputedStyle(bubble).paddingLeft) * 2, shift: deck.offsetWidth + parseFloat(getComputedStyle(row).columnGap), x: icons.map(i => i.offsetLeft - deck.offsetLeft), n: -1 };
    msg.tracks.forEach(k => { k.last = -1; });
  }
  const msg = new Timeline();
  msg.add(TIME.type, TIME.typeFor, p => {
    const { text, steps, widths, pad, wraps } = typing;
    let n = 0; while (n < text.length && steps[n + 1] <= p) n++;
    const part = n < text.length ? (p - steps[n]) / (steps[n + 1] - steps[n]) : 0;
    if (n !== typing.n) { typing.n = n; done.textContent = text.slice(0, n); rest.textContent = text.slice(n); }
    caret.hidden = p === 1;
    bubble.style.width = p === 1 || wraps ? '' : pad + mix(widths[n], widths[n + 1] ?? widths[n], part) + 'px';
  }, E.line);
  /* The icons unfold like a hand of cards: Gemini slides out from behind the message, ChatGPT from behind Gemini,
     Claude from behind ChatGPT. The message glides aside at the same time, so the row stays centred.
     Each one is a soft spring that starts from rest, so nothing jumps. */
  const spring = (t, speed, soft) => { if (t <= 0) return 0; const w = speed * Math.sqrt(1 - soft * soft); return 1 - Math.exp(-soft * speed * t) * (Math.cos(w * t) + soft * speed / w * Math.sin(w * t)); };
  const LEAN = [-4, 0, 4], WAIT = .07, now = icons.map(() => ({ at: 0, turn: 0 }));
  const place = (icon, i, at, turn, edge) => { // grows and tilts only as it comes into view
    const seen = unit((edge - at) / 44), size = seen * seen * (3 - 2 * seen);
    icon.style.transform = `translateX(${at - typing.x[i]}px) rotate(${LEAN[i] * turn * size}deg) scale(${mix(.84, 1, size)})`;
  };
  msg.add(TIME.icons, TIME.iconsFor + .35, p => {
    const t = p * (TIME.iconsFor + .35), { shift, x } = typing, on = p > 0, end = p === 1;
    const aside = end ? 1 : spring(t, 9.5, .9), edge = shift - shift / 2 * (1 - aside);
    typing.slide = end ? 0 : edge - shift; bubble.style.transform = end ? '' : `translateX(${typing.slide}px)`;
    icons.forEach((icon, i) => {
      const own = t - (icons.length - 1 - i) * WAIT, out = end ? 1 : spring(own, 10.5, .8), turn = end ? 1 : spring(own - .05, 9, .7);
      icon.style.opacity = on ? 1 : 0; icon.style.rotate = end ? '' : 'none';
      const at = mix(edge + 8, x[i], out); now[i] = { at, turn };
      if (end) icon.style.transform = ''; else place(icon, i, at, turn, edge);
    });
  }, E.line);
  /* The next question is simply there: the old text goes, the message changes its width, the icons stay where they are. */
  let swap = null; const was = document.createElement('span'); was.setAttribute('aria-hidden', 'true'); was.style.position = 'absolute';
  function swapping(t) {
    if (!swap) return; const p = unit(t / TIME.swap), g = E.sweep(p), { wraps, widths, pad, slide } = typing;
    if (p === 1) { swap = null; was.remove(); bubble.style.width = bubble.style.overflow = done.style.opacity = ''; bubble.style.transform = slide ? `translateX(${slide}px)` : ''; return; }
    was.style.opacity = 1 - unit(p / .5); done.style.opacity = unit((p - .3) / .7); bubble.style.transform = `translateX(${mix(swap.x, slide, g)}px)`;
    bubble.style.overflow = 'clip'; if (!wraps) bubble.style.width = mix(swap.width, widths[widths.length - 1] + pad, g) + 'px';
  }

  /* ---------- tabs and clock ---------- */
  const SAY = ['What changed in my ads this week?', 'Why is my rival’s ad working?', 'Make me an ad that beats it.', 'Where should my budget go?', 'What have we learned so far?', 'Can you spend more on search?'];
  const ALT = ['A rival’s free first visit ad has run for 47 days while seven others stopped. Nobody nearby offers evenings.', 'Over a week your new Open till 8 ad passes your competitor’s Free first visit ad on Wednesday and ends with twice its bookings.', 'From tomorrow $45 a day moves from Instagram to Google Search, which goes from $60 to $105.', 'Results from your ads become three lessons, then 40 lessons remembered.', 'Google Search spend climbs from $105 to your $120 daily cap, then stops and asks you first.'];
  const pictures = [week, ...[rivals, ads, budget, learning, limits].map((make, i) => { const e = el('show', ''); e.setAttribute('role', 'img'); e.setAttribute('aria-label', ALT[i]); e.make = make; shows.append(e); return e; })];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let lines = [], cur = 0, t = 0, at = 0, said = null, playing = false, last = 0, raf = 0, size = '', hold = false;
  // the picture's own clock. `said` is empty while the first question is typed
  const ownTime = () => said == null ? t - TIME.picture : t;
  const length = () => said == null ? TIME.tab + TIME.picture : TIME.tab;

  function build() {
    const W = week.clientWidth, H = week.offsetHeight, small = W < 860;
    lines = pictures.map((p, i) => { const tl = new Timeline(); if (!i) signals(tl); else { p.replaceChildren(); p.make(tl, pen(p, W, H), W, H, small); } return tl; });
        size = W + 'x' + H; k = Math.min(2, devicePixelRatio); canvas.width = W * k; canvas.height = H * k; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    if (from) drop();
    measure(SAY[cur]); paint();
  }

  /* the line between two pictures. `from` is what it comes from: the pictures on their way out (`i`, and how much of each was left), and the line */
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.className = 'thread'; shows.append(canvas);
  let from = null, drawn = null, k = 1;
  const take = (i, t) => ({ line: lines[i].ink.at(t), width: lines[i].ink.width });
  const hide = i => { const p = pictures[i]; p.style.maskImage = p.style.zIndex = ''; p.style.visibility = 'hidden'; lines[i].ink.els.forEach(e => { e.style.opacity = ''; }); };
  function drop(keep = []) {
    from?.pics.forEach(({ i }) => { if (!keep.some(k => k.i === i)) hide(i); });
    lines[cur]?.ink.els.forEach(e => { e.style.opacity = ''; }); from = drawn = null; canvas.style.visibility = 'hidden';
  }
  function thread(now) {
    if (!from) return;
    const to = lines[cur].ink, leaves = q => Math.max(0, to.reach(q) - TIME.bend), start = leaves(0); // where and when the line starts to bend
    if (now >= to.over && t >= TIME.clear) return drop();
    if (t >= TIME.clear) { from.pics.forEach(pic => hide(pic.i)); from.pics = []; }
    from.pics.forEach(pic => {
      pic.now = pic.left.map((was, i) => was * (1 - E.sweep(unit((t / TIME.clear - .5 * i / 12) / .5))));
      pictures[pic.i].style.maskImage = `linear-gradient(90deg,${pic.now.map(s => `rgb(0 0 0/${r1(100 * s) / 100})`)})`;
      lines[pic.i].ink.els.forEach(e => { e.style.opacity = 0; });
    });
    to.els.forEach(e => { e.style.opacity = 0; });
    const goal = to.at(now), W = week.clientWidth;
    const line = Q.map((q, i) => { const g = E.sweep(unit((now - leaves(q)) / (to.reach(q) - leaves(q)))), [ay, a] = from.line[i], [by, b] = goal[i]; return [mix(ay, by, g), mix(a, b, a ? g : unit(g * 2.5))]; });
    const width = mix(from.width, to.width, unit((now - start) / (to.reach(1) - start))); drawn = { line, width };
    canvas.style.visibility = ''; canvas.style.zIndex = to.front ? 3 : 1;
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.strokeStyle = ORANGE; ctx.lineWidth = width; ctx.lineJoin = 'round';
    for (let i = 0; i < N;) { // one stroke for every stretch of the same strength
      const a = Math.round(line[i][1] * 50); let j = i; ctx.beginPath(); ctx.moveTo(Q[i] * W, line[i][0]); do { j++; ctx.lineTo(Q[j] * W, line[j][0]); } while (j < N && Math.round(line[j][1] * 50) === a); if (a) { ctx.globalAlpha = a / 50; ctx.stroke(); } i = j;
    }
  }
  function paint() {
    const own = ownTime(); at = still.matches ? TIME.tab : (said ?? 0) + t;
    msg.seek(at); swapping(t); lines[cur].seek(own); if (!still.matches) thread(own);
    tabs[cur].style.setProperty('--p', unit(t / length()));
  }
  function show(i, first = false) {
    const own = ownTime(), old = { width: bubble.offsetWidth, x: new DOMMatrix(getComputedStyle(bubble).transform).e, text: done.textContent }; let then = null;
    if (still.matches || first) said = null;
    else {
      const pics = [...(from?.pics.map(p => ({ i: p.i, left: p.now ?? p.left })) ?? []), { i: cur, left: Array(13).fill(1) }].filter(p => p.i !== i && p.left.some(s => s > .02));
      then = { ...(drawn ?? (from ? { line: from.line, width: from.width } : take(cur, own))), pics }; // a line that is on its way goes on from where it is
      said = Math.max(at, TIME.icons);
    }
    drop(then?.pics); from = then; hold = false; lines[i].reset?.(); was.remove(); swap = null;
    cur = i; t = still.matches ? TIME.tab : 0;
    pictures.forEach((p, k) => { const going = from?.pics.some(o => o.i === k); p.style.visibility = k === i || going ? '' : 'hidden'; p.style.zIndex = k === i ? 2 : ''; if (k === i) p.style.maskImage = ''; });
    tabs.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); b.style.setProperty('--p', 0); });
    measure(SAY[i]);
    if (said != null && !still.matches && old.text !== SAY[i]) { swap = old; was.textContent = old.text; was.style.left = typing.pad / 2 + 'px'; was.style.width = old.width - typing.pad + 'px'; bubble.append(was); }
    paint();
  }
  function tick(now) {
    raf = 0; if (!playing) return;
    const step = Math.min(.1, Math.max(0, now - last) / 1000); last = now;
    if (!hold) { t += step; if (t >= length()) show((cur + 1) % tabs.length); else paint(); }
    raf = requestAnimationFrame(tick);
  }
  function play() { if (playing || still.matches) return; playing = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(tick); }
  function pause() { playing = false; }
  tabs.forEach((b, i) => b.addEventListener('click', () => { show(i); play(); }));

  new IntersectionObserver(all => {
    const e = all[all.length - 1], seen = e.intersectionRect.height / Math.min(e.boundingClientRect.height, e.rootBounds.height);
    if (seen >= START_AT) play(); else if (seen < STOP_AT) pause();
  }, { threshold: Array.from({ length: 51 }, (_, i) => i / 50) }).observe(section);

  new ResizeObserver(() => { if (week.clientWidth + 'x' + week.offsetHeight !== size) build(); }).observe(week);
  still.addEventListener('change', () => { pause(); show(cur); });
  build(); show(0, true);
  document.fonts.ready.then(build);
  window.adneckAsk = { time: TIME, play, pause, seek: (i, at, old) => { pause(); if (old != null) { show(old); t = TIME.tab - .01; paint(); show(i); } else show(i, true); t = at; paint(); }, go: x => { t = x; paint(); }, get ends() { return lines.map(l => Math.max(...l.tracks.map(k => k.start + k.length))); }, get state() { return { tab: cur, t, playing }; } };
});
