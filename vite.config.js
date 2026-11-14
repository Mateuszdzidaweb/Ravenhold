// two pages: the game (index.html) and the content dashboard (dashboard.html, served at /dashboard)
export default { build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', dashboard: 'dashboard.html' } } } };
