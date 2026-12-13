# BriefReady theme

Light/dark toggle on marketing, login, workspace sidebar/mobile header and client questionnaire. Defaults to OS preference until manually changed; persists the selection in localStorage and syncs across tabs. An inline fixed pre-paint script sets the theme before React hydration; no credentials or user data are included. Theme tokens and compatibility overrides live in src/styles/theme.css. Existing motion is retained; reduced-motion setting is respected. Printed briefs remain light.

QA required: typecheck, contract tests, build, visual review in both themes (including dialogs, verdict badges, marketing illustration, mobile nav, public form, error/empty states), reload and cross-tab persistence, OS changes, no JS or blocked storage, and print preview. No runtime or contrast audit has been performed by the connector.
