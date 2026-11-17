// three pages: the game (index.html), the content dashboard (dashboard.html, served at /dashboard) and the item guide (guide.html, at /guide)
// three.js in its own file (17 Nov 2026): it rarely changes, so browsers keep it cached while the game's own code changes;
// the dungeons' insides (src/render/dungeons/) are separate files, fetched when first needed (src/main.js ensureDungeon)
export default { build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', dashboard: 'dashboard.html', guide: 'guide.html' },
  output: { manualChunks: id => id.includes('/node_modules/three/') ? 'three' : undefined } } } };
