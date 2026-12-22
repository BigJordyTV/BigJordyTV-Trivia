# Big Jordy TV Trivia 6.0.0

A keyboard- and screen-reader-friendly multiplayer trivia game with 2,599 built-in questions, solo challenges, teams, bots and sound effects.

## Local development

Use Node.js 24 or later. From this directory:

```sh
npm run build
npm test
npm run dev
```

Open http://localhost:3000 in your browser. The local preview uses a SQLite adapter. The hosted build targets a Cloudflare Worker with a D1 binding named DB; configure your own deployment identity and database before deploying.

The public repository is a source snapshot and does not include the live site's database, secrets, or deployment identity.
