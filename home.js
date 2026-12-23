// ホームの文字を粒で描く。
//   画面にあるのは「岐」「阜」とアルファベットの粒だけ。開いたときは、もう固まっている。
//   触ると、触れたところだけ熱くなって溶け、冷めるとまた固まる。押し続けると、熱が広がって全体が溶ける。
//   粒は、隣が固まっていると固まり、隣と向きをそろえようとする。決めているのは隣どうしの規則と温度だけ。
const MATTER = [...'岐阜ab岐阜cd岐阜ef岐阜gh岐阜ij岐阜kl岐阜mn岐阜op岐阜qr岐阜st岐阜uv岐阜wx岐阜yz'];
const USUAL = [...MATTER]; // ドパガキモード用

// 粒を描く前に、ふつうの文字が一瞬見えるのを防ぐ。書体の読み込みが遅いときは、文字のほうを見せて待つ。
const veil = on => document.documentElement.classList.toggle('condensing', on);
veil(true);
const slow = setTimeout(veil, 1500, false);

document.fonts.ready.then(() => {
  const box = document.querySelector('.home main'), cv = document.getElementById('field');
  const ctx = cv.getContext('2d');
  const parts = [...document.querySelectorAll('[data-grain]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const css = getComputedStyle(document.documentElement);
  const BLUE = css.getPropertyValue('--blue').trim();
  const Tc = .45, COLD = .06, rnd = Math.random;
  // 固まっている粒と、溶けて漂う粒の大きさ。溶けても少ししか大きくならない。
  const solid = p => p.a * 1.2, gas = p => Math.max(6.5, p.a * 1.45);
  const normal = () => rnd() + rnd() + rnd() - 1.5;
  let W, H, dpr, P, atlas, hot = null, press = null, last = 0, rest = 0, running = false;

  /* 要素の形を読み取って、粒子が収まる場所（細かい四角い格子）を決める */
  function shape(el) {
    const r = el.getBoundingClientRect(), base = cv.getBoundingClientRect(), style = getComputedStyle(el);
    const fs = parseFloat(style.fontSize), pad = Math.ceil(fs * .2), a = fs / Math.min(+el.dataset.grain, Math.max(24, fs / 5.2)), k = 4 / a;
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = Math.ceil((r.width + pad * 2) * k); c.height = Math.ceil((r.height + pad * 2) * k);
    g.scale(k, k); g.translate(pad - r.left, pad - r.top);
    g.font = `${style.fontWeight} ${fs}px ${style.fontFamily}`;
    const walk = n => {
      if (n.nodeType === 3 && n.data.trim()) {
        const range = document.createRange(); range.selectNodeContents(n);
        const b = range.getBoundingClientRect(), m = g.measureText(n.data);
        g.fillText(n.data, b.left, b.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
      } else if (n.nodeName === 'svg') {
        const b = n.getBoundingClientRect(), s = b.width / 208;
        g.save(); g.translate(b.left, b.top); g.scale(s, s); g.lineWidth = 17;
        g.beginPath(); g.arc(46, 46, 35, 0, 7); g.stroke(); g.strokeRect(127, 11, 70, 70);
        g.beginPath(); g.moveTo(80, 42); g.quadraticCurveTo(104, 26, 128, 42); g.stroke(); g.restore();
      } else n.childNodes.forEach(walk);
    };
    walk(el);
    const px = g.getImageData(0, 0, c.width, c.height).data, nx = c.width >> 2, ny = c.height >> 2, at = new Map(), sites = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      let s = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += px[((y * 4 + j) * c.width + x * 4 + i) * 4 + 3];
      if (s > 16 * 255 * .5) { at.set(y * nx + x, sites.length); sites.push({ gx: x, gy: y, x: r.left - base.left - pad + (x + .5) * a, y: r.top - base.top - pad + (y + .5) * a, a, el }); }
    }
    for (const s of sites) s.near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => (s.gx + i < 0 || s.gx + i >= nx ? undefined : at.get((s.gy + j) * nx + s.gx + i))).filter(n => n !== undefined);
    return sites;
  }

  function setup() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = box.clientWidth; H = box.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;

    P = [];
    MATTER.splice(0, MATTER.length, ...(document.documentElement.classList.contains('dopa') ? 'dopagaki' : USUAL)); // ドパガキモード用
    const chars = new Map();
    for (const el of parts) {
      const from = P.length, sites = shape(el);
      sites.forEach((s, i) => {
        const ch = MATTER[i % MATTER.length];
        if (!chars.has(ch)) chars.set(ch, chars.size);
        s.near = s.near.map(n => n + from); s.ch = chars.get(ch); s.th = rnd() * 6.283; s.on = true; s.b = 1; s.px = s.x; s.py = s.y; s.vx = s.vy = s.heat = 0;
        P.push(s);
      });
    }
    // つながった一画ごとに、固まり始める種をいくつか置く
    const seen = new Uint8Array(P.length);
    P.forEach((_, i) => {
      if (seen[i]) return;
      const group = [i]; seen[i] = 1;
      for (let k = 0; k < group.length; k++) for (const n of P[group[k]].near) if (!seen[n]) { seen[n] = 1; group.push(n); }
      for (let k = 0; k <= group.length / 90; k++) P[group[Math.floor(rnd() * group.length)]].seed = true;
    });
    // ばらばらの向きから、隣とそろえるのをくり返して、固まったあとの向きにしておく
    for (let k = 0; k < 80; k++) for (const p of P) p.th += .16 * twist(p);

    const S = 32, cols = 32;
    atlas = document.createElement('canvas'); atlas.width = S * cols; atlas.height = S * Math.ceil(chars.size / cols);
    const g = atlas.getContext('2d');
    g.fillStyle = BLUE; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [ch, i] of chars) {
      // 英字は小さく細いので、和文と同じ濃さに見えるように大きめに描く
      g.font = `700 ${/[a-z]/.test(ch) ? 41 : 30}px "Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", sans-serif`;
      g.fillText(ch, (i % cols + .5) * S, ((i / cols | 0) + (/[a-z]/.test(ch) ? .4 : .5)) * S, S);
    }
  }

  const twist = p => { let t = 0; for (const n of p.near) if (P[n].on) t += Math.sin(P[n].th - p.th); return t; };

  function matter() {
    let loose = 0;
    for (const p of P) {
      p.heat *= .965;
      const t = Math.max(COLD, p.heat);
      const grow = t < Tc ? (Tc - t) / Tc * .95 : 0, melt = t > Tc ? (t - Tc) / (1 - Tc) * .4 : 0;
      let near = 0;
      for (const n of p.near) if (P[n].on) near++;
      if (p.on) { if (melt && rnd() < melt * (near < 4 ? 1 : .06)) { p.on = false; p.vx += normal() * 7 * t; p.vy += normal() * 7 * t; } }
      else if (grow && rnd() < (near ? grow : p.seed ? grow * .2 : 0)) p.on = true;

      p.th += (p.on ? .16 * twist(p) : 0) + normal() * (p.on ? t * .5 : .12 + t * .25);
      if (p.on) {
        p.b += .12 * (1 - p.b);
        p.vx = (p.vx + (p.x - p.px) * .1 * p.b + normal() * t * .5) * .74; p.vy = (p.vy + (p.y - p.py) * .1 * p.b + normal() * t * .5) * .74;
        if (p.b < .985) loose++;
      } else {
        loose++; p.b *= .92;
        p.vx = (p.vx + normal() * (.15 + t * .7)) * .95; p.vy = (p.vy + normal() * (.15 + t * .7)) * .95;
        if (p.px < 0) p.vx += .5; if (p.px > W) p.vx -= .5; if (p.py < 0) p.vy += .5; if (p.py > H) p.vy -= .5;
      }
      p.px += p.vx; p.py += p.vy;
    }
    return loose;
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const jump = hot && window.dopaBeat?.(hot); // ドパガキモード用
    for (const p of P) {
      const s = (gas(p) + (solid(p) - gas(p)) * p.b) * (hot === p.el ? 1.22 : 1), cos = Math.cos(p.th) * s * dpr, sin = Math.sin(p.th) * s * dpr;
      ctx.globalAlpha = hot && hot !== p.el ? .28 : .55 + .45 * p.b;
      if (jump && hot === p.el) { ctx.setTransform(cos, sin, -sin, cos, p.px * dpr, (p.py + jump(p.gx * p.a)) * dpr); ctx.drawImage(atlas, p.ch % 32 * 32, (p.ch / 32 | 0) * 32, 32, 32, -.5, -.5, 1, 1); continue; } // ドパガキモード用
      ctx.setTransform(cos, sin, -sin, cos, p.px * dpr, p.py * dpr);
      ctx.drawImage(atlas, p.ch % 32 * 32, (p.ch / 32 | 0) * 32, 32, 32, -.5, -.5, 1, 1);
    }
  }

  function loop(now) {
    if (!running) return;
    // 120Hzの画面でも、60Hzと同じ速さで進める
    if (now - last < 12) return requestAnimationFrame(loop);
    last = now;
    if (press) { warm(); press.size += 5; }
    const loose = matter();
    draw();
    // 静まったら計算を止める。触れば、また動きだす。
    rest = !loose && !press ? rest + 1 : 0;
    if (hot && window.dopaBeat?.(hot)) rest = 0; // ドパガキモード用
    if (rest > 240) { running = false; return; }
    requestAnimationFrame(loop);
  }
  const wake = () => { rest = 0; if (!running && !calm) { running = true; requestAnimationFrame(loop); } else if (calm) draw(); };

  setup();
  draw();
  clearTimeout(slow); veil(true);

  /* 触る */
  function warm() {
    for (const p of P) p.heat = Math.max(p.heat, 1.5 * Math.exp(-((p.px - press.x) ** 2 + (p.py - press.y) ** 2) / press.size ** 2));
  }
  if (!calm) {
    const move = e => { const r = cv.getBoundingClientRect(); press.x = e.clientX - r.left; press.y = e.clientY - r.top; };
    box.addEventListener('pointerdown', e => { if (e.button) return; press = { size: Math.max(90, Math.min(W, H) * .2) }; move(e); warm(); wake(); });
    addEventListener('pointermove', e => { if (press) move(e); });
    for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => { press = null; });
  }
  for (const a of box.querySelectorAll('a[data-grain]')) {
    const on = () => { hot = a; wake(); }, off = () => { if (hot === a) hot = null; wake(); };
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on(); }); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) on(); }); a.addEventListener('blur', off);
  }

  let was = [innerWidth, innerHeight], timer;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // スマホのアドレスバーの出入りくらいでは作り直さない
      if (innerWidth === was[0] && Math.abs(innerHeight - was[1]) < 130) return;
      was = [innerWidth, innerHeight];
      setup(); draw();
    }, 150);
  });
  addEventListener('dopagaki', () => { setup(); draw(); wake(); }); // ドパガキモード用
  addEventListener('pageshow', e => { if (e.persisted) { hot = press = null; wake(); } });
});
