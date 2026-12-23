// 動画のページ。サムネイルを押すと、その場で再生する。押すまでは、プレーヤーを読み込まない。
document.addEventListener('click', e => {
  const a = e.target.closest('a.play');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const f = document.createElement('iframe');
  f.className = 'play';
  f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.v}?autoplay=1&rel=0&hl=${document.documentElement.lang}`;
  f.title = a.getAttribute('aria-label');
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.allowFullscreen = true;
  a.replaceWith(f);
  f.focus();
});
