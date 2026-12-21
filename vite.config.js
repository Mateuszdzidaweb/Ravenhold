// three.js in its own file: it rarely changes, so browsers keep it cached while the game's own code changes; the
// dungeons' insides (src/render/dungeons/) are separate files, fetched when first needed (src/main.js ensureDungeon)
export default {
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: 'index.html',
        dashboard: 'dashboard.html',
        guide: 'guide.html',
        tutorial: 'how-to-play.html',
        world: 'the-world.html',
      },
      output: { manualChunks: id => (id.includes('/node_modules/three/') ? 'three' : undefined) },
    },
  },
};
