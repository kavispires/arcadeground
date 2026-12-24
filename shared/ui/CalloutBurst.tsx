import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';

// Jagged comic-burst outline, stretched behind the text.
const BURST_POINTS =
  '0,50 7,30 2,10 20,18 28,0 40,14 52,2 60,16 74,0 80,18 98,8 92,30 100,50 92,70 98,92 80,82 74,100 60,84 52,98 40,86 28,100 20,82 2,90 7,70';

/**
 * Comic-burst splash that pops, holds and fades (`.callout-burst` in theme.css). Position it with
 * `className` (or `style`); it tilts toward `side`. An optional `icon` sits before the text. An ancestor with `data-paused="true"` freezes it.
 */
export function CalloutBurst({
  text,
  side,
  color,
  className,
  textClassName = 'text-[14px]',
  icon,
  style,
  onDone,
}: {
  text: string;
  side: 'left' | 'right';
  color: string;
  className?: string;
  textClassName?: string;
  icon?: ReactNode;
  style?: CSSProperties;
  onDone: () => void;
}) {
  return (
    <div
      role="status"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
      data-side={side}
      className={clsx('callout-burst absolute', className)}
      style={style}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute top-[-7px] left-[-6px] overflow-visible"
        style={{ width: 'calc(100% + 12px)', height: 'calc(100% + 14px)' }}
        aria-hidden="true"
      >
        <polygon
          points={BURST_POINTS}
          fill={color}
          stroke="#1a1022"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={clsx(
          'font-display relative flex items-center gap-[0.3em] px-[10px] py-[5px] leading-none font-black whitespace-nowrap text-white italic [-webkit-text-stroke:3px_#1a1022] [paint-order:stroke_fill]',
          textClassName,
        )}
      >
        {icon}
        {text.endsWith('!') ? text : `${text}!`}
      </span>
    </div>
  );
}
