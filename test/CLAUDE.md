# Writing tests

`test/extract.mjs` harvests any top-level function out of
`index.html` and evaluates it with stubs for its free variables, so pure
logic (parsers, formatters, register maps) is testable without a browser.
Load a function together with everything it calls, or you get a
`ReferenceError` for the missing stub. It handles `function` declarations
and block-bodied arrow consts; `loadLiteral()` pulls out a top-level table
such as `KNOWN_REGS` so tests assert against the real map rather than a
copy. `test/harness.mjs` supplies a fake `document` and builders for
synthetic BLE packets.

`handleNotification()` swallows exceptions into `console.error`, so assert
that nothing was caught — otherwise a missing stub reads as a pass.
`loadFunctions(...).readVar(name)` reads back module state the code
assigns rather than returns, such as `device` on the connect path.

`connect()` takes `navigator` as a free variable, so `test/connect.test.mjs`
drives the whole path against a stub with no browser. What that cannot see
is the DOM wiring — that `connect` is registered as a click listener at
all — so a change to how it is bound still needs the Playwright check
under Verification in the root `CLAUDE.md`.
