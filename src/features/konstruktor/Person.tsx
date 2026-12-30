import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/** A grown-up of usual height, and the room the arms take. */
export const PERSON_MM = { height: 1700, width: 480 } as const;

/** Drawn by us, in mm: x from the middle, y down from the crown. */
const SHAPE =
  "M0 0C54 0 82 38 80 94C78 158 44 218 0 218C-44 218 -78 158 -80 94C-82 38 -54 0 0 0ZM44 200C45 205 41 221 48 230C55 239 67 246 84 254C101 262 131 268 150 276C169 284 185 290 196 304C207 318 213 334 218 360C223 386 225 423 228 460C231 497 234 540 236 580C238 620 240 660 240 700C240 740 238 790 238 820C238 850 241 859 240 880C239 901 238 934 234 948C230 962 221 968 216 966C211 964 205 952 202 936C199 920 199 899 196 870C193 841 189 798 186 760C183 722 179 680 176 640C173 600 169 548 166 520C163 492 161 463 160 470C159 477 158 522 158 560C158 598 158 653 160 700C162 747 166 808 168 840C170 872 171 884 170 894C169 904 162 872 160 900C158 928 160 997 158 1060C156 1123 153 1207 150 1280C147 1353 143 1442 140 1500C137 1558 133 1603 134 1630C135 1657 144 1649 146 1660C148 1671 160 1690 146 1696C132 1700 76 1700 60 1696C44 1692 54 1700 52 1670C50 1637 51 1565 48 1500C45 1435 40 1353 36 1280C32 1207 26 1118 22 1060C18 1002 15 952 10 930C5 908 -5 908 -10 930C-15 952 -18 1002 -22 1060C-26 1118 -32 1207 -36 1280C-40 1353 -45 1435 -48 1500C-51 1565 -50 1637 -52 1670C-54 1700 -44 1692 -60 1696C-76 1700 -132 1700 -146 1696C-160 1690 -148 1671 -146 1660C-144 1649 -135 1657 -134 1630C-133 1603 -137 1558 -140 1500C-143 1442 -147 1353 -150 1280C-153 1207 -156 1123 -158 1060C-160 997 -158 928 -160 900C-162 872 -169 904 -170 894C-171 884 -170 872 -168 840C-166 808 -162 747 -160 700C-158 653 -158 598 -158 560C-158 522 -159 477 -160 470C-161 463 -163 492 -166 520C-169 548 -173 600 -176 640C-179 680 -183 722 -186 760C-189 798 -193 841 -196 870C-199 899 -199 920 -202 936C-205 952 -211 964 -216 966C-221 968 -230 962 -234 948C-238 934 -239 901 -240 880C-241 859 -238 850 -238 820C-238 790 -240 740 -240 700C-240 660 -238 620 -236 580C-234 540 -231 497 -228 460C-225 423 -223 386 -218 360C-213 334 -207 318 -196 304C-185 290 -169 284 -150 276C-131 268 -101 262 -84 254C-67 246 -55 239 -48 230C-41 221 -45 205 -44 200Z";

/** Somebody standing beside the furniture, so that its size is felt and not only read. */
export function Person({ feet, height, wide }: { feet: { x: number; y: number }; height: number; wide: boolean }) {
  const scale = height / PERSON_MM.height;
  return (
    <div aria-hidden data-testid="person">
      <svg className="absolute inset-0 h-full w-full">
        <ellipse cx={feet.x} cy={feet.y - 1} rx={210 * scale} ry={26 * scale} fill="#2b2620" opacity="0.28" />
        <path d={SHAPE} transform={`translate(${feet.x} ${feet.y - height}) scale(${scale})`} fill="#9d9a94" />
      </svg>
      <span
        className={cx("display absolute -translate-x-1/2 whitespace-nowrap rounded-sm bg-paper px-1.5 py-0.5 tabular-nums text-graphite-soft", wide ? "text-xl" : "text-sm")}
        style={{ left: feet.x, top: feet.y + (wide ? 8 : 4) }}
      >
        {t.konstruktor.size.person(formatNumber(PERSON_MM.height))}
      </span>
    </div>
  );
}
