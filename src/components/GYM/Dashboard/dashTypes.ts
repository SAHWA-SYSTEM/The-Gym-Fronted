// Contratos de las piezas compartidas de los Dashboards GYM.
export type DashLevel = 'danger' | 'warning' | 'info';
export type DashTone = 'accent' | 'brand' | 'success' | 'warning' | 'danger';

export interface DashAlert<T = string> {
  title: string;
  subtitle: string;
  level: DashLevel;
  /** Destino que el Dashboard traduce a una ruta de su rol. */
  target: T;
}

export interface DashActivity {
  initials: string;
  name: string;
  text: string;
  time: string;
  type: 'payment' | 'access' | 'warning';
}

export interface DashQuickAction {
  label: string;
  description: string;
  icon: string;
  /** Ruta del rol o, si existe `modal`, el modal que abre. */
  route?: string;
  modal?: string;
}

export interface DashInfoRow {
  label: string;
  value: string;
  mono?: boolean;
}

/** Trazos SVG (24x24) usados en los Dashboards. */
export const DASH_ICONS = {
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  building: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5',
  money: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  alert: 'M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
  face: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0',
  qr: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h3v2h-3zM18 13h2v2h-2zM13 17h2v3h-2zM17 17h3v3h-3z',
  calendarAdd: 'M19 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2ZM8 2v4M16 2v4M3 9h18M12 12v5M9.5 14.5h5',
  calendar: 'M19 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2ZM8 2v4M16 2v4M3 9h18M8 13h3v3H8z',
  list: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 5v14M5 12h14',
  clientAdd: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6',
  staff: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  mail: 'M4 4h16v16H4zM4 7l8 6 8-6',
  promo: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01',
  cash: 'M4 4h16v16H4zM8 8h8M8 12h3M8 16h3M14 12h2M14 16h2',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M21 21l-5-5',
} as const;
