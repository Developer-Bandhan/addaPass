const INDIA_MS = 5.5 * 3_600_000;

/** A wall clock with Indian time. It moves, so a screenshot of the ticket is easy to see. */
export function RoundClock({ now }: { now: number }) {
  const seconds = Math.floor((now + INDIA_MS) / 1000) % 86_400;
  const hand = (degrees: number) => ({ transform: `rotate(${degrees}deg)`, transformOrigin: "100px 100px" });

  return (
    <svg viewBox="0 0 200 200" className="h-44 w-44 short:h-36 short:w-36" role="img" aria-label="Clock with the time now">
      <circle cx="100" cy="100" r="94" fill="none" stroke="#16a34a" strokeWidth="8" />
      <circle cx="100" cy="100" r="83" fill="#f0fdf4" />

      {Array.from({ length: 60 }, (_, i) => (
        <line
          key={i}
          x1="100"
          x2="100"
          y1="21"
          y2={i % 5 === 0 ? 29 : 24}
          stroke={i % 5 === 0 ? "#14532d" : "#86a893"}
          strokeWidth={i % 5 === 0 ? 2.5 : 1.2}
          strokeLinecap="round"
          transform={`rotate(${i * 6} 100 100)`}
        />
      ))}
      <g fill="#14532d" fontSize="17" fontWeight="700" textAnchor="middle">
        <text x="100" y="49">12</text>
        <text x="157" y="106">3</text>
        <text x="100" y="164">6</text>
        <text x="43" y="106">9</text>
      </g>

      <g strokeLinecap="round">
        <line x1="100" y1="106" x2="100" y2="62" stroke="#1c1917" strokeWidth="7" style={hand(seconds / 120)} />
        <line x1="100" y1="108" x2="100" y2="42" stroke="#1c1917" strokeWidth="4.5" style={hand(seconds / 10)} />
        <line
          x1="100"
          y1="116"
          x2="100"
          y2="32"
          stroke="#ea580c"
          strokeWidth="2.5"
          className="transition-transform duration-200 ease-out"
          style={hand(seconds * 6)}
        />
      </g>
      <circle cx="100" cy="100" r="6" fill="#ea580c" />
      <circle cx="100" cy="100" r="2" fill="#fff" />
    </svg>
  );
}
