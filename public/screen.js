/* A full screen button in the corner. iPhones do not let websites fill the screen, so there the button
   shows how to open the game from the Home Screen, which does. */
(() => {
  const root = document.documentElement, ask = root.requestFullscreen || root.webkitRequestFullscreen;
  const full = () => document.fullscreenElement || document.webkitFullscreenElement;
  // Already opened like an app. A Mac window in its own full screen also reports "fullscreen", so that is not checked here.
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  const can = ask && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!can && !apple) return;
  const b = document.createElement('button');
  b.id = 'fullbtn'; b.type = 'button';
  const paint = () => {
    const on = !!full();
    b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${on ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}"/></svg><span>${on ? 'Exit full screen' : 'Full screen'}</span>`;
    b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  };
  function help() {
    const d = document.createElement('div');
    d.className = 'modal'; d.id = 'fullhelp';
    d.innerHTML = `<div class="book-sheet" role="dialog" aria-label="Full screen on iPhone"><div class="book-head"><h3>Full screen on iPhone</h3></div>
      <ol><li>Tap the <b>Share</b> button in your browser <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg></li><li>Choose <b>Add to Home Screen</b></li><li>Open <b>Dark Lord</b> from your Home Screen</li></ol>
      <p>Do this <b>before you join a room</b>. The new window will ask for your name and the room code.</p><button class="btn block" type="button">Got it</button></div>`;
    d.onclick = e => { if (e.target === d || e.target.closest('button')) d.remove(); };
    document.body.appendChild(d);
  }
  b.onclick = () => {
    if (!can) { help(); return; }
    const r = full() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : ask.call(root, { navigationUI: 'hide' });
    r?.catch?.(() => { if (apple) help(); });
  };
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, paint));
  if (location.pathname.startsWith('/board')) b.classList.add('wide');
  paint(); document.body.appendChild(b);
})();
