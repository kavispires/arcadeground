import clsx from 'clsx';
import type { ReactNode } from 'react';
import { type ControlScheme, useControls } from '../controls';

/**
 * Controller glyphs for every game: keyboard keycaps, Xbox buttons drawn like the real pad (coloured face
 * letters on black, bumper/trigger pills, Menu/View icons, stick and D-pad) and on-screen touch buttons.
 * Name a button anywhere in the UI through these components, never as a bare letter in a sentence.
 */
export function Keycap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-h-5 min-w-5 items-center justify-center rounded border border-b-2 border-white/30 bg-white/10 px-1 font-mono text-[11px] leading-none text-white">
      {children}
    </kbd>
  );
}

/** Xbox face-button letter colours (also for games that draw their own A / B / X / Y). */
export const FACE_COLORS: Record<string, string> = { A: '#7fd858', B: '#ff5a5f', X: '#4ea1ff', Y: '#ffd23f' };

function XboxShell({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      role="img"
      aria-label={`Xbox ${label}`}
      title={`Xbox ${label}`}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center border border-white/25 bg-[#17171b] leading-none font-black text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.6)]',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** One Xbox control: `A` `B` `X` `Y`, `LB` `RB` `LT` `RT`, `Menu` (or `Start`), `View`, `LS`, `RS`, `D-pad`. */
export function XboxButton({ children }: { children: string }) {
  const name = children === 'Start' ? 'Menu' : children;
  const face = FACE_COLORS[name];
  if (face)
    return (
      <XboxShell label={name} className="size-6 rounded-full text-[12px]">
        <span aria-hidden="true" style={{ color: face }}>
          {name}
        </span>
      </XboxShell>
    );
  if (name === 'LB' || name === 'RB')
    return (
      <XboxShell label={name} className="h-5 rounded-t-md rounded-b-sm px-1.5 text-[10px]">
        <span aria-hidden="true">{name}</span>
      </XboxShell>
    );
  if (name === 'LT' || name === 'RT')
    return (
      <XboxShell label={name} className="h-6 rounded-t-xl rounded-b-sm px-1.5 text-[10px]">
        <span aria-hidden="true">{name}</span>
      </XboxShell>
    );
  if (name === 'Menu' || name === 'View')
    return (
      <XboxShell label={name} className="size-6 rounded-full">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
          {name === 'Menu' ? (
            <path d="M2 3h8M2 6h8M2 9h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          ) : (
            <path d="M2 2.5h5v5H2zM5 4.5h5v5H5z" fill="none" stroke="currentColor" strokeWidth="1.2" />
          )}
        </svg>
      </XboxShell>
    );
  if (name === 'LS' || name === 'RS')
    return (
      <XboxShell
        label={name === 'LS' ? 'left stick' : 'right stick'}
        className="size-6 rounded-full text-[9px]"
      >
        <span
          aria-hidden="true"
          className="flex size-4 items-center justify-center rounded-full border border-white/40"
        >
          {name[0]}
        </span>
      </XboxShell>
    );
  if (name === 'D-pad')
    return (
      <XboxShell label="D-pad" className="size-6 rounded-md">
        <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true">
          <path d="M4.5 1h3v3.5H11v3H7.5V11h-3V7.5H1v-3h3.5z" fill="currentColor" />
        </svg>
      </XboxShell>
    );
  return (
    <XboxShell label={name} className="h-6 min-w-6 rounded-full px-1.5 text-[10px]">
      <span aria-hidden="true">{name}</span>
    </XboxShell>
  );
}

/** An on-screen touch button, labelled as it is on the game's touch controls. */
export function TouchButton({ children }: { children: string }) {
  return (
    <span className="inline-flex min-h-6 min-w-6 items-center justify-center rounded-lg border border-white/30 bg-white/15 px-1.5 text-[10px] leading-none font-black text-white">
      {children}
    </span>
  );
}

export function Keys({ keys, separator }: { keys: readonly string[]; separator?: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {keys.map((key, index) => (
        <span key={key} className="inline-flex items-center gap-1">
          {index > 0 && separator && <span className="text-white/50">{separator}</span>}
          <Keycap>{key}</Keycap>
        </span>
      ))}
    </span>
  );
}

const BADGES: Record<ControlScheme, typeof Keycap> = {
  keyboard: Keycap,
  xbox: XboxButton,
  touch: TouchButton,
};

/** One binding drawn the way the scheme shows it: keycap, Xbox button or touch button. */
export function ControlBadge({ scheme, children }: { scheme: ControlScheme; children: string }) {
  const Badge = BADGES[scheme];
  return <Badge>{children}</Badge>;
}

/** Alternatives for one action (e.g. `O / Space`), as the scheme's badges. */
export function Bindings({
  scheme,
  bindings,
  separator = '/',
}: {
  scheme: ControlScheme;
  bindings: readonly string[];
  separator?: string;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {bindings.map((binding, index) => (
        <span key={binding} className="inline-flex items-center gap-1">
          {index > 0 && <span className="text-white/50">{separator}</span>}
          <ControlBadge scheme={scheme}>{binding}</ControlBadge>
        </span>
      ))}
    </span>
  );
}

/** What each scheme presses for one action; an empty list hides the action for that scheme. */
export type Binding = Record<ControlScheme, readonly string[]>;

export interface ControlRow {
  label: string;
  binding: Binding;
}

/** The movement row: WASD and arrows, the Xbox D-pad and left stick, or the game's on-screen pad. */
function MoveBindings({ scheme, touchLabel }: { scheme: ControlScheme; touchLabel: string }) {
  if (scheme === 'keyboard')
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <Keys keys={['W', 'A', 'S', 'D']} />
        <span className="text-white/50">/</span>
        <Keys keys={['↑', '←', '↓', '→']} />
      </span>
    );
  if (scheme === 'xbox') return <Bindings scheme="xbox" bindings={['D-pad', 'LS']} />;
  return <TouchButton>{touchLabel}</TouchButton>;
}

/**
 * The selected controller's bindings as a table (pause screens, How to play). Every game passes its own
 * translated labels and rows; the look and the movement row are shared.
 */
export function ControlsTable({
  headings,
  move,
  rows,
}: {
  headings: { action: string; scheme: Record<ControlScheme, string> };
  move: { label: string; touch: string };
  rows: readonly ControlRow[];
}) {
  const scheme = useControls();
  return (
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="text-white/50">
          <th className="pb-1 font-normal">{headings.action}</th>
          <th className="pb-1 font-normal">{headings.scheme[scheme]}</th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-t border-white/10">
          <td className="py-1 pr-2 text-white/70">{move.label}</td>
          <td className="py-1">
            <MoveBindings scheme={scheme} touchLabel={move.touch} />
          </td>
        </tr>
        {rows
          .filter((row) => row.binding[scheme].length > 0)
          .map((row) => (
            <tr key={row.label} className="border-t border-white/10">
              <td className="py-1 pr-2 text-white/70">{row.label}</td>
              <td className="py-1">
                <Bindings scheme={scheme} bindings={row.binding[scheme]} />
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}

/** A one-line summary for title screens: each action's first binding as a glyph, then its label. */
export function ControlsLine({
  move,
  rows,
  className,
}: {
  move: { label: string; touch: string };
  rows: readonly ControlRow[];
  className?: string;
}) {
  const scheme = useControls();
  const items: ReactNode[] = [
    <span key="move" className="inline-flex items-center gap-1">
      {scheme === 'keyboard' ? (
        <Keys keys={['↑', '←', '↓', '→']} />
      ) : (
        <MoveBindings scheme={scheme} touchLabel={move.touch} />
      )}
      {move.label}
    </span>,
    ...rows
      .filter((row) => row.binding[scheme].length > 0)
      .map((row) => (
        <span key={row.label} className="inline-flex items-center gap-1">
          <ControlBadge scheme={scheme}>{row.binding[scheme][0]}</ControlBadge>
          {row.label}
        </span>
      )),
  ];
  return (
    <p className={clsx('flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs', className)}>
      {items}
    </p>
  );
}

/** "Press this to do that": the scheme's first binding for an action as a glyph, then the text. */
export function ButtonPrompt({ binding, children }: { binding: Binding; children: ReactNode }) {
  const scheme = useControls();
  const first = binding[scheme][0];
  return (
    <span className="inline-flex items-center gap-1.5">
      {first && <ControlBadge scheme={scheme}>{first}</ControlBadge>}
      <span>{children}</span>
    </span>
  );
}
