// ドパガキモード。右上のボタンで切り替える。入れているかどうかと点数は、この端末にだけ残る。
//   上：いつものページ。下：選んでいるところ（カーソルを乗せた・触った・なぞった所）の文字と、ひとことが流れる字幕。
//   何も選んでいないときは、画面に見えているところを順に読む。背景の色は、ページごとに決めた色に変わる（theme/dopagaki.css）。
//   触ったりスクロールしたりすると点が入り、レベルが上がる。Esc でやめる。
// 流れる曲。SoundCloudの公式の埋め込みプレーヤーで鳴らす。変えるときは、曲のページのURLを書き換える。
const DOPA_SONG = 'https://soundcloud.com/bellyjay-764894940/montagem-hikari';
// 曲のテンポと、最初の拍の位置（ミリ秒）。カーソルの文字と背景の模様は、これに合わせて動く。曲を変えたら、ここも直す。
const DOPA_BEAT = { bpm: 130, from: 20 };
{
  const root = document.documentElement, ja = root.lang === 'ja', button = document.getElementById('dopagaki');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const say = ja ? {
    point: 'ドパ', next: '次いく', sound: '音', quit: 'やめる', up: 'レベルアップ', pick: '次これ', close: '閉じる', panel: 'ドパガキモード',
    ranks: ['見習いドパガキ', 'ドパガキ', '上級ドパガキ', 'ドパガキ番長', '歩くスワイプ', 'ドパ王'],
    idle: ['寝た？', '指止まってるよ', 'はやく', '次いこ', 'まだ読んでる？'],
    // 字幕につけるひとこと。ページごとに、上から順に出す。[] にすると、そのページでは出さない
    tails: {
      home: ['どこいくー？', '文字多いよー', '選べないよー', '全部見るよー'],
      bunsho: ['文章は長いよー', '3行でいいよー', '最後まで読めないよー', 'まだあるよー', 'もう飽きたよー'],
      tango: ['英単語は多いよー', 'もう忘れた', '日本語でok'],
      kakugen: ['格言は短い'],
      links: ['リンクは外に行くよー', '戻ってこないよー', '押しちゃうよー'],
      movie: ['2倍速で見る', 'サムネでわかった', '最後まで見ない', 'コメント欄見てた'],
      bookmeter: ['本読んだことない'],
      search: [],
      about: ['説明は飛ばす'],
    },
  } : {
    point: 'dopa', next: 'Next', sound: 'Sound', quit: 'Quit', up: 'Level up', pick: 'Up next', close: 'Close', panel: 'mode:dopagaki',
    ranks: ['Trainee', 'Dopagaki', 'Pro dopagaki', 'Dopagaki boss', 'Human swipe', 'Dopa king'],
    idle: ['asleep?', 'your thumb stopped', 'hurry up', 'next one', 'still reading?'],
    tails: {
      home: ['where toooo?', 'sooo many letters', 'can’t choose', 'see it all'],
      bunsho: ['writing is sooo long', 'three lines, please', 'won’t finish this', 'there’s more?', 'bored already'],
      tango: ['sooo many words', 'forgot it already', 'plain English, pls'],
      kakugen: ['aphorisms are short'],
      links: ['links go outside', 'not coming back', 'gonna press it'],
      movie: ['watch it at 2x', 'the thumbnail’s enough', 'won’t finish it', 'was reading the comments'],
      bookmeter: ['never read a book'],
      search: [],
      about: ['skip the manual'],
    },
  };
  const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 残せなくても動く */ } } };
  const any = list => list[Math.random() * list.length | 0];
  const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let stop = null;

  function start() {
    const off = new AbortController(), signal = off.signal, timers = new Set(), body = document.body;
    const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); return id; };
    const listen = (t, k, f, o = {}) => t.addEventListener(k, f, { ...o, signal });
    root.classList.add('dopa');
    let loud = keep.get('dopagaki-sound') !== '0', song = null, playing = false, held = false;

    /* 下の画面 */
    const panel = el('aside', 'dopa-panel'), bar = el('div', 'dopa-bar'), gauge = el('i', 'dopa-gauge'), grade = el('b', 'dopa-lv'), rank = el('span', 'dopa-rank'), score = el('span', 'dopa-score'), combo = el('span', 'dopa-combo');
    const push = (text, f) => { const b = el('button', '', text); b.type = 'button'; b.addEventListener('click', f); return b; };
    const next = push(say.next, () => go()), noise = push('', () => { if (loud && song && !playing) { held = false; return song.play(); } loud = !loud; keep.set('dopagaki-sound', loud ? null : '0'); label(); if (loud) { held = false; song?.play(); } else song?.pause(); }), quit = push(say.quit, () => toggle(false));
    const words = el('p', 'dopa-words'), line = el('span', ''); words.append(line);
    panel.setAttribute('aria-label', say.panel); words.setAttribute('aria-hidden', 'true');
    bar.append(grade, rank, score, combo, next, noise, quit); panel.append(gauge, bar, words); body.append(panel);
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
        w.bind(E.PLAY_PROGRESS, e => { hear(e.currentPosition); if (Math.abs(e.currentPosition - saved) > 400) { saved = e.currentPosition; try { sessionStorage.setItem(spot, Math.round(saved)); } catch { /* 残せなければ、はじめから */ } } });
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
    // 次のレベルまでに要る点は 60, 180, 300, 420 と増え、Lv.5 から先はずっと 540（level は 0 が Lv.1）
    const FLAT = 4, STEP = 540, BASE = 60 * FLAT * FLAT;
    const floor = n => n < FLAT ? 60 * n * n : BASE + STEP * (n - FLAT);
    const levelOf = p => p < BASE ? Math.floor(Math.sqrt(p / 60)) : FLAT + Math.floor((p - BASE) / STEP);
    let level = levelOf(points);
    function show() {
      grade.textContent = `Lv.${level + 1}`; rank.textContent = `${say.ranks[Math.min(level, say.ranks.length - 1)]}`;
      score.replaceChildren(points.toLocaleString(), el('small', '', ` ${say.point}`));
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
      const b = el('p', 'dopa-up', `${say.up} Lv.${level + 1}`); b.append(el('small', '', say.ranks[Math.min(level, say.ranks.length - 1)])); b.setAttribute('role', 'status'); body.append(b); later(() => b.remove(), 1700);
      if (calm) return;
      for (let i = 0; i < 44; i++) {
        const s = el('span', 'dopa-bit', any([...'ドパガキドパガキdopagaki'])), x = Math.random() * innerWidth, turn = Math.random() * 900 - 450;
        s.style.cssText = `left:${x}px;color:${any(['#1420d8', '#d92a18', '#7a2fd0', '#0b8a5a'])};font-size:${16 + Math.random() * 26}px`; body.append(s);
        s.animate([{ transform: 'translateY(-60px)' }, { transform: `translate(${Math.random() * 160 - 80}px, ${innerHeight + 60}px) rotate(${turn}deg)` }], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 350, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'backwards' }).onfinish = () => s.remove();
      }
    }
    listen(window, 'pointerdown', e => { if (!e.isTrusted || e.target.closest?.('.dopa-bar')) return; listenTo(); act(e.clientX, e.clientY - 20, 5); });
    let seen = scrollY, run = 0;
    listen(window, 'scroll', () => { run += Math.abs(scrollY - seen); seen = scrollY; if (run > 340) { run = 0; act(innerWidth * (.2 + Math.random() * .6), innerHeight * (.15 + Math.random() * .3), 5); } if (finger) choose(null, 0); }, { passive: true });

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

    /* 字幕。選んでいるところの文字を短く切って流し、最後にひとことつける */
    const cut = text => {
      const list = [], jp = /[ぁ-んァ-ヶ一-龠]/.test(text); let now = '';
      const units = jp && Intl.Segmenter ? [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)].map(s => s.segment) : text.split(/(?<=\s)/);
      for (const u of units) {
        if (!now && list.length && /^[。、！？!?」』）)…・ー\s]+$/.test(u)) { list[list.length - 1] += u; continue; } // 「????」のような続きは、前の字幕につける
        const small = /^[ぁ-ん、。！？!?」』）)ー…・]+$/.test(u) || (/[ァ-ヶー]$/.test(now) && /^[ァ-ヶー]/.test(u)); // 助詞や句読点は前の言葉につけ、カタカナ語は途中で切らない
        if (now && !small && [...now + u].length > (jp ? 9 : 18)) { list.push(now); now = ''; }
        now += u;
        if (/[。、！？!?]\s*$/.test(now)) { list.push(now); now = ''; }
      }
      if (now.trim()) list.push(now);
      const whole = (s, a, b) => (s.includes(a) === s.includes(b) ? s : s.replace(a, '').replace(b, '')); // 切ったせいで片方だけ残ったかっこは外す
      return list.map(s => ['「」', '『』', '（）', '()'].reduce((t, [a, b]) => whole(t, a, b), s.trim().replace(/[、。]+(?=[」』）)]?$)/, '')).trim()).filter(s => s && !/[岐阜]|gifu/i.test(s)); // このモードでは岐阜を出さない
    };
    const home = body.classList.contains('home'), here = button.dataset.room, ROOM = new RegExp(`/(${Object.keys(say.tails).join('|')})/`);
    // どのページの話か。ひとことと背景の色は、これで決まる
    const roomOf = e => {
      const a = e.closest('a') || e.querySelector('a.play');
      if (!a) return here;
      if (/youtu/.test(a.hostname)) return 'movie';
      if (/hatena/.test(a.hostname)) return 'bunsho';
      return a.host === location.host ? a.pathname.match(ROOM)?.[1] || 'home' : here;
    };
    const spotOf = t => { const e = t.closest?.('.films li') || t.closest?.('a, main summary, main h1, main h2, main p, main li'); if (!e || e.closest('.dopa-panel, .lang, .skip')) return null; return getComputedStyle(e).display === 'inline' ? e.closest('p, li, h1, h2') || e : e; }; // 文中のリンクは、その段落ごと選ぶ
    const readOut = e => (e.matches('.names a') ? e.textContent : e.getAttribute('aria-label') || e.querySelector('.logo')?.getAttribute('aria-label') || e.innerText)
      .replace(/[↗→]|\d{4}\.\d\d\.\d\d/g, ' ').split(/\n+/).flatMap(s => cut(s.replace(/\s+/g, ' ')));
    const blocks = [...document.querySelectorAll(home ? '.names a' : 'main h1, main h2, main p:not(.date, .sub), main li, main summary')].filter(b => b.matches('.films li') || !b.querySelector('p, li, h2, summary'));
    const inView = b => { const r = b.getBoundingClientRect(); return r.height > 0 && r.bottom > 50 && r.top < innerHeight - panel.offsetHeight - 24; };
    let picked = null, quote = '', spot = null, queue = [], rounds = 0, talk, wait, pen, finger = false;
    const told = {}, tail = room => { told[room] = ((told[room] ?? -1) + 1) % say.tails[room].length; return { text: say.tails[room][told[room]], tail: true }; };
    const remark = room => { if (say.tails[room].length) queue.push(tail(room)); };
    // 背景の色はパッと変える。激しく点滅しないように、間は 0.4 秒より詰めない
    let painted = 0, brush;
    function paint(room) {
      clearTimeout(brush);
      if (root.dataset.dopa === room) return;
      const rest = 400 - (performance.now() - painted);
      if (painted && rest > 0) { brush = later(() => paint(room), rest); return; }
      root.dataset.dopa = room; painted = performance.now();
    }
    const point = () => spot?.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    function plan() {
      if (picked && !picked.isConnected) picked = null;
      const was = spot; was?.classList.remove('dopa-on');
      if (quote) spot = null;
      else if (picked) spot = picked;
      else { const seen = blocks.filter(inView); spot = home ? any(seen.filter(b => b !== spot)) : seen[(seen.indexOf(spot) + 1) % seen.length]; spot ||= null; }
      const room = spot ? roomOf(spot) : here, parts = quote ? cut(quote.replace(/\s+/g, ' ')) : spot ? readOut(spot) : [];
      if (!home) spot?.classList.add('dopa-on'); else if (touchOnly) { was?.dispatchEvent(new PointerEvent('pointerleave')); point(); }
      paint(room); rounds++;
      queue = parts.map(text => ({ text, short: parts.length === 1 }));
      if (quote || picked || home || !parts.length || rounds % 2 === 0) remark(room);
      if (home && !picked && !quote) remark('home'); // ホームでは、読んだ名前のひとことのあとに、ホームのひとことも出す
      if (performance.now() - touched > 9000 && rounds % 4 === 0) { queue.push({ text: any(say.idle), tail: true }); if (chain) { chain = 0; show(); } }
      if (!queue.length) queue.push({ text: document.querySelector('h1')?.innerText || '' }); // 読むものもひとこともないとき
    }
    // 長い言葉も途中で折り返さず、1行に収まる大きさにする
    function fit() { line.style.fontSize = ''; const room = words.clientWidth - 24, wide = line.offsetWidth; if (wide > room) line.style.fontSize = `${Math.floor(room / wide * 100) / 100}em`; }
    listen(window, 'resize', fit);
    function speak() {
      if (!queue.length) plan();
      const now = queue.shift(), n = [...now.text].length, same = line.textContent === now.text;
      line.textContent = now.text; line.className = now.tail ? 'dopa-tail' : ''; fit();
      if (!calm && !same) line.animate([{ opacity: 0, transform: 'translateY(.18em)' }, { opacity: 1, transform: 'none' }], { duration: 110, easing: 'ease-out' });
      talk = later(speak, calm ? 2200 : now.tail ? 1000 + n * 30 : Math.max(now.short ? 850 : 0, 360 + n * (/[ぁ-んァ-ヶ一-龠]/.test(now.text) ? 58 : 34)));
    }
    const again = () => { clearTimeout(talk); queue = []; speak(); };
    function choose(e, ms) { clearTimeout(wait); if (e !== picked) wait = later(() => { picked = e; if (!quote) again(); }, ms); }
    listen(document, 'pointerover', e => { finger = e.pointerType === 'touch'; if (e.target.closest?.('.dopa-panel')) return; const s = spotOf(e.target); choose(s, s ? 130 : 600); });
    listen(document, 'focusin', e => { if (e.target.matches(':focus-visible')) { const s = spotOf(e.target); if (s) choose(s, 130); } });
    listen(document, 'selectionchange', () => { clearTimeout(pen); pen = later(() => { const s = String(getSelection()).trim(); if (s !== quote) { quote = s; if (s) again(); } }, 350); });

    /* 曲の拍。プレーヤーが知らせてくる再生位置から割り出す */
    let zero = 0, heard = -1e9, moved = null, raf = 0;
    const touchOnly = matchMedia('(hover: none)').matches; // カーソルのない端末では、字幕が読んでいるところを動かす
    function hear(at) { const t = performance.now(), z = t - at; zero = Math.abs(z - zero) > 120 ? z : zero + (z - zero) * .2; heard = t; }
    // いま拍のどこか。0 が拍の頭で、1 が次の拍。曲が止まっていれば null
    const beat = () => { const t = performance.now(); return !calm && playing && t - heard < 1500 ? (t - zero - DOPA_BEAT.from) / 60000 * DOPA_BEAT.bpm : null; };
    const hop = b => { const f = b - Math.floor(b); return 4 * f * (1 - f); }; // 拍の頭で着地する
    // ホームの文字は粒なので、1文字ずつ順に跳ねる高さを渡す（theme/home.js）
    window.dopaBeat = e => { const b = beat(); if (b === null) return null; const em = parseFloat(getComputedStyle(e).fontSize); return left => -em * .2 * hop(b - Math.floor(left / em) * .14); };
    const still = () => { if (moved) moved.style.translate = moved.style.scale = moved.style.rotate = ''; moved = null; };
    // 背景の模様。拍ごとに少しずつ動き、8拍ごとに次の模様に変わる。曲が止まっていても同じ速さで続ける。模様の形は theme/dopagaki.css
    // 動かすのは模様1つ分まで。そこで頭に戻しても、つながって見える
    const CLOTHS = { ray: s => `rotate(${s * 3.75 % 15}deg)`, stripe: s => `translateX(${s * 31.82 % 127.28}px)`, ring: (s, f) => `scale(${1 + .08 * (1 - f) ** 3})`, check: s => `translateX(${s * 40 % 160}px)`, dot: s => `translateY(${-s * 26 % 104}px)` };
    const back = el('div', 'dopa-back'), cloth = el('i', 'ray'); back.append(cloth); back.setAttribute('aria-hidden', 'true'); body.append(back);
    function weave() {
      const b = Math.max(0, beat() ?? performance.now() / 60000 * DOPA_BEAT.bpm), n = Math.floor(b), f = b - n, names = Object.keys(CLOTHS), kind = names[Math.floor(n / 8) % names.length];
      if (cloth.className !== kind) cloth.className = kind;
      cloth.style.transform = CLOTHS[kind](n + 1 - (1 - f) ** 3, f);
    }
    function dance() {
      raf = requestAnimationFrame(dance); weave();
      const e = picked || (touchOnly ? spot : null), b = beat();
      if (e !== moved || b === null) still();
      if (!e || b === null || e.dataset.grain) return;
      moved = e;
      // 大きいものほど控えめに。着地した瞬間に少しふくらむ
      const w = e.offsetWidth || 1, hit = (1 - (b - Math.floor(b))) ** 3, side = Math.floor(b) % 2 ? 1 : -1;
      e.style.translate = `0 ${-Math.max(5, Math.min(12, 2400 / w)) * hop(b)}px`;
      e.style.scale = 1 + Math.min(.1, 14 / w) * hit;
      e.style.rotate = `${side * Math.min(3, 420 / w) * hit}deg`;
    }

    listen(window, 'keydown', e => { if (e.key === 'Escape') toggle(false); });

    /* ホームの文字は、ときどき勝手に溶ける */
    function melt() {
      if (picked) return later(melt, 900); // 選んでいる文字は崩さない
      const box = document.querySelector('.home main'), r = box.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width * (.1 + Math.random() * .8), clientY: r.top + r.height * (.15 + Math.random() * .75) };
      box.dispatchEvent(new PointerEvent('pointerdown', o)); later(() => box.dispatchEvent(new PointerEvent('pointerup', o)), 420); later(melt, 2600);
    }

    show(); speak();
    if (!calm) dance();
    if (home && touchOnly) later(point, 800); // 粒の用意ができる前に選んだ、最初のひとつの分
    if (!calm && home) later(melt, 1500);
    return () => {
      off.abort(); timers.forEach(clearTimeout); cancelAnimationFrame(raf); still(); delete window.dopaBeat; audio?.close();
      document.querySelectorAll('.dopa-panel, .dopa-back, .dopa-card, .dopa-pop, .dopa-up, .dopa-bit').forEach(e => e.remove());
      root.classList.remove('dopa'); delete root.dataset.dopa; spot?.classList.remove('dopa-on');
      if (home) { if (touchOnly) spot?.dispatchEvent(new PointerEvent('pointerleave')); document.querySelector('.home main').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); }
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
