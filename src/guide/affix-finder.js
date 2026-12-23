// The search box over the table of affixes.

export function startAffixFinder(input, table) {
  input.addEventListener('input', () => {
    const words = input.value.trim().toLowerCase();
    for (const group of table.querySelectorAll('tbody')) {
      showMatches(group, words);
    }
  });
}

// A group with nothing found is hidden, heading and all.
function showMatches(group, words) {
  const rows = [...group.querySelectorAll('tr[data-q]')];
  for (const row of rows) {
    row.hidden = !row.dataset.q.includes(words);
  }
  group.hidden = rows.every(row => row.hidden);
}
