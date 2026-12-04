---
inclusion: always
---

# Structure

```
/
  .kiro/
    steering/          product, tech, structure, ux
    specs/             one folder per feature spec
  web/                 Vite root
    index.html
    src/
      main.js          boot, router, state store
      api.js           fetch wrapper, ETag, outbox, IndexedDB cache
      timer.js         focus timer
      theme.js         theme and mode
      views/           one module per screen
      components/      small shared UI pieces
      styles/          tokens.css, base.css, one file per area
      sw.js            service worker (injectManifest)
    public/
      icons/           app icons, badge icon
  api/
    index.php          the only public PHP file
  server/              PHP app code, deployed outside the web root
    bootstrap.php      config, PDO, helpers, auth
    config.sample.php
    catalog.php        areas, milestones, breakers, targets
    engine/            rules: window, levels, proof, days, test, profiles, foundation, phases
    handlers/          one file per route group
    agent/             LLM client, prompts, proposals
    push.php           Web Push and VAPID
    worker.php         job queue runner
    cron.php           scheduler pass, then the worker
    data/
      role_models.json archetypes and their stages
    lib/               third-party PHP copied in as files
  database/
    schema.sql
    migrations/        numbered SQL files
  docs/
    user-journey.md
    demo-script.md
  vite.config.js
  package.json
```

## Naming

- PHP: `snake_case` functions, one concern per file, no classes unless state is truly needed.
- JS: `camelCase`, ES modules, one default export per view.
- Routes: kebab-case, such as `close-day` and `task-add`.
- Database: plural `snake_case` tables, `created_at` and `updated_at` in UTC.

## Deployment layout on cPanel

```
/home/<user>/persona.mcrelish.com/
  public/      document root: contents of dist/ plus api/
  server/
  database/
```

`api/index.php` looks for `server/` two levels up first, then one level up.
