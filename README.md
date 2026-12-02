# UtsavPass — Festival Competition Web App

A responsive, mobile-first **Vanilla HTML5 / CSS3 / JavaScript** frontend for the UtsavPass Festival Competition Management System, backed by Supabase Auth, PostgreSQL RLS, and server-verified RPCs.

## Entry Points

- `index.html` — **Main Controller Control Plane** (strictly authenticated `main_controller` access only)
- `operator.html` — **Standalone Operator Registration Desk** (server-validated `?token=` + operator login)
- `live.html` — **Public Live Results Portal** (`?festival=<public_slug>` sanitized standings view)

## Configuration & Deployment

1. Copy placeholders from `.env.example` or `js/app/config.template.js` into `js/app/config.js` using only your **Supabase Project URL** and public **Publishable / Anon Key** (never place `service_role` or secret keys in browser files).
2. Automated deployment via `.github/workflows/deploy-pages.yml` builds and publishes strictly the static frontend bundle to GitHub Pages.
