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
const STOP_AT = .25;   // pauses when less than this is left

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

  /* ---------- 3 New ads: the same ad lands in Instagram, YouTube and TikTok ---------- */
  const G1 = '#29292c', G2 = '#343438', G3 = '#85858b', IK = '#b9b9bd';
  const bar = (x, y, w, h = 5, c = G2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
  const cir = (x, y, r, c = G2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const ico = (d, x, y, k = 1, c = IK, f = 'none') => `<path transform="translate(${x} ${y}) scale(${k})" d="${d}" stroke="${c}" stroke-width="${r1(1.5 / k)}" stroke-linecap="round" stroke-linejoin="round" fill="${f}"/>`;
  const HEART = 'M0 6C-9 0 -7 -7 -3.5 -7C-1.5 -7 0 -5 0 -4C0 -5 1.5 -7 3.5 -7C7 -7 9 0 0 6Z', BUB = 'M-6.5 5.5L-5.3 2.2A6.5 6.5 0 1 1 -2.5 4.9Z', SEND = 'M-7 -5.5H7L0 6.5L-2 -0.5ZM-2 -0.5L7 -5.5', SAVE = 'M-5 -7H5V7L0 2.5L-5 7Z', SHARE = 'M1 -6L8 0L1 6V2.5C-4 2.5 -6 4 -8 6.5C-7.5 1 -4 -2.5 1 -2.5Z', HOME = 'M-6.5 -0.5L0 -6.5L6.5 -0.5V6.5H-6.5Z', FIND = 'M3.5 3.5L7 7M4.5 -0.5A5 5 0 1 1 -5.5 -0.5A5 5 0 1 1 4.5 -0.5';
  const frame = (w, h, r, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="${h}" gradientUnits="userSpaceOnUse"><stop stop-color="#202022"/><stop offset="1" stop-color="#19191b"/></linearGradient></defs><rect width="${w}" height="${h}" rx="${r}" fill="url(#${id})"/><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r - .5}" stroke="#3d3d41"/>`;
  const wash = (id, shape) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="368" gradientUnits="userSpaceOnUse"><stop stop-color="${ORANGE}" stop-opacity=".05"/><stop offset="1" stop-color="${ORANGE}" stop-opacity=".17"/></linearGradient></defs>${shape.replace('FILL', `url(#${id})`)}`;

  function clock(d, X, Y, r) {
    const at = (a, q) => { a *= Math.PI / 180; return r1(X + q * Math.sin(a)) + ' ' + r1(Y - q * Math.cos(a)); };
    const tick = (a, lit) => `<path d="M${at(a, r)}L${at(a, r * (a % 30 ? .92 : .86))}" stroke="${lit ? ORANGE : '#5b5b61'}" stroke-width="${lit ? 2.2 : 1.4}" stroke-linecap="round"${lit ? ` data-a="${a}"` : ''}/>`;
    let grey = '', lit = ''; for (let a = 0; a < 360; a += 6) { grey += tick(a); if (a >= 150 && a <= 240) lit += tick(a, 1); }
    const e = d.svg(`${grey}<path class="wedge" fill="${ORANGE}" fill-opacity=".16"/>${lit}<path d="M${X} ${Y}V${r1(Y - r * .62)}" stroke="#8d8d91" stroke-width="1.8" stroke-linecap="round"/><path class="hand" stroke="${ORANGE}" stroke-width="2.2" stroke-linecap="round"/>${cir(X, Y, 4.5, DOT)}`);
    const wedge = e.querySelector('.wedge'), hand = e.querySelector('.hand'), ticks = [...e.querySelectorAll('[data-a]')];
    e.turn = a => {
      hand.setAttribute('d', `M${X} ${Y}L${at(a, r * .5)}`);
      wedge.setAttribute('d', a > 150.5 ? `M${X} ${Y}L${at(150, r * .8)}A${r1(r * .8)} ${r1(r * .8)} 0 0 1 ${at(a, r * .8)}Z` : '');
      ticks.forEach(k => { k.style.opacity = unit((a - k.dataset.a + 3) / 3); });
    };
    return e;
  }

  function instagram(d, w, h) {
    let g = frame(w, h, 26, 'igf') + bar(w / 2 - 22, 9, 44, 5, G2) + ico(HEART, w - 44, 33, .85) + ico(SEND, w - 20, 33, .8);
    for (let i = 0; i < 5; i++) g += `<g clip-path="url(#igc)"><circle cx="${25 + i * 42}" cy="68" r="15.5" stroke="${i ? '#6a6a70' : G2}" stroke-width="1.6"/>${cir(25 + i * 42, 68, 12, G1)}</g>`;
    g += cir(21, 104, 8, G2) + bar(35, 97, 52, 5, G3) + [0, 1, 2].map(i => cir(w - 22 + i * 5, 104, 1.4, IK)).join('') + `<rect x="1" y="120" width="${w - 2}" height="188" fill="#191818"/>`;
    g += ico(HEART, 21, 325, .95) + ico(BUB, 45, 325, .95) + ico(SEND, 69, 325, .85) + ico(SAVE, w - 20, 325, .85) + bar(14, 341, 96) + bar(14, 351, 60, 5, G1);
    const y = h - 14, m = w / 2; g += `<path d="M1 ${h - 28}H${w - 1}" stroke="#2c2c2f"/>` + ico(HOME, 28, y, .72) + ico(FIND, 64, y, .72) + `<rect x="${m - 5.5}" y="${y - 5.5}" width="11" height="11" rx="3" stroke="${IK}" stroke-width="1.4"/>` + ico('M0 -2.5V2.5M-2.5 0H2.5', m, y) + `<rect x="${w - 69.5}" y="${y - 5.5}" width="11" height="11" rx="3" stroke="${IK}" stroke-width="1.4"/><path d="M${w - 65.5} ${y - 2.5}v5l4 -2.5z" fill="${IK}"/>` + cir(w - 28, y, 5.5, G3);
    d.svg(`<defs><clipPath id="igc"><rect x="1" width="${w - 2}" height="${h}"/></clipPath></defs>${g}`);
    d.logo('instagram', 14, 25); d.text('Sponsored', 35, 104, { s: 9, lh: 12, f: 'r', ls: -.5, c: SUB });
    const tint = d.svg(wash('igw', `<rect x="1" y="120" width="${w - 2}" height="188" fill="FILL"/>`));
    return { tint, clock: clock(d, w / 2, 238, 56), head: d.big('Open till 8', w / 2, 134, 28, { a: 'c', lh: 32 }) };
  }
  function youtube(d, w, h) {
    const px = 16, py = 56, pw = 428, ph = 241, b = py + ph;
    let g = frame(w, h, 18, 'ytf') + `<path d="M1 42H${w - 1}" stroke="#2a2a2d"/>` + [0, 1, 2].map(i => `<path d="M18 ${17 + i * 4.5}h13" stroke="${IK}" stroke-width="1.4" stroke-linecap="round"/>`).join('');
    g += `<rect x="202.5" y="10.5" width="240" height="21" rx="10.5" stroke="#38383c"/><path d="M410 11V31" stroke="#38383c"/>` + ico(FIND, 426, 21, .62) + cir(w - 26, 21, 9, G2) + `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="#191818"/>`;
    g += bar(px, b + 14, 236, 8, G3) + cir(px + 14, b + 50, 14, G2) + bar(px + 38, b + 42, 92, 6) + bar(px + 38, b + 54, 58, 5, G1) + `<rect x="${px + 150}" y="${b + 38}" width="74" height="24" rx="12" fill="#e9e7e1"/><rect x="${px + pw - 154}" y="${b + 38}" width="72" height="24" rx="12" fill="${G1}"/><rect x="${px + pw - 74}" y="${b + 38}" width="74" height="24" rx="12" fill="${G1}"/>` + ico('M-5 0V6H-2V0ZM-2 0L1 -6C3 -6 3 -4 2 -1H6L5 6H-2', px + pw - 134, b + 50, .8) + bar(px + pw - 116, b + 47.5, 22, 5, G3) + ico(SHARE, px + pw - 54, b + 50, .75) + bar(px + pw - 38, b + 47.5, 24, 5, G3);
    const sx = px + pw + 18, sw = w - 16 - pw - 34; for (let i = 0; i < 5; i++) { const q = py + i * 64; g += `<rect x="${sx}" y="${q}" width="84" height="50" rx="6" fill="${G1}"/><rect x="${sx + 62}" y="${q + 37}" width="17" height="8" rx="2" fill="#131314"/>` + bar(sx + 94, q + 6, sw - 94, 5) + bar(sx + 94, q + 17, sw - 114, 5) + bar(sx + 94, q + 31, 34, 4, G1); }
    d.svg(g);
    const tint = d.svg(wash('ytw', `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="FILL"/>`));
    const line = b - 10, over = d.svg(`<rect x="${px + pw - 72}" y="${b - 50}" width="72" height="28" fill="#0c0c0d" fill-opacity=".75"/>` + ico('M-4 -4.5L2 0L-4 4.5ZM4.5 -4.5V4.5', px + pw - 17, b - 36, .8, '#fff', '#fff') + `<path d="M${px + 12} ${line}H${px + pw - 12}" stroke="#fff" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/><path class="seen" stroke="${ORANGE}" stroke-width="3" stroke-linecap="round"/><circle class="knob" cy="${line}" r="5" fill="${DOT}"/>`);
    d.logo('youtube', 42, 13); d.text('YouTube', 63, 12, { s: 13, lh: 18, ls: -3 });
    d.text('Skip', px + pw - 59, b - 43, { s: 12, lh: 14, ls: -.5, c: '#fff' }); d.text('Sponsored', px + 14, py + 12, { s: 11, lh: 14, ls: -.5, c: '#d8d7d3' }); d.text('Subscribe', px + 187, b + 43, { s: 10.5, lh: 14, ls: -.5, c: '#1b1b19', a: 'c' });
    const seen = over.querySelector('.seen'), knob = over.querySelector('.knob');
    return { tint, clock: clock(d, px + pw - 120, py + 112, 80), head: d.big('Open<br>till 8', px + 34, py + 58, 46, { lh: 50 }), play: p => { seen.setAttribute('d', `M${px + 12} ${line}h${r1(p * 226) || .1}`); knob.setAttribute('cx', px + 12 + p * 226); } };
  }
  function tiktok(d, w, h) {
    const nb = h - 38, m = w / 2, shape = `<path d="M1 ${nb}V26A25 25 0 0 1 26 1H${w - 26}A25 25 0 0 1 ${w - 1} 26V${nb}Z" fill="FILL"/>`;
    d.svg(frame(w, h, 26, 'ttf') + shape.replace('FILL', '#191818'));
    const tint = d.svg(wash('ttw', shape)), rx = w - 21, ry = 186, ny = h - 20;
    let g = bar(m - 22, 9, 44, 5, G2) + `<path d="M${m + 17} 43h18" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` + ico(FIND, w - 18, 31, .72, '#fff');
    g += `<circle cx="${rx}" cy="${ry}" r="12" fill="${G3}" stroke="#fff" stroke-width="1.4"/>` + cir(rx, ry + 12, 5.5, '#fe2c55') + ico('M0 -2V2M-2 0H2', rx, ry + 12, 1, '#fff') + ico(HEART, rx, ry + 41, 1.1, '#fff', '#fff') + ico(BUB, rx, ry + 70, 1.05, '#fff', '#fff') + ico(SAVE, rx, ry + 98, .95, '#fff', '#fff') + ico(SHARE, rx, ry + 125, .95, '#fff', '#fff');
    g += bar(14, nb - 62, 64, 6, '#e3e2df') + bar(14, nb - 50, 104, 5, '#8d8d91') + `<rect x="14" y="${nb - 36}" width="132" height="24" rx="5" fill="#fff" fill-opacity=".16"/>`;
    g += ico(HOME, 25, ny, .78, '#fff', '#fff') + ico('M-3 -1.5A2.5 2.5 0 1 0 -3 -1.6M-7 6C-7 1 1 1 1 6M4 -1A2 2 0 1 0 4 -1.1M3 2C6 1 8 3 8 6', 60, ny, .8) + `<rect x="${m - 17}" y="${ny - 9}" width="28" height="18" rx="5" fill="#25f4ee"/><rect x="${m - 11}" y="${ny - 9}" width="28" height="18" rx="5" fill="#fe2c55"/><rect x="${m - 14}" y="${ny - 9}" width="28" height="18" rx="5" fill="#fff"/>` + ico('M0 -4V4M-4 0H4', m, ny, 1, '#131314') + ico('M-7 -6H7V4H2L0 7L-2 4H-7Z', w - 60, ny, .8) + ico('M0 -1A3 3 0 1 0 0 -7A3 3 0 1 0 0 -1M-6 6.5C-6 1 6 1 6 6.5', w - 25, ny, .8);
    d.svg(g); d.logo('note', 12, 23);
    d.text('Following', m - 24, 24, { a: 'c', s: 11, lh: 14, ls: -.5, c: '#b7b7b9' }); d.text('For You', m + 26, 24, { a: 'c', s: 11, lh: 14, ls: -.5, c: '#fff' }); d.text('Book a visit', 80, nb - 31, { a: 'c', s: 10.5, lh: 14, ls: -.5, c: '#fff' });
    return { tint, clock: clock(d, 84, 184, 56), head: d.big('Open till 8', m, 62, 33, { a: 'c', lh: 38 }) };
  }
  function ads(tl, d, W, H) {
    const pw = 198, yw = 644, h = 396; let put;
    if (H < 400) { // phone: Instagram and TikTok side by side
      const k = Math.min((H - 20) / h, (W - 40 - 12) / 2 / pw), x = (W - 2 * pw * k - 12) / 2, y = (H - h * k) / 2 - 2;
      put = [[instagram, x, y, pw, k], [tiktok, x + pw * k + 12, y, pw, k]];
    } else if (W < 600) { // narrow: YouTube on top, the two phones under it
      const c = Math.min(W - 40, 318), x = (W - c) / 2, ky = c / yw, kp = (c - 14) / 2 / pw, y = Math.max(16, (H - h * ky - h * kp - 18) / 2 - 6), low = y + h * ky + 18;
      put = [[instagram, x, low, pw, kp], [youtube, x, y, yw, ky], [tiktok, x + c - pw * kp, low, pw, kp]];
    } else {
      const k = W < 860 ? (W - 40) / 1096 : Math.min(1, W / 1294), y = (H - h * k) / 2, edge = W < 860 ? 20 : 47 * k, right = W - edge - pw * k;
      put = [[instagram, edge, y, pw, k], [youtube, (edge + pw * k + right - yw * k) / 2, y, yw, k], [tiktok, right, y, pw, k]];
    }
    put.forEach(([make, x, y, w, k], i) => {
      const box = d.put(el('', `left:${x}px;top:${y}px;width:${w}px;height:${h}px;scale:${k};transform-origin:0 0`)), inner = el('', 'inset:0'); box.append(inner);
      const a = make(pen(inner, w, h), w, h), s = i * .12;
      tl.rise(inner, s, 26, 0, .7);
      tl.fade(a.clock, .55 + s, .4); tl.add(.65 + s, 1.25, p => a.clock.turn(p * 240), E.inOut);
      tl.fade(a.tint, 1 + s, .7); tl.rise(a.head, 1.55 + s, 12, 0, .6);
      if (a.play) tl.add(1.7, TIME.tab - 1.7, a.play, E.line);
      // the line comes in as the playing bar of the video, runs back to its start and then plays. Without a video it is the lower edge of the ad and fades.
      const bar = !!a.play; if (!bar && (i || put.length === 3)) return;
      const x0 = x + (bar ? 28 : 1) * k, y0 = y + (bar ? 287 : 308) * k, full = (bar ? 404 : w - 2) * k;
      const long = t => bar ? t < 1.7 ? full * (1 - E.inOut(unit((t - 1.1) / .6))) : 226 * k * unit((t - 1.7) / (TIME.tab - 1.7)) : full;
      ink(tl, t => spread([[x0, y0], [x0 + Math.max(.1, long(t)), y0]], () => bar ? 1 : 1 - unit((t - 1.1) / .5)), q => .4 + .5 * q, { over: 1.7, width: 3 * k, front: true, els: bar ? [box.querySelector('.seen')] : [] });
    });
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
  const ALT = ['A rival’s free first visit ad has run for 47 days while seven others stopped. Nobody nearby offers evenings.', 'The same “Open till 8” ad shown in Instagram, YouTube and TikTok.', 'From tomorrow $45 a day moves from Instagram to Google Search, which goes from $60 to $105.', 'Results from your ads become three lessons, then 40 lessons remembered.', 'Google Search spend climbs from $105 to your $120 daily cap, then stops and asks you first.'];
  const pictures = [week, ...[rivals, ads, budget, learning, limits].map((make, i) => { const e = el('show', ''); e.setAttribute('role', 'img'); e.setAttribute('aria-label', ALT[i]); e.make = make; shows.append(e); return e; })];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let lines = [], cur = 0, t = 0, at = 0, said = null, playing = false, away = true, last = 0, raf = 0, size = '', hold = false;
  // the picture's own clock. `said` is empty while the first question is typed
  const ownTime = () => said == null ? t - TIME.picture : t;
  const length = () => said == null ? TIME.tab + TIME.picture : TIME.tab;

  function build() {
    const W = week.clientWidth, H = week.offsetHeight, small = W < 860;
    lines = pictures.map((p, i) => { const tl = new Timeline(); if (!i) signals(tl); else { p.replaceChildren(); p.make(tl, pen(p, W, H), W, H, small); } return tl; });
    pictures[2].setAttribute('aria-label', H < 400 ? ALT[1].replace('Instagram, YouTube', 'Instagram') : ALT[1]);
    size = W + 'x' + H; k = Math.min(2, devicePixelRatio); canvas.width = W * k; canvas.height = H * k; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    if (from) { if (said == null) from = { pics: [], ...flat() }; else drop(); }
    measure(SAY[cur]); paint();
  }

  /* the line between two pictures. `from` is what it comes from: the pictures on their way out (`i`, and how much of each was left), and the line */
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.className = 'thread'; shows.append(canvas);
  let from = null, drawn = null, k = 1;
  const flat = () => ({ line: Q.map(() => [Math.round(week.offsetHeight * .46), .55]), width: 2.2 });
  const take = (i, t) => ({ line: lines[i].ink.at(t), width: lines[i].ink.width });
  const hide = i => { const p = pictures[i]; p.style.maskImage = p.style.zIndex = ''; p.style.visibility = 'hidden'; lines[i].ink.els.forEach(e => { e.style.opacity = ''; }); };
  function drop(keep = []) {
    from?.pics.forEach(({ i }) => { if (!keep.some(k => k.i === i)) hide(i); });
    lines[cur]?.ink.els.forEach(e => { e.style.opacity = ''; }); from = drawn = null; canvas.style.visibility = 'hidden';
  }
  function thread(now) {
    if (!from) return;
    const to = lines[cur].ink, leaves = q => Math.max(said == null ? -9 : 0, to.reach(q) - TIME.bend), start = leaves(0); // where and when the line starts to bend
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
    if (!still.matches) {
      const pics = first || away ? [] : [...(from?.pics.map(p => ({ i: p.i, left: p.now ?? p.left })) ?? []), { i: cur, left: Array(13).fill(1) }].filter(p => p.i !== i && p.left.some(s => s > .02));
      then = { ...(first || away ? flat() : drawn ?? (from ? { line: from.line, width: from.width } : take(cur, own))), pics }; // a line that is on its way goes on from where it is
      said = first ? null : Math.max(at, TIME.icons);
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
    if (!seen) { pause(); if (!away) { away = true; show(cur, said == null); } return; } // gone: this tab starts again next time, without the typing
    away = false;
    if (seen >= START_AT) play(); else if (seen < STOP_AT) pause();
  }, { threshold: Array.from({ length: 51 }, (_, i) => i / 50) }).observe(section);

  new ResizeObserver(() => { if (week.clientWidth + 'x' + week.offsetHeight !== size) build(); }).observe(week);
  still.addEventListener('change', () => { pause(); show(cur); });
  build(); show(0, true);
  document.fonts.ready.then(build);
  window.adneckAsk = { time: TIME, play, pause, seek: (i, at, old) => { pause(); if (old != null) { away = true; show(old); t = TIME.tab - .01; paint(); away = false; show(i); } else show(i, true); t = at; paint(); }, go: x => { t = x; paint(); }, get ends() { return lines.map(l => Math.max(...l.tracks.map(k => k.start + k.length))); }, get state() { return { tab: cur, t, playing }; } };
});
