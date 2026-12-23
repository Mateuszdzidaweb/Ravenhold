# Code standard

This applies to everyone who changes this project: people and every AI model. Read it before writing code.

**The goal:** someone who has never seen the file can read it once, understand it and change it safely.
Working code that is hard to read is not finished.

**The example to follow:** [`src/game/combat-feel.js`](../src/game/combat-feel.js).
The older code has been brought up to the layout and comment rules, but not all of it is finished: it still has functions
and files that are too long, short names and assignments inside expressions. Don't copy those, even next to them.

## Readability

- **One step per line.** Never pack several statements, or a whole `if` or loop body, onto one line. A short guard such as `if (!mesh) return;` is fine.
- **Lines up to 120 characters.** Break long calls, objects and conditions over several lines. Long text and URLs may run over.
- **Names say what things are.** Use `creature`, `nearestDistance` and `visibleCount`, not `v`, `bd` and `n`.
  Short names are fine only where they are the normal word: `x`, `y`, `z`, `id`.
- **Booleans read as questions:** `isGone`, `hasRespawned`, `canTravel`.
- **Functions are verbs:** `createArrowMesh`, `updateStuckArrows`.
- **Name the numbers that carry meaning,** with their unit: `const ARROW_LIFETIME = 40; // seconds`.
  A one-off shape or position value can stay where it is used.
- **No clever tricks.** No nested ternaries, no assignments inside expressions, no comma operators to save a line.

## Functions and files

- **One function, one job.** If you need "and" to describe it, split it. A function that runs a process reads as a list
  of named steps; how each step works is in the function of that name.
- **Return early** instead of nesting deeply. More than three levels of nesting means a function is missing.
- **More than three or four parameters:** pass one object with named fields.
- **One file, one subject.** Split by responsibility, never by line count: a file is too big when it holds more than
  one subject, or when you must read all of it to change one thing. Put a new feature in its own file instead of
  growing `main.js` or `world.js`.
- **Order a file for the reader:** imports, constants, the exported functions, then the helpers they use.
- **Export only what other files use.**

## Abstraction

- **Hide the details behind a small interface.** Other files should need only a part's few exported functions, not how
  it works inside. If two files must know each other's insides, the split is in the wrong place.
- **One level at a time.** Code that decides *what* happens calls code that knows *how*; don't mix the two in one
  function.
- **A big file becomes a folder of parts,** each named after its subject, with one short file that puts them together
  (see `src/ui/game-ui/` and `src/game/events/`). Cutting a long file into numbered pieces is not a split.
- **Keep data apart from behaviour.** Tuning values, item lists and text belong in tables or `shared/`, not inside the logic.
- **Keep the layers apart:**
  - `shared/`: the game's rules. No browser, no DOM and no three.js.
  - `server/` and `server.js`: connections, accounts and saving. The server decides what is true.
  - `src/`: drawing, sound and input. It never decides the outcome of a fight, a price or a reward.
- **Avoid hidden shared state.** Pass values in and return results. Module-level state needs a clear owner and one place that changes it.

## Reuse

Reuse as much code as you can, wherever it fits.

- **Look before you write.** Search for an existing helper, shape, material or style first, and use it. If it nearly
  fits, extend it instead of writing a second one beside it.
- **Never copy and paste a function.** Move it to a file of its own that both places import.
- **Share logic the second or third time it appears,** once the copies clearly mean the same thing.
- **Put shared code where its users will look:** next to them if they are in one folder, otherwise in the nearest folder
  above them all. Name it after what it does, not after who used it first.
- **Don't force it.** Two things that only look alike today stay apart: a shared function that needs a flag for each
  caller is worse than two simple ones. Don't build for needs nobody has yet.

Some that are easy to miss: `src/render/random.js` (chance), `src/render/angles.js`, `src/render/nature/noise.js`,
`src/render/dungeons/copies.js` (many copies of one shape) and `src/render/passers-by/crowd.js` (people who walk about).

## JavaScript

- ES modules, `const` by default, `let` only when the value changes, never `var`. Always `===`, except `== null` for "null or undefined".
- `async`/`await` instead of long `.then` chains. Handle failure: never swallow an error silently.
- Clean up what you create: listeners, timers, and three.js geometries, materials and textures.
- Treat anything a player typed, and every message from a client, as untrusted. Check it on the server, and use `textContent` or escaping in the page.
- No new dependency without the user's agreement.
- Delete dead code and commented-out code. Git remembers it.

## Styles

- The game's stylesheet is `src/ui/style.css`: a list of the files in `src/ui/style/`, one for each window or part. A new
  window gets its own file there and a line in the list.
- The pages before the game have their own list, `src/ui/landing.css`, with the files in `src/ui/landing/style/`.
- **The order of the list matters:** where two rules weigh the same, the later one wins. What everything shares comes first.
- **Change the rule that is there.** Don't add a second one with the same selector further down to override it.
- **Use the named colours** in `src/ui/style/shared/base.css` (`var(--gilt)`, `var(--text)`) rather than a new code that
  looks the same.
- A theme's own look goes under its class (`.theme-dark`, `.world-dark`), next to the rules it changes.
- Remove the styles when you remove what they are for.

## Comments

- Explain **why**, not what. If a comment explains what a line does, improve the names first.
- Keep them short, above the code they describe.
- No dates, no history and no quotes from conversations. Those belong in the commit message or `docs/design/`.

## Performance

The rules in [`PERFORMANCE.md`](../PERFORMANCE.md) still apply: this is a game and the frame loop is busy.
Readable and fast go together: reuse module-level scratch objects with clear names, as the example file does.
Where speed forces less obvious code, keep it in one small function and say why.

## Changing older code

- Bring each function you change up to this standard. Leave the rest of the file alone.
- Keep clean-up and behaviour changes in separate commits, so each is easy to review.
- A clean-up must not change behaviour. Prove it: compare the old and new results, or run the checks before and after.

## Testing: every change, every time

Code is not done until it has been run. Do all that apply:

1. **Always:** `npm run check` (all the game-rule checks). Run a single one while you work, for example `npm run check:gems`.
2. **New or changed rules in `shared/`:** add or extend a check in `tools/check-*.mjs`, including the edge cases
   (empty, zero, full, dead, missing). A bug fix gets a check that fails without the fix.
3. **Anything visible:** play it in a separate test browser, never in the user's own Chrome. Look at it, and confirm the console has no errors.
4. **Client code:** confirm the production build works: `npm run build -- --outDir <scratch folder>`.
5. **Features, drawing and the frame loop:** `npm run perf`, with nothing else running, against the budgets in `PERFORMANCE.md`.

Use a scratch `DATA_DIR` and your own port for test servers, never the user's saves or server, and stop what you started.
Report honestly: say what you tested, what failed and what you did not test. Never weaken a check to make it pass.

## Before you say it's done

Read your own diff as if someone else wrote it:

- [ ] Could a new developer follow it without asking me?
- [ ] Does each function do one thing, with a name that says so?
- [ ] Does it reuse what was already there?
- [ ] Is anything repeated, unused or left over from debugging?
- [ ] Are failures and edge cases handled?
- [ ] Did the checks above run and pass?
- [ ] Is the matching file in `docs/design/` up to date?
