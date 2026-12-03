/** Иконките от макета (линии 1.6, currentColor). Размерът идва от класа (size-icon, size-icon-sm, size-icon-xs). */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P): P => ({
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className: "size-icon-sm flex-none",
  ...p,
});

export const ArrowIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const SearchIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.8-3.8" />
  </svg>
);
export const HeartIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <path d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.6 12 20 12 20z" />
  </svg>
);
export const CubeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
    <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
  </svg>
);
export const UploadIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" />
  </svg>
);
export const PinIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg {...base({ className: "size-icon-xs flex-none", strokeWidth: 2, ...p })}>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);
export const ChevronIcon = (p: P) => (
  <svg {...base({ className: "size-icon-xs flex-none", ...p })}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const MenuIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <path d="M4 8h16M4 16h16" />
  </svg>
);
export const CloseIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const PhoneIcon = (p: P) => (
  <svg {...base({ className: "size-icon flex-none", ...p })}>
    <path d="M6.5 3.5h3l1.5 4-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />
  </svg>
);
