{
  const $ = id => document.getElementById(id);
  const dict = $('dict'), words = [...dict.children];
  const text = new Map(words.map(w => [w, w.textContent.toLowerCase()]));
  const name = w => w.querySelector('b').textContent.toLowerCase();
  const say = $('tools').dataset;
  let abc = false;

  // 隠している間は、開いていない単語の意味を読み上げにも出さない。
  const sync = w => w.querySelector('.imi').toggleAttribute('inert', dict.classList.contains('covered') && !w.open);

  $('q').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    let n = 0;
    for (const w of words) { w.hidden = !text.get(w).includes(q); if (!w.hidden) n++; }
    $('count').textContent = n === 1 ? say.one : n ? say.many.replace('{n}', n) : say.miss;
  });

  $('order').addEventListener('click', e => {
    abc = !abc;
    dict.append(...[...words].sort((a, b) => (abc ? name(a).localeCompare(name(b), 'en') : a.dataset.i - b.dataset.i)));
    e.target.textContent = abc ? say.recent : say.abc;
  });

  $('cover').addEventListener('click', e => {
    const on = dict.classList.toggle('covered');
    e.target.setAttribute('aria-pressed', on);
    e.target.textContent = on ? say.show : say.hide;
    for (const w of words) { w.open = false; sync(w); }
  });
  for (const w of words) w.addEventListener('toggle', () => sync(w));

  const jump = () => {
    const w = words.find(x => x.id === decodeURIComponent(location.hash.slice(1)));
    if (w) { w.open = true; w.scrollIntoView(); }
  };
  addEventListener('hashchange', jump);
  jump();
  $('tools').hidden = false;
}
