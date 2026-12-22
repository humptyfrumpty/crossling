// The one pop-up sheet. A native <dialog> handles focus, Escape and the page behind it.
const el = document.getElementById('sheet');
let onClosed = null;

export const isSheetOpen = () => el.open;

export function openSheet(html, closed = null) {
  el.innerHTML = html;
  onClosed = closed;
  if (!el.open) el.showModal();
  // Start at the title, so no button opens with a focus ring. Tab moves on to the first button.
  el.querySelector('#sheet-title').focus({ preventScroll: true });
  el.scrollTop = 0;
  return el;
}

export const closeSheet = () => el.close();

el.addEventListener('click', (ev) => { if (ev.target === el || ev.target.closest('[data-close]')) closeSheet(); });
el.addEventListener('close', () => { const f = onClosed; onClosed = null; f?.(); });
