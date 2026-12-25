const Icon = ({ size = 16, className = '', children }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    {children}
  </svg>
);

export const AnimatedIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
    <g className="origin-center transform-view motion-safe:animate-spin motion-safe:[animation-duration:3s]">
      <path d="M12 3a9 9 0 1 1-9 9" />
      <circle cx="3" cy="12" r="2" fill="currentColor" stroke="none" />
    </g>
  </Icon>
);

export const StillIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
    <path className="motion-safe:animate-pulse" d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" />
  </Icon>
);