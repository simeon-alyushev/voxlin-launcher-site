'use strict';
/* Voxlin Mobile — включает мобильную раскладку (класс html.mob). На ПК ничего не делает.
 * Включается в приложении Android (мост window.VoxlinAndroid или UA «Android»), по ?mobile=1 и на узком сенсорном экране. */
(() => {
  const q = new URLSearchParams(location.search), h = document.documentElement;
  const on = q.get('mobile') === '1' || !!window.VoxlinAndroid || /Android/i.test(navigator.userAgent)
    || (matchMedia('(max-width:700px)').matches && matchMedia('(pointer:coarse)').matches);
  if (q.get('mobile') === '0' || !on) return;
  h.classList.add('mob');
  const vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.content = 'width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1';
  // активная вкладка всегда в поле зрения на листаемой нижней панели
  const rail = document.getElementById('rail');
  if (rail) new MutationObserver(() => { const n = rail.querySelector('.nav.on'); if (n && n.scrollIntoView) n.scrollIntoView({ inline: 'center', block: 'nearest' }); }).observe(rail, { childList: true });

  /* Касание → мышь для «живой» погоды (field.js, pane.js, voxlin.js слушают только мышь; на телефоне при протяжке пальцем браузер мышиных событий не шлёт).
   * Палец сдувает снег, листья и капли; если под пальцем зверёк — берём его, носим и бросаем (скорость броска считает pane.js по движению пальца).
   * Если под пальцем кнопка, ссылка или поле — зверёк не берётся (это решает сам pane.js), страница листается как обычно. */
  let held = false;
  const mk = (type, t, down) => new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY, button: 0, buttons: down ? 1 : 0 });
  const tgt = t => document.elementFromPoint(t.clientX, t.clientY) || document.body;
  const lock = e => { if (e.cancelable) e.preventDefault(); };
  const onMove = e => { const t = e.touches[0]; if (!t) return; lock(e); tgt(t).dispatchEvent(mk('mousemove', t, true)); };
  const finish = e => {
    const t = e.changedTouches[0]; if (!t) return;
    if (held) { document.removeEventListener('touchmove', onMove); lock(e); }
    held = false;
    tgt(t).dispatchEvent(mk('mouseup', t, false));                       // всегда парный mouseup: у pane.js есть флаг «кнопка нажата»
    h.dispatchEvent(new MouseEvent('mouseleave'));                       // ветер и «мышь» уходят вместе с пальцем
  };
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0], el = tgt(t);
    el.dispatchEvent(mk('mousemove', t, false));
    held = el.dispatchEvent(mk('mousedown', t, true)) === false;        // false = обработчик отменил событие = зверёк взят
    if (held) { lock(e); document.addEventListener('touchmove', onMove, { passive: false }); }
  }, { passive: false });
  document.addEventListener('touchmove', e => { if (held) return; const t = e.touches[0]; if (t) tgt(t).dispatchEvent(mk('mousemove', t, false)); }, { passive: true });
  document.addEventListener('touchend', finish, { passive: false });
  document.addEventListener('touchcancel', finish, { passive: false });
})();
