// 動画のページ。サムネイルを押すと、横いっぱいに広がってその場で再生する。押すまでは、プレーヤーを読み込まない。
const YT = 'https://www.youtube-nocookie.com';
let now = null; // 再生中の { li, a, f }

function stop() {
  if (!now) return;
  now.f.replaceWith(now.a);
  now.li.classList.remove('on');
  now = null;
}

document.addEventListener('click', e => {
  const a = e.target.closest('a.play');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  stop(); // 同時に動くのは1本だけ
  const f = document.createElement('iframe'), li = a.closest('li');
  f.className = 'play';
  f.src = `${YT}/embed/${a.dataset.v}?autoplay=1&rel=0&playsinline=1&hl=${document.documentElement.lang}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  f.title = a.getAttribute('aria-label');
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.onload = () => f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), YT);
  a.replaceWith(f);
  li.classList.add('on');
  now = { li, a, f };
  li.scrollIntoView({ block: 'nearest' });
  f.focus();
});

// 動画に入っている字幕と重なるので、自動で出る字幕は消しておく。字幕のボタンを押せば、また出せる。
addEventListener('message', e => {
  if (e.origin !== YT || !now || e.source !== now.f.contentWindow || now.quiet) return;
  let d; try { d = JSON.parse(e.data); } catch { return; }
  if (d.event !== 'onApiChange' && d.info?.playerState !== 1) return;
  now.quiet = true;
  for (const m of ['captions', 'cc']) e.source.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: [m] }), YT);
});
