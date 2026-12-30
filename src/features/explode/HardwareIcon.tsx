import type { HardwareItem, HardwareType } from "@/lib/contracts";

const STEEL = "#c3c8cb";
const LINE = "#23262a";

/** Side view in the true proportions of the box label: a confirmat looks thicker than a nail because it is. */
export function HardwareIcon({ item }: { item: Pick<HardwareItem, "type" | "diameter" | "length"> }) {
  return (
    <svg viewBox="0 0 64 28" className="h-7 w-16 shrink-0" fill={STEEL} stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      {FITTINGS[item.type] ?? <Screw type={item.type} diameter={item.diameter} length={item.length} />}
    </svg>
  );
}

function Screw({ type, diameter, length }: Pick<HardwareItem, "type" | "diameter" | "length">) {
  const k = Math.min(1.15, 56 / Math.max(length, 1));
  const w = Math.max(9, length * k);
  const r = Math.min(7, Math.max(0.9, (diameter * k) / 2));
  const head = type === "back-nail" ? r * 2.4 : Math.min(11, r * 1.9);
  const x = (64 - w) / 2;
  const [neck, tip] = [x + Math.min(4, w * 0.2), x + w];
  const turns = type === "back-nail" ? 0 : Math.max(3, Math.round((w - 8) / 4));
  const step = (tip - 4 - neck - 2) / Math.max(1, turns);
  return (
    <>
      <path d={`M${neck} ${14 - r}H${tip - Math.min(5, w * 0.25)}L${tip} 14L${tip - Math.min(5, w * 0.25)} ${14 + r}H${neck}Z`} />
      {type === "back-nail" ? <path d={`M${x} ${14 - head}V${14 + head}`} strokeWidth="2.4" /> : <path d={`M${x} ${14 - head}L${neck} ${14 - r}V${14 + r}L${x} ${14 + head}Z`} />}
      {Array.from({ length: turns }, (_, i) => (
        <path key={i} d={`M${neck + 2 + i * step} ${14 + r + 0.8}l${Math.min(2.4, step * 0.7)} ${-2 * r - 1.6}`} strokeWidth="1" />
      ))}
    </>
  );
}

const FITTINGS: Partial<Record<HardwareType, React.ReactNode>> = {
  dowel: (
    <g fill="#d9b17c">
      <rect x="12" y="8.5" width="40" height="11" rx="2.5" />
      <path d="M16 11.5h32M16 14h32M16 16.500h32" strokeWidth=".8" />
    </g>
  ),
  cam: (
    <>
      <path d="M27 11.500H54v5H27z" />
      <path d="M54 9.500h4v9h-4z" />
      <circle cx="17" cy="14" r="10" />
      <path d="M17 9v10M12 14h10" strokeWidth="2" />
    </>
  ),
  "shelf-pin": (
    <>
      <path d="M16 11h16v6H16z" />
      <path d="M32 7h3.500v14H32z" />
      <path d="M35.5 11H46a3 3 0 0 1 0 6H35.500z" />
    </>
  ),
  hinge: (
    <>
      <circle cx="16" cy="14" r="10.5" />
      <circle cx="16" cy="14" r="6.5" fill="#fff" />
      <path d="M24 9h10l4 2h20v6H38l-4 2H24z" />
      <circle cx="45" cy="14" r="1.5" fill="#fff" />
      <circle cx="53" cy="14" r="1.5" fill="#fff" />
    </>
  ),
  "slide-pair": (
    <>
      <path d="M4 4.500h56v7H4zM4 16.500h56v7H4z" />
      <path d="M10 8h38M10 20h38" strokeWidth="1.6" stroke="#6b7176" />
    </>
  ),
  handle: <path d="M6 6h52v5H52v10h-5V11H17v10h-5V11H6z" />,
  "rail-holder": (
    <>
      <circle cx="32" cy="14" r="11.5" />
      <circle cx="32" cy="14" r="6.5" fill="#fff" />
      <circle cx="32" cy="5" r="1" fill="#fff" />
      <circle cx="32" cy="23" r="1" fill="#fff" />
    </>
  ),
  leg: <path d="M20 3h24v4H20zM26 7h12v14H26zM23 21h18v4H23z" />,
  "wall-bracket": (
    <>
      <path d="M18 3h5v17h23v5H18z" />
      <path d="M18 9h5M36 20v5" strokeWidth="1" />
    </>
  ),
  "plinth-clip": <path d="M14 8h8v4h14V8h14v12H36v-4H22v4h-8z" />,
};
