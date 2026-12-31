# StudyAccess
An original open agentic web prototype for finding study spaces that meet access and sensory preferences. All location data is fictional. Unknown accessibility features are never treated as confirmed. No bookings, accounts or tracking.

Demo: https://orioalex.github.io/studyaccess/

## Run and test
Use Node.js 22+ (`node server.mjs`, then open http://127.0.0.1:8087/). Run `node --test test.mjs` for 15 tests. The static filter works without a backend or key. The optional assistant takes a visitor-owned OpenRouter model/key in memory and can incur charges; no live inference is claimed. No key is required for the deterministic filters.

## Status
The read-only action adapter passed an integration test using the official ActionRegistry. The official files-only checker recorded 21 pass / 1 warn on the loopback prototype; overall conformance is not yet established. The site currently uses a custom minimal runtime. Full browser, live models, MCP and peer interoperability need verification. This is a prototype, not a confirmed submitted entry.

Specs: https://github.com/cognizant-ai-labs/agentic-web and https://cognizant-agenticweb.devpost.com/rules
