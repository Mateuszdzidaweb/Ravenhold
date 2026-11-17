// three pages: the game (index.html), the content dashboard (dashboard.html, served at /dashboard) and the item guide (guide.html, at /guide)
export default { build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', dashboard: 'dashboard.html', guide: 'guide.html' } } } };
