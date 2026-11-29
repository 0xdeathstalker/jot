import { cn } from "@/lib/utils"

// The app icon (app/public/favicon.svg), in the theme's colours rather than fixed black and white.
// Size it with `className` (e.g. `size-6`).
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={cn("shrink-0", className)}>
      <rect width="512" height="512" rx="104" className="fill-foreground" />
      <path
        d="M222 140 H322 M322 140 V288 Q322 380 232 380 Q172 380 150 330"
        fill="none"
        strokeWidth="68"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-background"
      />
    </svg>
  )
}
