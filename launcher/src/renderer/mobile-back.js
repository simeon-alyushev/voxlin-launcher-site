'use strict';
/* Кнопка «Назад» Android: window.VoxlinBack() вызывает оболочка. Порядок: закрыть открытое окно → вернуться на прошлый экран через разлом → false (оболочка свернёт приложение).
 * Свой стек экранов, потому что history браузера в WebView не отражает go(). На ПК не используется (там нет системной кнопки). */
(() => {
  if (typeof window.go !== 'function') return;
  const goOrig = window.go, stack = [];
  const key = () => ({ view: S.view, id: S.instId });
  window.go = function (view, id, back) {
    if (!stack.length) stack.push(key());
    const r = goOrig.apply(this, arguments);
    const k = key(), top = stack[stack.length - 1];
    if (k.view !== top.view || (k.view === 'inst' && k.id !== top.id)) stack.push(k);
    return r;
  };
  window.VoxlinBack = () => {
    const m = document.getElementById('modal');
    if (m && !m.classList.contains('hide') && m.innerHTML.trim()) { closeModal(); return true; }
    if (stack.length > 1) {
      stack.pop(); const prev = stack[stack.length - 1];
      const keep = stack.length; goOrig(prev.view, prev.view === 'inst' ? prev.id : undefined, true);   // back=true → переход через разлом
      stack.length = keep; return true;
    }
    return false;
  };
})();
