# wedge-length

A mobile-first golf app for practice sessions. It records the carry and total distance of every shot per club and shows statistics, so you learn how far each club really goes.

It's an Android Progressive Web App (PWA). It works offline and keeps all data on your device. You can export and import your data as JSON.

To install it on your phone, tap "Install app" on the app's start page or in its settings. If the button isn't there, use the install entry in your browser's menu, usually "Install app" or "Add to Home screen".

## Status

The first release is being built. So far the app installs, works offline, runs the first-start setup, records practice sessions, lets you correct past ones, shows your distance matrix, manages your bag, exports and imports your data and can delete it all.

## Development

The files in `app/` are served as they are. There is no build step.

```sh
npm install
npx playwright install chromium
npm start           # serves the app at http://127.0.0.1:8080/wedge-length/
npm test            # core tests
npm run test:e2e    # browser tests
```

After changing a file in `app/`, run `npm test`. It tells you the new version to set in `app/sw.js`, without which installed apps don't update.

Pushes to `main` deploy to GitHub Pages. The repository's Pages source must be set to "GitHub Actions".

## Docs

- [Requirements](docs/REQUIREMENTS.md)
- [Glossary](GLOSSARY.md)
- [Architecture decisions](docs/adr/)

## License

See [LICENSE](LICENSE).
