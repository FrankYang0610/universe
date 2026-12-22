# Working on Universe by Frank

Universe by Frank is a browser-based, first-person rocket flight simulator. The opening view is the pilot's seat at an Earth launch complex. A complete flight must be playable from ignition through departure from the Local Group.

## Conventions

- Write code, identifiers, comments, interface copy, user documentation and commit messages in English.
- Use soft wrapping in Markdown. Keep each prose paragraph on a single source line. Preserve meaningful breaks in lists, tables and code blocks.
- Prefer cohesive, readable expressions over aggressive line wrapping. Explain units, coordinate conventions and important approximations where they are introduced.
- Keep the real sky, map and navigation targets in a common astronomical reference frame. Preserve data provenance, units, epoch and licenses. Clearly distinguish gameplay assumptions from measurements.
- Keep the flight model independent of the DOM, renderer and frame rate. Drive every instrument, control and mission event from live simulation state.
- Preserve the full-screen cockpit, instrumentation and direct controls. Treat real flight simulators as references for usability. Use original or appropriately licensed assets and record the provenance of any new asset in the project documentation.
- Keep runtime assets local and paths relative so the build can also run under a URL prefix. Never commit secrets, dependencies, generated builds or temporary browser profiles.

## Development and checks

Use Node.js 22.18 or newer. Install locked dependencies with `npm ci`, then use `npm run dev` for the development server. Run `npm test` for deterministic flight checks and `npm run build` for type checking and a production build. Run `npm run test:browser` for browser interaction checks. Use `npm run preview` to inspect the built site.

For flight or rendering changes, inspect the pad, ascent, planet flybys, FTL cruise and mission completion from the cockpit. Check keyboard and pointer input, touch layout, pause, reset, audio controls and instrument legibility at more than one aspect ratio. Verify that losing focus never leaves a control stuck.

## Git

Use Git for project history. Check the working tree before editing, preserve unrelated work and keep commits focused. Inspect the staged diff and avoid force pushes.
