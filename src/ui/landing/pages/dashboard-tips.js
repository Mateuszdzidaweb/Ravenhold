// The dashboard's tooltips: anything with `data-tip` shows it on hover, on focus or at a tap.

// Pixels.
const FROM_ANCHOR = 8;
const FROM_EDGE = 8;
const SCROLLBAR = 8;

export function wireTips(dashboard) {
  const tooltip = dashboard.querySelector('#db-tip');
  let active = null;

  function hide() {
    active?.removeAttribute('aria-describedby');
    tooltip.hidden = true;
    active = null;
  }

  function show(anchor) {
    hide();
    active = anchor;
    tooltip.textContent = anchor.dataset.tip;
    tooltip.hidden = false;
    anchor.setAttribute('aria-describedby', tooltip.id);
    placeTip(tooltip, anchor, dashboard);
  }

  for (const anchor of dashboard.querySelectorAll('[data-tip]')) {
    anchor.onpointerenter = () => show(anchor);
    anchor.onpointerleave = event => {
      if (event.pointerType !== 'touch') hide();
    };
    anchor.onfocus = () => show(anchor);
    anchor.onblur = hide;
    anchor.onclick = () => show(anchor);
    anchor.onkeydown = event => {
      if (event.key === 'Escape') hide();
    };
  }
}

// Above it, or below where there is no room. The dashboard may be drawn zoomed: its own pixels are not the screen's.
function placeTip(tooltip, anchor, dashboard) {
  const target = anchor.getBoundingClientRect();
  const bounds = dashboard.getBoundingClientRect();
  const { width, height } = tooltip.getBoundingClientRect();
  const zoom = bounds.width / dashboard.offsetWidth;
  const centred = target.left + target.width / 2 - width / 2;
  const farthest = document.documentElement.clientWidth - width - FROM_EDGE - SCROLLBAR;
  const left = Math.max(FROM_EDGE, Math.min(centred, farthest));
  const above = target.top - height - FROM_ANCHOR;
  const top = above > 0 ? above : target.bottom + FROM_ANCHOR;
  tooltip.style.left = `${(left - bounds.left) / zoom}px`;
  tooltip.style.top = `${(top - bounds.top) / zoom}px`;
}
