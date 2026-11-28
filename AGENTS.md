# wellfind-crm: agent guide

Web dashboard for staff (`/admin`), teachers (`/teacher`) and a student prototype (`/student`). React 19, Vite 8, React Router 7, **plain JavaScript** (no TypeScript), npm.

Workspace map: `../AGENTS.md`. Find screens and files: Grep `../docs/index/crm.md`; by feature: `../docs/FEATURE_MAP.md`.

Before any feature, fix or issue: check saved audits in `../docs/audits/` (steps: "Audits" in `../AGENTS.md`).

## Traps

- **No Tailwind build.** `src/index.css` is compiled Tailwind output (very large; never read it whole). Before using a utility class, Grep that file for it; if missing, use an existing class or add a normal CSS rule.
- `pages/{orders,products,customers}`, `Blank.jsx`, `auth/Register.jsx` and some `pages/admin/Student*.jsx` are unrouted leftovers. Check `src/App.jsx` before editing a page.
- Courses and student portal use sample or browser-only data (Phase 2).
- Several pages are over 900 lines: Grep, then read only the range.
- `.env` is tracked in git: public values only.

## Conventions

- Import alias `@/` = `src/`.
- All HTTP goes through `apiRequest` in `src/services/apiClient.js`; add calls to the matching file in `src/services/`, not in components.
- UI: reuse `src/components/ui/`. Caching helpers: `src/lib/queryClient.js`.
- New admin page: lazy route in `src/App.jsx` wrapped in `G('<module>', ...)`, menu entry in `components/layout/Sidebar.jsx`.
- Roles and modules: `src/services/roles.js` and `hooks/usePermissions.js` must match the API.

## Commands

```bash
npm run dev                     # port 5173, proxies /api to VITE_API_BASE_URL (default 3004)
npx eslint <changed files>      # repo has old errors; add none
npm run build
```

## Working rules

Smallest complete change; no unrelated refactors or new dependencies; run the smallest relevant check and report honestly. Then follow "definition of done" in `../AGENTS.md`.
