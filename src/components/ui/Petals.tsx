const PETALS = [
  { x: 86, s: 9, d: 16, delay: 0 },
  { x: 74, s: 7, d: 20, delay: 5 },
  { x: 96, s: 8, d: 18, delay: 9 },
  { x: 54, s: 6, d: 22, delay: 3 },
  { x: 42, s: 7, d: 19, delay: 12 },
  { x: 66, s: 8, d: 21, delay: 7 },
];

export function Petals() {
  return (
    <div aria-hidden className="fixed inset-0 z-[5] pointer-events-none overflow-hidden">
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={{
            left: `${p.x}%`,
            width: p.s,
            height: p.s,
            animationDuration: `${p.d}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
