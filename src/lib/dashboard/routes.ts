// Route targets used by the dashboard. Pages behind these paths belong to other workstreams.
export const DASHBOARD_PATH = '/dashboard';
// Fixed same-origin path, so there is no open-redirect surface.
export const LOGIN_PATH = `/login?next=${encodeURIComponent(DASHBOARD_PATH)}`;
export const jobHref = (id: string): string => `/jobs/${encodeURIComponent(id)}`;
