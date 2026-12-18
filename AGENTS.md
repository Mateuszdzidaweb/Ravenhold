# Ravenhold: instructions for AI models

Read these two files before changing anything. They apply to every AI model and tool working on this project:

1. [`docs/CODE_STANDARD.md`](docs/CODE_STANDARD.md): how code must be written and tested here.
2. [`CLAUDE.md`](CLAUDE.md): the project's rules (performance, themes, paid services, test servers). They are for every model, not only Claude.

The short version:

- Write clean, readable code: one step per line, clear names, small functions, one subject per file.
- Follow the example in `src/game/combat-feel.js`, not the style of the older code around you.
- Test every change: run `npm run check`, and try anything visible in a separate test browser.
- Say honestly what you tested and what you didn't.
