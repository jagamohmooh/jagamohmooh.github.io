// 検索のページ。今は、何を入れても同じ結果（画像と error）を返す。入れた言葉は、どこにも送らない。
{
  const form = document.getElementById('search'), result = document.getElementById('result');
  const answer = [...result.childNodes];
  let timer;
  result.replaceChildren();
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.q.value.trim()) return form.q.focus();
    // いったん消してから出す。続けて検索しても、そのたびに結果が返ってきたと分かる。
    result.replaceChildren();
    result.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => result.replaceChildren(...answer), 250);
  });
}
