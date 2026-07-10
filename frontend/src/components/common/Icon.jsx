// Lightweight inline SVG icon set (no external icon package needed)
const paths = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  expenses: 'M4 4h16v2H4V4zm2 4h12v12H6V8zm2 2v8h8v-8H8zm2 2h4v2h-4v-2z',
  budgets: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 5v5.59l3.71 3.7-1.42 1.42L11 13V7h2z',
  recurring: 'M17.65 6.35A7.958 7.958 0 0012 4a8 8 0 108 8h-2a6 6 0 11-1.76-4.24L13 11h7V4l-2.35 2.35z',
  reports: 'M5 3h14a1 1 0 011 1v16a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1zm2 12h2v4H7v-4zm4-6h2v10h-2V9zm4 3h2v7h-2v-7z',
  profile: 'M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z',
  admin: 'M12 2l8 4v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6l8-4zm0 2.2L6 6.9v5.1c0 3.9 2.5 6.7 6 7.8 3.5-1.1 6-3.9 6-7.8V6.9l-6-2.7z',
  users: 'M16 11a4 4 0 10-4-4 4 4 0 004 4zM8 12a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm0 2c-2.67 0-8 1.34-8 4v2h9.5a5.5 5.5 0 01-.5-2.5c0-1.42.66-2.65 1.5-3.5A13.6 13.6 0 008 14zm8 0c-2.7 0-8 1.34-8 4v2h16v-2c0-2.66-5.3-4-8-4z',
  logout: 'M16 13v-2H7V8l-5 4 5 4v-3h9zm3-10H12v2h7v14h-7v2h7a2 2 0 002-2V5a2 2 0 00-2-2z',
  menu: 'M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z',
  close: 'M18.3 5.71L12 12.01l-6.3-6.3-1.41 1.41L10.59 13.4l-6.3 6.3 1.41 1.41 6.3-6.3 6.3 6.3 1.41-1.41-6.3-6.3 6.3-6.3z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5z',
  search: 'M15.5 14h-.79l-.28-.27a6.5 6.5 0 10-.7.7l.27.28v.79l5 5L20.49 19l-5-5zm-6 0a4.5 4.5 0 110-9 4.5 4.5 0 010 9z',
  bell: 'M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6v-5a6 6 0 10-12 0v5l-2 2v1h16v-1l-2-2z',
  trash: 'M6 7h12l-1 14H7L6 7zm3-4h6l1 2h4v2H2V5h4l1-2zm1 6v9h2v-9H10zm4 0v9h2v-9h-2z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z',
  download: 'M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z',
  filter: 'M4 4h16v2l-6 7v6l-4 2v-8L4 6V4z',
  check: 'M9 16.2l-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5z',
  chevronDown: 'M7 10l5 5 5-5z',
  refresh: 'M17.65 6.35A7.958 7.958 0 0012 4a8 8 0 108 8h-2a6 6 0 11-1.76-4.24L13 11h7V4l-2.35 2.35z',
  alert: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  category: 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z',
  loans: 'M12 1a11 11 0 100 22 11 11 0 000-22zm.5 16.5h-1v-1.05a3 3 0 01-2.4-2.95h1.5a1.5 1.5 0 001.5 1.5h.9a1.35 1.35 0 00.15-2.69l-2.1-.42a2.85 2.85 0 01.45-5.64V5h1v1.05a3 3 0 012.4 2.95h-1.5a1.5 1.5 0 00-1.5-1.5h-.9a1.35 1.35 0 00-.15 2.69l2.1.42a2.85 2.85 0 01-.45 5.64z',
};

export default function Icon({ name, size = 18, className = '' }) {
  const d = paths[name];
  if (!d) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
