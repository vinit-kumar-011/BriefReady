# Frontend integration candidate

Baseline: main d5ceff7fc177547ca629b10c6787e95b1921f808. Selective integration only; no branch merge.
- Sneha: login/signup visual design from html/login.html, css/login.css and js/login.js; ported to React and shared Tailwind v4 tokens, not copied as global CSS.
- Aastha: public questionnaire layout and reusable UI, with enhanced typed API form from integration/briefready-team.
- Authentication browser/server helpers and callback from integration/briefready-team. Email is the identity; password confirmation is client-side; remember-me and password reset are intentionally omitted rather than presenting fake controls.
- Dashboard and jobs retain existing AppShell with a sign-out control. Proxy guards those UI paths; it does not authorize API mutations. Public questionnaire is not behind auth.
- No backend service, database, compiler, dependency, lockfile or contract changes. Questionnaire GET/POST and job APIs require the subsequent backend integration. Do not deploy as fully functional until that integration and live testing pass.

## Required verification
Run npm ci, npm run typecheck, npm run check:contract, npm run test:contract and npm run build. Configure test Supabase public variables, allowed callback URL and email confirmation. Verify login, signup, mismatched passwords, callback success/failure, direct unauthorized dashboard/jobs navigation, session persistence and sign-out. Verify landing and dashboard layout across viewport sizes. Once backend is integrated, test public link loading, fixed server-provided choice/text/conditional text questions, invalid/revoked/submitted links, rate limiting, ambiguous submissions and review in the workspace. Check no private scope or tokens leak. No live tests were run by the connector.
