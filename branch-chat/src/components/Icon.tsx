export type IconName =
  | 'plus'
  | 'search'
  | 'branch'
  | 'arrow'
  | 'chevron'
  | 'close'
  | 'chat'
  | 'settings'
  | 'spark'
  | 'copy'
  | 'panel'
  | 'check'
  | 'moon'
  | 'sun'

const ICON_PATHS: Record<IconName, string> = {
  plus: 'M12 5v14M5 12h14',
  search: 'm21 21-5-5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',
  branch: 'M6 3v12a5 5 0 0 0 5 5h7M6 9h7a5 5 0 0 0 5-5M15 17l3 3-3 3M15 1l3 3-3 3',
  arrow: 'M12 19V5m-6 6 6-6 6 6',
  chevron: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12M6 18 18 6',
  chat: 'M21 11a8 8 0 0 1-8 8H7l-5 3 1-7a8 8 0 1 1 18-4Z',
  settings: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  spark: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  copy: 'M9 9h12v12H9zM15 5V2H2v13h3',
  panel: 'M3 4h18v16H3zM9 4v16',
  check: 'm5 12 4 4L19 6',
  moon: 'M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
}

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg
      className={`h-4 w-4 shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
