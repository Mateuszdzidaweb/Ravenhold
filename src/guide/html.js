// Pieces of HTML the guide's sections share.

const ESCAPED = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"]/g, character => ESCAPED[character]);
}

// A picture that can't be loaded leaves an empty place.
export function image(source) {
  if (!source) return '';
  return `<img src="${source}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
}

export function box(title, body) {
  return `<div class="box"><h3>${title}</h3>${body}</div>`;
}

export function columns(...boxes) {
  return `<div class="cols">${boxes.join('')}</div>`;
}

export function list(items) {
  return `<ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>`;
}

export function table(className, headings, rows) {
  const heads = headings.map(heading => `<th>${heading}</th>`).join('');
  return `<div class="tscroll"><table class="${className}"><thead><tr>${heads}</tr></thead>${rows}</table></div>`;
}
