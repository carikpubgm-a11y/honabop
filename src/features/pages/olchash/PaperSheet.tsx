import { SIDE_CLEARANCE_MM, WALL_FIT_GAP_MM } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { BLUE } from "./Dim";
import { FRONT, FrontView, TOP, TopView } from "./drawings";
import { beam, NICHE, rightWall } from "./room";

const text = t.pages.olchash.paper;
const INK = "#17191c";
const SOFT = "#5a5e63";

/**
 * The A4 sheet people take to the room. One unit is one millimetre of paper, so
 * the preview on the page and the print are the same drawing. Works in black and white.
 */
export function PaperSheet({ className }: { className?: string }) {
  // Blanks stand at the ends of the lines they belong to.
  const front = { x: 15, y: 62, width: 96 };
  const scale = front.width / FRONT.width;
  const frontHeight = FRONT.height * scale;
  const px = (x: number) => front.x + (x - FRONT.x) * scale;
  const py = (y: number) => front.y + (-y - FRONT.y) * scale;
  const blanks = { x: 122, w: 32 };
  const top = { x: 15, y: 201, width: 96 };
  const topScale = top.width / TOP.width;
  const grid = { x: 122, y: 206, w: 70, h: 50 };
  const edge = rightWall(NICHE.widthsAt[1]);
  return (
    <svg viewBox="0 0 210 297" role="img" aria-label={text.title} className={className} fill={INK} fontSize="3.7">
      <rect width="210" height="297" fill="#ffffff" />
      <text x="15" y="24" className="display" fontSize="13">
        {text.title}
      </text>
      <text x="195" y="24" textAnchor="end" className="display" fontSize="8">
        {text.brand}
      </text>
      <text x="15" y="32">
        {text.unit}
      </text>
      {[
        { label: text.who, x: 15, w: 72 },
        { label: text.date, x: 93, w: 34 },
        { label: text.room, x: 133, w: 62 },
      ].map(({ label, x, w }) => (
        <g key={label}>
          <text x={x} y="43" fill={SOFT} fontSize="3.4">
            {label}
          </text>
          <path d={`M${x} 53H${x + w}`} stroke={INK} strokeWidth="0.3" />
        </g>
      ))}

      <svg x={front.x} y={front.y} width={front.width} height={frontHeight} viewBox={`${FRONT.x} ${FRONT.y} ${FRONT.width} ${FRONT.height}`}>
        <FrontView />
      </svg>
      {/* Three widths, each with its blank to the right at the same height. */}
      {NICHE.widthsAt.toReversed().map((at, i) => (
        <g key={at}>
          <Line x1={px(0)} y1={py(at)} x2={px(rightWall(at))} y2={py(at)} />
          <path d={`M${px(rightWall(at)) + 1.5} ${py(at)}H${blanks.x - 1.5}`} stroke={BLUE} strokeWidth="0.25" strokeDasharray="1 1" />
          <Blank x={blanks.x} y={py(at) - 6} w={blanks.w} label={`${text.width}, ${text.widthAt[i]}`} />
        </g>
      ))}
      <Least of={text.width} x={163} y={py(NICHE.widthsAt[1]) - 6} />
      {/* Three heights, their blanks under the drawing. */}
      {NICHE.heightsAt.map((at, i) => (
        <g key={at}>
          <Line x1={px(at)} y1={py(0)} x2={px(at)} y2={py(beam(at))} />
          <Blank x={15 + i * 33} y={front.y + frontHeight + 7} w={30} label={`${text.height}, ${text.heightAt[i]}`} />
        </g>
      ))}
      <Least of={text.height} x={blanks.x} y={front.y + frontHeight + 7} />

      <svg x={top.x} y={top.y} width={top.width} height={860 * topScale} viewBox={`${TOP.x} ${TOP.y} ${TOP.width} 860`}>
        <TopView cabinet={false} />
      </svg>
      <Line x1={top.x + (300 - TOP.x) * topScale} y1={top.y + (0 - TOP.y) * topScale} x2={top.x + (300 - TOP.x) * topScale} y2={top.y + (NICHE.depth - TOP.y) * topScale} />
      <Blank x={top.x + (420 - TOP.x) * topScale} y={top.y + (330 - TOP.y) * topScale - 5} w={32} label={text.depth} />
      <text x={top.x + (edge / 2 - TOP.x) * topScale} y={top.y + 860 * topScale + 3.5} textAnchor="middle" fill={SOFT} fontSize="3.4">
        {text.top}
      </text>
      <Blank x={15} y={249} w={44} label={`${text.ceiling}, ${text.ceilingText}`} />

      <g stroke={SOFT} strokeWidth="0.12">
        {Array.from({ length: Math.floor(grid.w / 5) + 1 }, (_, i) => (
          <path key={`v${i}`} d={`M${grid.x + i * 5} ${grid.y}V${grid.y + grid.h}`} />
        ))}
        {Array.from({ length: Math.floor(grid.h / 5) + 1 }, (_, i) => (
          <path key={`h${i}`} d={`M${grid.x} ${grid.y + i * 5}H${grid.x + grid.w}`} />
        ))}
      </g>
      <text x={grid.x} y={grid.y - 7} fontWeight="600">
        {text.grid.split(": ")[0]}
      </text>
      <text x={grid.x} y={grid.y - 2.2} fontSize="3.2" fill={SOFT}>
        {text.grid.split(": ")[1]}
      </text>
      <text x={grid.x} y={grid.y + grid.h + 4.6} fontSize="3.2" fill={SOFT}>
        {text.gridScale}
      </text>

      <path d="M15 265H195" stroke={INK} strokeWidth="0.4" />
      {text.rules(SIDE_CLEARANCE_MM, WALL_FIT_GAP_MM).map((rule, i) => (
        <text key={rule} x="15" y={272 + i * 5.4}>
          {i + 1}. {rule}
        </text>
      ))}
    </svg>
  );
}

function Line({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const [dx, dy] = y1 === y2 ? [0, 1.4] : [1.4, 0];
  return <path d={`M${x1} ${y1}L${x2} ${y2}M${x1 - dx} ${y1 - dy}L${x1 + dx} ${y1 + dy}M${x2 - dx} ${y2 - dy}L${x2 + dx} ${y2 + dy}`} stroke={BLUE} strokeWidth="0.45" />;
}

function Blank({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="12" rx="1" fill="#ffffff" stroke={INK} strokeWidth="0.35" />
      <text x={x + w - 1.8} y={y + 10.2} textAnchor="end" fontSize="3.2" fill={SOFT}>
        mm
      </text>
      <text x={x} y={y - 1.6} fontSize="3.4">
        {label}
      </text>
    </g>
  );
}

/** Where the smallest of the three goes: the only number the order needs. */
function Least({ of, x, y }: { of: string; x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="32" height="12" rx="1" fill="#ffffff" stroke={INK} strokeWidth="0.9" />
      <text x={x + 30.2} y={y + 10.2} textAnchor="end" fontSize="3.2" fill={SOFT}>
        mm
      </text>
      <text x={x} y={y - 1.6} fontSize="3.4" fontWeight="700">
        {of}, {text.least}
      </text>
    </g>
  );
}
