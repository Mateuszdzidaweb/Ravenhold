// Small helpers for building the page.
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

// text made safe to put in HTML
export const esc = text => String(text).replace(/[&<>"]/g, character => ESCAPES[character]);

export function el(tag, className, html) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (html != null) element.innerHTML = html;
  return element;
}
