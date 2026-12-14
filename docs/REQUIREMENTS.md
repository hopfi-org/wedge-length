# Requirements

Status: **draft**. Requirements gathering (grilling) is still going on. Items under "Open topics" are not decided yet. Do not fill them in with assumptions.

## Product

A mobile app for golfers that records how far each club carries and travels in total during practice. It also reports statistics on those distances, so the golfer learns their real distances per club.

## Functional requirements (known so far)

- **Sessions**: practice is grouped into sessions, and the user can manage them.
- **Clubs**: the user manages their own set of clubs. Global configuration applies across sessions.
- **Shots**: shots are recorded singly and in series.
- **Measurements**: each shot records **carry** and **total** distance.
- **Statistics**: the app evaluates recorded shots per club and across sessions.
- **Fast mobile entry**: entering a shot during practice must be quick on a phone.
- **Import / export**: all data can be exported to JSON and imported from JSON. This is also how the user backs up data (see [ADR-0002](adr/0002-local-only-data.md)).
- **Offline**: the app works fully without a network connection (see [ADR-0003](adr/0003-android-pwa-mobile-first.md)).

## Non-functional requirements

- Technology constraints: [ADR-0001](adr/0001-vanilla-web-stack.md), [ADR-0002](adr/0002-local-only-data.md), [ADR-0003](adr/0003-android-pwa-mobile-first.md).
- The code must be modular and maintainable.
- Automated tests are required for the data model, the calculations and import/export.

## Open topics

Resolve each topic through grilling. Record terms in `GLOSSARY.md` and decisions in ADRs as each one settles.

1. Session lifecycle and session management.
2. Club management and global configuration.
3. Shot series vs. single shots.
4. Carry and total as measurements.
5. Incomplete measurements and mishits.
6. Statistical evaluations.
7. Interaction design for fast mobile entry.
8. Data model and JSON interface (schema, versioning).
9. Import, export and backup.
10. Offline behaviour and PWA lifecycle (install, update, storage persistence).
11. Test approach when there are no dependencies and no build step (which test runner?).
