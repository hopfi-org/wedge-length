# Vanilla web stack: no frameworks, no runtime dependencies, no build step

The app is written in plain JavaScript, HTML5 and CSS3. It uses no UI framework (React, Angular, Vue or similar), no external runtime dependencies and no build system. The source files are the files that get deployed.

Tests run with Node's built-in runner (`node --test`) against the same ES modules the browser loads. Node is a development tool only: it adds no packages and nothing it does ships.

This is a deliberate choice, not an oversight. Do not "fix" it by introducing a framework, a bundler or npm runtime packages.
