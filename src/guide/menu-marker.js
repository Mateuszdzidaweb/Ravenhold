// The menu marks the section you are reading.

const READING_LINE = '-30% 0px -65% 0px'; // a thin band across the upper part of the screen

export function markSectionInMenu(menu, sections) {
  const links = [...menu.querySelectorAll('a')];
  const observer = new IntersectionObserver(
    entries => {
      const reading = entries.filter(entry => entry.isIntersecting).at(-1);
      if (!reading) return;
      for (const link of links) {
        link.classList.toggle('on', link.hash === `#${reading.target.id}`);
      }
    },
    { rootMargin: READING_LINE },
  );
  sections.forEach(section => observer.observe(section));
}
