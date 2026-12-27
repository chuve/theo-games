/* parent-card.js: the 👪 parent guide button and card shared by Theo's games.
 *
 * Plain <script src="parent-card.js"></script>; exposes window.ParentCard.
 *   ParentCard.mount({
 *     container,            // element to put the 👪 button in (default: fixed top-right)
 *     title, goal, focus, offScreen,                 // strings
 *     say: [], keepGoing: [], words: [],             // string lists
 *     actions: [{ label, run }],                     // optional extra buttons; the card closes first
 *     onOpen(), onClose(),  // e.g. pause / resume the game
 *   })
 *   ParentCard.isOpen()
 *
 * The card is text only (never narrated) and uses a solid panel, not backdrop-filter,
 * which is very slow on the Mac mini's GPU. Content comes from GAME-ROADMAP.md.
 */
(function () {
  const CSS = `
  .pc-btn{font:600 22px/1 system-ui,sans-serif;width:52px;height:46px;border-radius:12px;cursor:pointer;
    background:rgba(20,24,48,.72);border:1px solid rgba(255,255,255,.3);color:#fff;display:inline-flex;
    align-items:center;justify-content:center}
  .pc-btn:hover{background:rgba(60,70,140,.85)}
  .pc-btn.pc-fixed{position:fixed;top:22px;right:26px;z-index:40}
  .pc-overlay{position:fixed;inset:0;z-index:100;display:none;align-items:center;justify-content:center;
    background:rgba(8,10,24,.66)}
  .pc-overlay.open{display:flex}
  .pc-card{width:min(640px,92vw);max-height:88vh;overflow:auto;background:#fffdf7;color:#262a3a;
    border-radius:18px;padding:26px 30px 22px;box-shadow:0 20px 60px rgba(0,0,0,.45);
    font:16px/1.45 system-ui,-apple-system,sans-serif}
  .pc-card h2{margin:0 0 2px;font-size:22px}
  .pc-card .pc-sub{margin:0 0 14px;color:#7a7f95;font-size:13px;letter-spacing:.06em;text-transform:uppercase}
  .pc-card h3{margin:14px 0 4px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#c2410c}
  .pc-card p{margin:0}
  .pc-card ul{margin:0;padding-left:20px}
  .pc-card li{margin:2px 0}
  .pc-words{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
  .pc-words span{background:#eef2ff;color:#3730a3;border-radius:999px;padding:2px 10px;font-size:14px}
  .pc-habits{margin-top:16px;padding-top:12px;border-top:1px solid #e7e3d8;color:#5b6075;font-size:14px}
  .pc-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
  .pc-actions button{font:600 15px system-ui,sans-serif;padding:9px 18px;border-radius:999px;border:2px solid #262a3a;background:transparent;color:#262a3a;cursor:pointer}
  .pc-close{display:block;margin:18px auto 0;font:600 16px system-ui,sans-serif;padding:10px 26px;border-radius:999px;
    border:0;background:#262a3a;color:#fff;cursor:pointer}
  `;

  let overlay = null, cfg = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const list = a => `<ul>${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

  function open() {
    if (!overlay || overlay.classList.contains('open')) return;
    overlay.classList.add('open');
    cfg.onOpen && cfg.onOpen();
  }
  function close() {
    if (!overlay || !overlay.classList.contains('open')) return;
    overlay.classList.remove('open');
    cfg.onClose && cfg.onClose();
  }

  function mount(c) {
    cfg = c;
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

    const btn = document.createElement('button');
    btn.className = 'pc-btn' + (c.container ? '' : ' pc-fixed');
    btn.title = 'Parent guide'; btn.setAttribute('aria-label', 'Parent guide');
    btn.textContent = '👪';
    btn.addEventListener('click', e => { e.stopPropagation(); open(); });
    (c.container || document.body).appendChild(btn);

    overlay = document.createElement('div');
    overlay.className = 'pc-overlay';
    overlay.innerHTML = `
      <div class="pc-card" role="dialog" aria-label="Parent guide">
        <h2>${esc(c.title || 'Parent guide')}</h2>
        <div class="pc-sub">Parent guide · the game is paused</div>
        <h3>Goal</h3><p>${esc(c.goal || '')}</p>
        <h3>Say</h3>${list(c.say)}
        <h3>Focus</h3><p>${esc(c.focus || '')}</p>
        <h3>Keep him going</h3>${list(c.keepGoing)}
        <h3>Then off-screen</h3><p>${esc(c.offScreen || '')}</p>
        <h3>Words</h3><div class="pc-words">${(c.words || []).map(w => `<span>${esc(w)}</span>`).join('')}</div>
        <div class="pc-habits"><b>Always:</b> let him hold the mouse · ask before showing · wait 5 seconds ·
          describe, don't judge · wrong guesses are the fun part · stop while it's still fun.</div>
        ${c.actions ? `<div class="pc-actions">${c.actions.map(a => `<button>${esc(a.label)}</button>`).join('')}</div>` : ''}
        <button class="pc-close">Back to the game</button>
      </div>`;
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.pc-close').addEventListener('click', close);
    overlay.querySelectorAll('.pc-actions button').forEach((b, i) => b.addEventListener('click', () => { b.blur(); close(); c.actions[i].run(); }));
    overlay.addEventListener('pointerdown', e => e.stopPropagation());
    document.body.appendChild(overlay);

    addEventListener('keydown', e => {
      if (e.key !== 'Escape' && e.target.closest && e.target.closest('.pc-actions')) return;   // Enter presses that button
      if (overlay.classList.contains('open') && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault(); e.stopImmediatePropagation(); close();
      }
    }, true);
  }

  window.ParentCard = { mount, open, close, isOpen: () => !!overlay && overlay.classList.contains('open') };
})();
