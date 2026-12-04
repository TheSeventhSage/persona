# PERSONA

Accountability for the gap between who you say you are and who you actually are.

PERSONA measures what people do against what they say, then builds a growth path only on what that record proves.

## Stack

- **Backend:** PHP 8.1+ (no framework, no Composer), MySQL 8 / MariaDB 10.6+
- **Frontend:** Vite 5, vanilla JavaScript ES modules, plain CSS
- **PWA:** vite-plugin-pwa, injectManifest strategy, Workbox
- **Push:** Web Push with VAPID (plain PHP, openssl + curl)
- **AI agent:** single LLM HTTP call per turn, configurable provider

## Quick start (local XAMPP)

```bash
# 1. Install frontend tools
npm install

# 2. Create the database
# In phpMyAdmin or mysql CLI:
#   CREATE DATABASE persona CHARACTER SET utf8mb4;
#   USE persona;
#   source database/schema.sql;

# 3. Configure the server
cp server/config.sample.php server/config.php
# Edit server/config.php with your DB credentials

# 4. Start the API server
npm run api

# 5. Start the dev server (in another terminal)
npm run dev
# Open http://localhost:5173
```

## Build for production

```bash
npm run build
# Output is in dist/
# Copy dist/ to public/ on cPanel, server/ one level up from public/
```

## Deployment layout on cPanel

```
/home/<user>/persona.mcrelish.com/
  public/      # document root: contents of dist/ + api/
  server/
  database/
```

## Environment config

All switches are in `server/config.php`:

| Key                   | Purpose                                     |
| --------------------- | ------------------------------------------- |
| `demo_mode`           | Enable demo routes and seeded accounts      |
| `window_always_open`  | Keep check-in window always open (dev/demo) |
| `day_offset`          | Shift "today" by N days                     |
| `llm_provider`        | `openai`, `anthropic`, or `openrouter`      |
| `llm_key`             | API key (server only, never in JS)          |
| `agent_turns_per_day` | Max chat turns per user per day             |

## Generate VAPID keys for push

```bash
php server/push.php gen-keys
```

Copy the output into `server/config.php`.

## Demo mode

With `demo_mode: true`, POST to `/api/index.php?r=demo-seed` with `{"stage":"test"}` (or `assessment`, `foundation`, `gate`, `main`) to get a token for a seeded account at that stage.

## Architecture notes

See `.kiro/steering/architecture.md` for the full design — stateless API, constant work per request, job queue, `ETag` cache, offline outbox.

## License

MIT
Email: test@persona.demo
Password: demopass123
Email: assessment@persona.demo
Password: demopass123
Email: foundation@persona.demo
Password: demopass123
Email: gate@persona.demo
Password: demopass123
Email: main@persona.demo
Password: demopass123
