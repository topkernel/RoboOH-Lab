/**
 * The workbench's icons: a few strokes each, drawn here so that the set keeps one line weight
 * and no icon library is shipped for them.
 */

import type { ReactNode } from 'react'

function Icon({ children, size = 16, className }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const Chevron = ({ open }: { open: boolean }) => (
  <Icon size={12} className={`chevron${open ? ' is-open' : ''}`}>
    <path d="M9 6l6 6-6 6" />
  </Icon>
)

export const Play = () => <Icon size={14} children={<path d="M7.5 5l11.5 7-11.5 7z" fill="currentColor" stroke="none" />} />

export const Next = () => (
  <Icon size={14}>
    <path d="M5.5 5.5l9.5 6.5-9.5 6.5z" fill="currentColor" stroke="none" />
    <path d="M18.5 5.5v13" strokeWidth={2.25} />
  </Icon>
)

export const Pause = () => (
  <Icon size={14}>
    <path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth={2.5} />
  </Icon>
)

export const Reset = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
    <path d="M3.5 4.5V9H8" />
  </Icon>
)

export const Push = () => (
  <Icon size={14}>
    <path d="M3.5 8h10.5a3 3 0 1 0-3-3M3.5 12.5h15a3 3 0 1 1-3 3M3.5 17h6.5" />
  </Icon>
)

export const Monitor = () => (
  <Icon size={20}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Icon>
)

export const Eye = () => (
  <Icon size={20}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.75" />
  </Icon>
)

export const Branch = () => (
  <Icon size={20}>
    <path d="M6 15.5V3M18 8.5a9 9 0 0 1-9 9" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
  </Icon>
)

export const File = () => (
  <Icon size={20}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </Icon>
)

/** A file with an arrow going up into it: a model of one's own, brought in. */
export const FileUp = () => (
  <Icon size={16}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M12 17v-6M9.5 13.5 12 11l2.5 2.5" />
  </Icon>
)

export const Keyboard = () => (
  <Icon size={20}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path d="M6.5 10h.01M10.25 10h.01M14 10h.01M17.75 10h.01M6.5 13.5h.01M17.75 13.5h.01M9.5 13.5h5.25" strokeWidth={2.25} />
  </Icon>
)

export const PanelLeft = () => (
  <Icon size={16}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M10 4v16" />
  </Icon>
)

export const Sparkles = () => (
  <Icon size={16}>
    <path d="M11 3.5l1.9 4.9 4.9 1.9-4.9 1.9L11 17.1l-1.9-4.9-4.9-1.9 4.9-1.9z" />
    <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
  </Icon>
)

export const Maximize = () => (
  <Icon size={16}>
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
  </Icon>
)

export const Close = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
)

export const Check = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)

export const Alert = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M12 4l9 15.5H3zM12 10v4.5M12 17.5v.01" />
  </Icon>
)

export const Send = () => (
  <Icon size={16}>
    <path d="M12 19V6M6 11.5l6-6 6 6" />
  </Icon>
)

export const Pencil = () => (
  <Icon size={13}>
    <path d="M4 20l4.5-1L19 8.5a2.1 2.1 0 0 0-3-3L5.5 16z" />
  </Icon>
)

export const Wrench = () => (
  <Icon size={13}>
    <path d="M14.5 6.5a4 4 0 0 0-5.4 4.9L4 16.5V20h3.5l5.1-5.1a4 4 0 0 0 4.9-5.4l-2.8 2.8-2.6-2.6z" />
  </Icon>
)

export const Thought = () => (
  <Icon size={13}>
    <path d="M4 5h16v11H9l-5 4z" />
  </Icon>
)

export const Book = () => (
  <Icon size={13}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 5.5v16M8.5 7.5h7.5" />
  </Icon>
)

export const Bolt = () => (
  <Icon size={13}>
    <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
  </Icon>
)

export const Robot = () => (
  <Icon size={13}>
    <rect x="4.5" y="8.5" width="15" height="10.5" rx="2" />
    <path d="M12 8.5V6M9.5 15.5h5" />
    <circle cx="9" cy="12.5" r="0.6" fill="currentColor" />
    <circle cx="15" cy="12.5" r="0.6" fill="currentColor" />
    <circle cx="12" cy="4.5" r="1.5" />
  </Icon>
)

export const Layers = () => (
  <Icon size={13}>
    <path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8zM3.5 13l8.5 4.5 8.5-4.5M3.5 17l8.5 4.5 8.5-4.5" />
  </Icon>
)

export const Cube = () => (
  <Icon size={13}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5" />
  </Icon>
)

export const Stack = () => (
  <Icon size={13}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M4 10h16" />
  </Icon>
)
