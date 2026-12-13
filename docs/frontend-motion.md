# Frontend motion

CSS-only motion system in src/styles/motion.css. Opt-in classes for actionable controls, cards, navigation, field focus, short entrance sequences and dialog/drawer opening. No dependencies, API changes, counter simulation or layout redesign. Actual KPI values remain untouched. Hover motion limited to fine-pointer devices; reduced-motion preferences are honored. No scroll listeners or artificial loading delays.

Local QA: npm run typecheck; npm run check:contract; npm run test:contract; npm run build. Check keyboard focus, touch, reduced motion, disabled states, mobile nav, modal and questionnaire submission states. Backend-dependent views still require backend integration. No local browser or build tests were performed by the connector.
