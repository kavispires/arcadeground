/** Keyboard keycaps and Xbox button badges for controls tables. */
export function Keycap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-h-5 min-w-5 items-center justify-center rounded border border-b-2 border-white/30 bg-white/10 px-1 font-mono text-[11px] leading-none text-white">
      {children}
    </kbd>
  );
}

export function XboxButton({ children }: { children: string }) {
  return (
    <span className="inline-flex size-7 items-center justify-center rounded-full border border-cyan-300/50 bg-cyan-300/10 text-[10px] leading-none font-bold text-cyan-100">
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
