---
name: debug-user-report
description: Triage a bug report from a power-station user (won't connect, wrong readings, false fault, power off ignored). Use before changing code for one.
---

The Diag tab can **Copy JSON** of the current Status (`0x1104`) and Settings
(`0x1103`) register banks. Always ask the reporter for that JSON before
guessing — it removes most ambiguity. Common gotchas:

- Apparent "halved charge rate" → check Reg 57 (Silent Charging) before
  assuming a code bug.
- Apparent "zero battery" → check decode order for Reg 56, not the device.
- Apparent fault banner with no fault → Reg 8 must be 78/79 before showing a
  fault; Reg 42 bits 13–14 alone are not an error.
- Device unresponsive after settings change → ask exactly which registers
  were written (see the reg 68 brick hazard).
- "Power Off did nothing" → check Reg 3/4 (AC/DC input watts) for active
  charging first. Reg 64 = 1 gets echoed back by the device as a normal write
  confirmation (`handleNotification()`'s opCode `0x06` branch) even when the
  unit does not actually shut down — the echo only proves the command was
  received, not that the physical power-off happened. Confirmed in the field:
  a unit charging from a van battery took the write, echoed it, and stayed
  on. Ask the reporter to retry with no AC/DC input connected before treating
  it as a code bug.
- "Connect does nothing" / no device chooser on Android → ask what the status
  bar above the dashboard says first; it names the failure and the next step
  without opening Diagnostics. Then check the terminal
  log. `Reconnecting to saved device:` followed by repeated
  `Connection failed:` means a stale saved device is being retried, not that
  discovery is broken; the chooser opens after `MAX_SILENT_RETRIES`. An
  *empty* chooser is a browser permission problem (Nearby devices /
  Location), not a code bug — have the reporter try "Pair Any Device" in
  Settings › Devices to rule out the name filter. See "Connecting and device
  discovery" in `CLAUDE.md`.
- Reports that arrive right after a deploy → the app shell is network-first,
  but an installed PWA may still be running a cached build. Ask the reporter
  to fully close and reopen it before assuming the newest commit is what they
  are running.
