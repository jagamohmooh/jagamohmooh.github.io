// ドパガキモード。右上のボタンで切り替える。入れているかどうかと点数は、この端末にだけ残る。
//   上：いつものページ。下：ナスが勝手に走るゲームと、見ているところの文字が流れる字幕。
//   触ったりスクロールしたりすると点が入り、レベルが上がる。Esc でやめる。
// 流れる曲。SoundCloudの公式の埋め込みプレーヤーで鳴らす。変えるときは、曲のページのURLを書き換える。
const DOPA_SONG = 'https://soundcloud.com/bellyjay-764894940/montagem-hikari';
{
  const root = document.documentElement, ja = root.lang === 'ja', button = document.getElementById('dopagaki');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const say = ja ? {
    point: 'ドパ', next: '次いく', sound: '音', quit: 'やめる', up: 'レベルアップ', pick: '次これ', close: '閉じる', wall: '長文', panel: 'ドパガキモード',
    ranks: ['見習いドパガキ', 'ドパガキ', '上級ドパガキ', 'ドパガキ番長', '歩くスワイプ', 'ドパ王'], coins: ['ド', 'パ'],
    idle: ['寝た？', '指止まってるよ', 'はやく', '次いこ', 'まだ読んでる？'], hit: ['長文にぶつかった', '読むの？'],
    home: ['どこいく？', '文章は長いよ', '動画いこ', '格言は短い', 'とりあえず押す', '全部見よ'],
  } : {
    point: 'dopa', next: 'Next', sound: 'Sound', quit: 'Quit', up: 'Level up', pick: 'Up next', close: 'Close', wall: 'LONG', panel: 'mode:dopagaki',
    ranks: ['Trainee', 'Dopagaki', 'Pro dopagaki', 'Dopagaki boss', 'Human swipe', 'Dopa king'], coins: ['D', 'P'],
    idle: ['asleep?', 'your thumb stopped', 'hurry up', 'next one', 'still reading?'], hit: ['hit a long read', 'reading? really?'],
    home: ['where to?', 'writing is long', 'go watch videos', 'sayings are short', 'just press one', 'see it all'],
  };
  const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 残せなくても動く */ } } };
  const any = list => list[Math.random() * list.length | 0];
  const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let stop = null;

  function start() {
    const off = new AbortController(), signal = off.signal, timers = new Set(), body = document.body;
    const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); };
    const listen = (t, k, f, o = {}) => t.addEventListener(k, f, { ...o, signal });
    root.classList.add('dopa');
    let loud = keep.get('dopagaki-sound') !== '0', song = null, playing = false, held = false;

    /* 下の画面 */
    const panel = el('aside', 'dopa-panel'), bar = el('div', 'dopa-bar'), gauge = el('i', 'dopa-gauge'), rank = el('b', 'dopa-rank'), score = el('span', 'dopa-score'), combo = el('span', 'dopa-combo');
    const push = (text, f) => { const b = el('button', '', text); b.type = 'button'; b.addEventListener('click', f); return b; };
    const next = push(say.next, () => go()), noise = push('', () => { if (loud && song && !playing) { held = false; return song.play(); } loud = !loud; keep.set('dopagaki-sound', loud ? null : '0'); label(); if (loud) { held = false; song?.play(); } else song?.pause(); }), quit = push(say.quit, () => toggle(false));
    const cv = document.createElement('canvas'), words = el('p', 'dopa-words');
    panel.setAttribute('aria-label', say.panel); cv.setAttribute('aria-hidden', 'true'); words.setAttribute('aria-hidden', 'true');
    bar.append(rank, score, combo, next, noise, quit); panel.append(gauge, bar, cv, words); body.append(panel);
    const listenTo = music();

    let audio;
    const label = () => { noise.textContent = `${say.sound} ${loud ? 'ON' : 'OFF'}`; };
    label();
    function beep(...notes) {
      if (!loud) return;
      try {
        audio ||= new AudioContext(); audio.resume();
        notes.forEach((hz, i) => {
          const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .07;
          o.type = 'square'; o.frequency.value = hz; g.gain.setValueAtTime(.035, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12);
          o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .13);
        });
      } catch { /* 音が出せない環境では黙っている */ }
    }

    /* 曲。ページを移ったら、前のページで止まったところから続ける */
    function music() {
      const frame = document.createElement('iframe'), spot = 'dopagaki-at';
      const past = () => { try { return +sessionStorage.getItem(spot) || 0; } catch { return 0; } };
      frame.className = 'dopa-song'; frame.title = 'SoundCloud'; frame.allow = 'autoplay; encrypted-media';
      frame.src = `https://w.soundcloud.com/player/?${new URLSearchParams({ url: DOPA_SONG, auto_play: loud, color: '#1420d8', show_comments: false, show_reposts: false, show_teaser: false, visual: false })}`;
      panel.append(frame);
      const ready = () => {
        if (signal.aborted || !window.SC) return;
        const w = SC.Widget(frame), E = SC.Widget.Events;
        let from = past(), saved = 0;
        w.bind(E.READY, () => { song = w; w.setVolume(55); if (loud) w.play(); });
        w.bind(E.PLAY, () => { playing = true; if (from) { w.seekTo(from); from = 0; } if (!loud) { loud = true; keep.set('dopagaki-sound', null); label(); } });
        w.bind(E.PAUSE, () => { if (playing) held = true; playing = false; });
        w.bind(E.PLAY_PROGRESS, e => { if (Math.abs(e.currentPosition - saved) > 400) { saved = e.currentPosition; try { sessionStorage.setItem(spot, Math.round(saved)); } catch { /* 残せなければ、はじめから */ } } });
        w.bind(E.FINISH, () => { held = false; w.seekTo(0); if (loud) w.play(); });
      };
      if (window.SC?.Widget) ready();
      else { const s = document.createElement('script'); s.src = 'https://w.soundcloud.com/player/api.js'; s.onload = ready; document.head.append(s); }
      // ブラウザに自動再生を止められたときは、最初に触ったときに鳴らす。自分で止めた人には、鳴らし直さない
      return () => { if (loud && song && !playing && !held) song.play(); };
    }
    // 動画を見ている間は、曲を小さくする
    listen(document, 'click', e => { if (e.target.closest?.('a.play')) song?.setVolume(8); });

    /* 点数 */
    let points = Math.max(0, parseInt(keep.get('dopagaki-points'), 10) || 0), chain = 0, touched = performance.now();
    const floor = n => 60 * n * n, levelOf = p => Math.floor(Math.sqrt(p / 60)); // レベルの境目は 60, 240, 540…
    let level = levelOf(points);
    function show() {
      rank.textContent = `Lv.${level + 1} ${say.ranks[Math.min(level, say.ranks.length - 1)]}`;
      score.textContent = `${points.toLocaleString()} ${say.point}`;
      combo.textContent = chain > 1 ? `×${chain}` : '';
      gauge.style.scale = `${(points - floor(level)) / (floor(level + 1) - floor(level))} 1`;
    }
    function gain(n) {
      points += n; keep.set('dopagaki-points', points);
      if (levelOf(points) > level) { level = levelOf(points); party(); }
      show();
    }
    // 自分の指で動いたとき。続けるほど1回の点が大きくなる
    function act(x, y, base) {
      const now = performance.now();
      chain = now - touched < 2500 ? Math.min(chain + 1, 99) : 1; touched = now;
      const n = base * Math.min(10, 1 + (chain / 5 | 0));
      gain(n); pop(x, y, `+${n}`); beep(440 + Math.min(chain, 24) * 30);
    }
    function pop(x, y, text) {
      const p = el('span', 'dopa-pop', text);
      p.style.left = `${Math.min(innerWidth - 50, Math.max(30, x))}px`; p.style.top = `${Math.max(40, y)}px`;
      body.append(p);
      p.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-110%) scale(1.25)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 }], { duration: calm ? 1 : 800, easing: 'ease-out' }).onfinish = () => p.remove();
    }
    function party() {
      beep(523, 659, 784, 1047);
      const b = el('p', 'dopa-up', `${say.up} Lv.${level + 1}`); b.setAttribute('role', 'status'); body.append(b); later(() => b.remove(), 1700);
      if (calm) return;
      for (let i = 0; i < 44; i++) {
        const s = el('span', 'dopa-bit', any([...'ドパガキドパガキdopagaki'])), x = Math.random() * innerWidth, turn = Math.random() * 900 - 450;
        s.style.cssText = `left:${x}px;color:${any(['#1420d8', '#d92a18', '#7a2fd0', '#0b8a5a'])};font-size:${16 + Math.random() * 26}px`; body.append(s);
        s.animate([{ transform: 'translateY(-60px)' }, { transform: `translate(${Math.random() * 160 - 80}px, ${innerHeight + 60}px) rotate(${turn}deg)` }], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 350, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'backwards' }).onfinish = () => s.remove();
      }
    }
    listen(window, 'pointerdown', e => { if (!e.isTrusted || e.target.closest?.('.dopa-bar')) return; listenTo(); act(e.clientX, e.clientY - 20, 5); });
    let seen = scrollY, run = 0;
    listen(window, 'scroll', () => { run += Math.abs(scrollY - seen); seen = scrollY; if (run > 340) { run = 0; act(innerWidth * (.2 + Math.random() * .6), innerHeight * (.15 + Math.random() * .3), 5); } reading = null; }, { passive: true });

    /* 次の行き先。サイトの中のページからくじ引きで選ぶ */
    let picks = [], card;
    const base = new URL(button.dataset.top, location.href);
    fetch(new URL('picks.json', base), { signal }).then(r => r.json()).then(list => { picks = list.map(([name, href]) => [name, new URL(href, base)]).filter(([, u]) => u.pathname !== location.pathname); later(offer, 6000); }).catch(() => {});
    const go = () => { gain(20); location.href = picks.length ? any(picks)[1] : base; };
    function offer() {
      card?.remove(); card = null;
      if (!picks.length) return;
      const [name, url] = any(picks), a = el('a', ''), x = push('×', () => { card?.remove(); card = null; });
      a.href = url; a.append(el('b', '', say.pick), el('span', '', name)); x.setAttribute('aria-label', say.close);
      card = el('div', 'dopa-card'); card.append(a, x); body.append(card); beep(880, 1175);
      later(offer, 13000);
    }

    /* 字幕。画面に見えているところの文章を、短く切って流す */
    const cut = text => {
      const list = [], jp = /[ぁ-んァ-ヶ一-龠]/.test(text); let now = '';
      const units = jp && Intl.Segmenter ? [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)].map(s => s.segment) : text.split(/(?<=\s)/);
      for (const u of units) {
        const small = /^[ぁ-ん、。！？!?」』）)ー…・]+$/.test(u) || (/[ァ-ヶー]$/.test(now) && /^[ァ-ヶー]/.test(u)); // 助詞や句読点は前の言葉につけ、カタカナ語は途中で切らない
        if (now && !small && [...now + u].length > (jp ? 9 : 18)) { list.push(now); now = ''; }
        now += u;
        if (/[。、！？!?]\s*$/.test(now)) { list.push(now); now = ''; }
      }
      if (now.trim()) list.push(now);
      return list.map(s => s.trim().replace(/[、。]$/, '')).filter(s => s && !/[岐阜]|gifu/i.test(s)); // このモードでは岐阜を出さない
    };
    const home = body.classList.contains('home');
    const blocks = home ? [] : [...document.querySelectorAll('main h1, main h2, main p:not(.date, .sub), main li, main summary, main a.t')].filter(b => !b.querySelector('p, li, h2') && b.textContent.trim());
    let reading = null, queue = [], turn = 0;
    function speak() {
      let line;
      if (performance.now() - touched > 9000 && turn % 6 === 5) { line = any(say.idle); if (chain) { chain = 0; show(); } }
      else if (home || !blocks.length) line = say.home[turn % say.home.length];
      else {
        if (!queue.length || reading === null) {
          const top = blocks.findIndex(b => b.getBoundingClientRect().bottom > 60);
          reading = reading === null || reading + 1 >= blocks.length ? Math.max(0, top) : reading + 1;
          queue = cut(blocks[reading].textContent.replace(/[↗→]|\d{4}\.\d\d\.\d\d/g, ' ').replace(/\s+/g, ' '));
        }
        line = queue.shift() || '';
      }
      turn++; words.textContent = line;
      if (!calm) words.animate([{ transform: 'scale(.72) rotate(-2deg)' }, { transform: 'scale(1.08) rotate(1deg)', offset: .6 }, { transform: 'none' }], { duration: 190, easing: 'ease-out' });
      later(speak, calm ? 2200 : home ? 1100 : 360 + [...line].length * (/[ぁ-んァ-ヶ一-龠]/.test(line) ? 58 : 34));
    }

    /* 走るナス。3本の道を、長文をよけながら「ド」「パ」を拾って走る */
    const g = cv.getContext('2d'), INK = '#1420d8', HERE = .035;
    let W = 0, H = 0, rows = [], lane = 0, x = 0, path = 0, dist = 0, dizzy = 0, mine = 0, last = 0, raf = 0, clock = 0;
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); if (calm) draw(); };
    const far = z => (1 / (1 + 7 * z) - .125) / .875, big = z => .07 + .93 * far(z);
    const at = (l, z) => [W / 2 + l * Math.min(W * .3, H * .62) * big(z), H * .4 + H * .6 * far(z)];
    function grow(z) {
      const old = path; path = Math.max(-1, Math.min(1, path + any([-1, 0, 0, 1])));
      const wall = [-1, 0, 1].filter(l => l !== path && l !== old && Math.random() < .5);
      rows.push({ z, path, wall, coin: Math.random() < .8 ? any(say.coins) : '' });
    }
    function step(dt) {
      const v = .3 + Math.min(level, 8) * .02;
      clock += dt; dist += v * dt; mine -= dt; dizzy -= dt;
      for (const r of rows) r.z -= v * dt;
      while (!rows.length || rows.at(-1).z < .86) grow((rows.at(-1)?.z ?? .5) + .15);
      const ahead = rows.find(r => r.z > HERE - .01);
      if (mine <= 0 && ahead) lane = ahead.path; // 指で動かしていない間は、勝手によける
      x += (lane - x) * Math.min(1, dt * 13);
      for (const r of rows) if (!r.done && r.z < HERE) {
        r.done = true;
        const l = Math.round(x);
        if (r.coin && l === r.path) { r.coin = ''; gain(mine > 0 ? 10 : 1); if (mine > 0) beep(988, 1319); }
        else if (r.wall.includes(l)) { dizzy = 1; chain = 0; queue = [any(say.hit)]; reading ??= 0; beep(160, 110); show(); }
      }
      rows = rows.filter(r => r.z > -.07);
    }
    function nasu(px, py, s) {
      const leg = Math.sin(clock * 17), hop = calm ? 0 : Math.abs(leg) * s * .07;
      g.save(); g.translate(px, py - hop); g.rotate((lane - x) * .28 + (dizzy > 0 ? Math.sin(clock * 14) * .3 * dizzy : 0));
      g.lineCap = 'round'; g.strokeStyle = '#3b1772'; g.lineWidth = s * .09;
      for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * s * .14, -s * .22); g.lineTo(k * s * (.16 + .05 * leg * k), -Math.max(0, leg * k) * s * .14 + hop); g.stroke(); }
      for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * s * .3, -s * .55); g.lineTo(k * s * .5, -s * (.5 + .2 * leg * k)); g.stroke(); }
      g.fillStyle = '#5a25a8'; g.beginPath(); g.moveTo(0, -s * 1.12); g.bezierCurveTo(s * .34, -s * 1.1, s * .5, -s * .16, 0, -s * .14); g.bezierCurveTo(-s * .5, -s * .16, -s * .34, -s * 1.1, 0, -s * 1.12); g.fill();
      g.fillStyle = '#17905c'; g.beginPath(); g.moveTo(-s * .27, -s * .92); g.lineTo(-s * .12, -s * .98); g.lineTo(-s * .02, -s * .84); g.lineTo(s * .1, -s * .98); g.lineTo(s * .27, -s * .92); g.quadraticCurveTo(s * .12, -s * 1.2, s * .05, -s * 1.18); g.lineTo(s * .08, -s * 1.34); g.lineTo(-s * .05, -s * 1.32); g.lineTo(-s * .05, -s * 1.18); g.quadraticCurveTo(-s * .2, -s * 1.16, -s * .27, -s * .92); g.fill();
      // 片方が丸、片方が四角のメガネ
      g.strokeStyle = '#fff'; g.lineWidth = s * .05; g.beginPath(); g.arc(-s * .15, -s * .62, s * .1, 0, 7); g.stroke(); g.strokeRect(s * .05, -s * .72, s * .2, s * .2); g.beginPath(); g.moveTo(-s * .05, -s * .63); g.lineTo(s * .05, -s * .63); g.stroke();
      g.restore();
    }
    function draw() {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      // 遠くに並ぶスマホの街
      const hy = H * .4, m = H * .1;
      for (let i = 0, left = W / 2 - Math.ceil(W / 2 / m) * m; left < W; i++, left += m) {
        const tall = m * (1.25 + 1.5 * Math.abs(Math.sin(i * 2.4)));
        g.fillStyle = '#cdd3fb'; g.fillRect(left + m * .1, hy - tall, m * .8, tall); g.fillStyle = '#eef0ff'; g.fillRect(left + m * .19, hy - tall + m * .22, m * .62, tall);
      }
      g.fillStyle = '#ffe94a'; g.beginPath(); const [lx, ly] = at(-1.75, 1), [rx] = at(1.75, 1), [bx, by] = at(1.75, -.02), [ax] = at(-1.75, -.02); g.moveTo(lx, ly); g.lineTo(rx, ly); g.lineTo(bx, by); g.lineTo(ax, by); g.fill();
      g.strokeStyle = INK;
      for (let k = 0; k < 12; k++) { const z = k / 12 + (1 / 12 - dist % (1 / 12)) - .04, [a, y] = at(-1.75, z), [b] = at(1.75, z); g.globalAlpha = .3; g.lineWidth = Math.max(.5, 6 * far(z)); g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 2;
      for (const l of [-1.75, -.5, .5, 1.75]) { g.beginPath(); g.moveTo(...at(l, 1)); g.lineTo(...at(l, -.04)); g.stroke(); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const u = H * .42, [px] = at(x, HERE), py = at(0, HERE)[1], put = r => {
        const s = u * big(r.z);
        for (const l of r.wall) {
          const [ox, oy] = at(l, r.z), w = s * 1.02, h = s * .78;
          g.fillStyle = '#d92a18'; g.fillRect(ox - w / 2, oy - h, w, h); g.fillStyle = '#fff'; g.font = `700 ${s * (ja ? .4 : .28)}px "Zen Kaku Gothic New", sans-serif`; g.fillText(say.wall, ox, oy - h / 2);
        }
        if (r.coin) {
          const [ox, oy] = at(r.path, r.z), c = s * .27, flat = calm ? 1 : .35 + .65 * Math.abs(Math.cos(clock * 3 + r.z * 9));
          g.save(); g.translate(ox, oy - s * .42); g.scale(flat, 1); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill(); g.fillStyle = '#ffe94a'; g.font = `700 ${c * 1.25}px "Zen Kaku Gothic New", sans-serif`; g.fillText(r.coin, 0, c * .05); g.restore();
        }
      };
      const back = rows.filter(r => r.z >= HERE).reverse(), front = rows.filter(r => r.z < HERE).reverse();
      back.forEach(put); nasu(px, py, u * .86); front.forEach(put);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (now - last < 12) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      step(dt); draw();
    }
    const steer = d => { mine = 3; lane = Math.max(-1, Math.min(1, Math.round(lane) + d)); };
    listen(cv, 'pointerdown', e => steer(e.offsetX < W / 2 ? -1 : 1));
    listen(window, 'keydown', e => {
      if (e.key === 'Escape') return toggle(false);
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { steer(e.key === 'ArrowLeft' ? -1 : 1); act(innerWidth / 2, innerHeight * .6, 5); }
    });
    listen(window, 'resize', size);

    /* ホームの文字は、ときどき勝手に溶ける */
    function melt() {
      const box = document.querySelector('.home main'), r = box.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width * (.1 + Math.random() * .8), clientY: r.top + r.height * (.15 + Math.random() * .75) };
      box.dispatchEvent(new PointerEvent('pointerdown', o)); later(() => box.dispatchEvent(new PointerEvent('pointerup', o)), 420); later(melt, 2600);
    }

    for (let z = .3; z < 1; z += .15) grow(z);
    show(); size(); speak();
    if (!calm) { raf = requestAnimationFrame(t => { last = t; loop(t + 13); }); if (home) later(melt, 1500); }
    return () => {
      off.abort(); timers.forEach(clearTimeout); cancelAnimationFrame(raf); audio?.close();
      document.querySelectorAll('.dopa-panel, .dopa-card, .dopa-pop, .dopa-up, .dopa-bit').forEach(e => e.remove());
      root.classList.remove('dopa');
      if (home) document.querySelector('.home main').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    };
  }

  function toggle(on) {
    if (on === !!stop) return;
    if (on) stop = start(); else { stop(); stop = null; button.focus({ preventScroll: true }); }
    button.setAttribute('aria-pressed', on); keep.set('dopagaki', on ? '1' : null);
    dispatchEvent(new Event('dopagaki')); // ホームの文字を、変わった広さに合わせて描き直す（theme/home.js）
  }
  button.addEventListener('click', () => toggle(!stop));
  button.hidden = false;
  if (keep.get('dopagaki')) toggle(true);
}
