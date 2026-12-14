# Vanilla web stack: no frameworks, no runtime dependencies, no build step

The app is written in plain JavaScript, HTML5 and CSS3. It uses no UI framework (React, Angular, Vue or similar), no external runtime dependencies and no build system. The source files are the files that get deployed.

Tests are development tooling, and nothing from them ships:
- Core logic is tested with Node's built-in runner (`node --test`) against the same ES modules the browser loads.
- UI, IndexedDB and offline behaviour are tested with Playwright in mobile Chromium. Playwright is the one allowed `devDependency`.

The deployed app has no runtime dependencies.

This is a deliberate choice, not an oversight. Do not "fix" it by introducing a framework, a bundler or npm runtime packages.
