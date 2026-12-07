import ICONS, { type IconName } from "./paths";

/** Ikon orisinal MNB. Warna mengikuti `currentColor`; bidang aksen memakai isi tipis. */
export function Icon({ name, size = 20, className, title, strokeWidth = 1.6 }: { name: IconName; size?: number; className?: string; title?: string; strokeWidth?: number }) {
  const shapes = ICONS[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      {shapes.map((s, i) =>
        s[0] === "p" ? (
          <path key={i} d={s[1]} />
        ) : s[0] === "a" ? (
          <path key={i} d={s[1]} fill="currentColor" fillOpacity={0.22} stroke="none" />
        ) : s[0] === "c" ? (
          <circle key={i} cx={s[1]} cy={s[2]} r={s[3]} />
        ) : (
          <circle key={i} cx={s[1]} cy={s[2]} r={1.1} fill="currentColor" stroke="none" />
        ),
      )}
    </svg>
  );
}
export type { IconName };
