type Point = [number, number];

/** Where the cat walked: bezier curves from the top edge to the bottom one. */
const ROUTES: Record<"login" | "lost", { width: number; curves: Point[][] }> = {
  login: {
    width: 1000,
    curves: [
      [[110, -40], [90, 250], [200, 410], [430, 430]],
      [[430, 430], [740, 455], [980, 540], [820, 700]],
      [[820, 700], [700, 810], [470, 800], [500, 1050]],
    ],
  },
  lost: {
    width: 2000,
    curves: [
      [[800, -40], [700, 220], [960, 330], [960, 520]],
      [[960, 520], [960, 760], [1240, 640], [1420, 740]],
      [[1420, 740], [1580, 830], [1640, 920], [1660, 1050]],
    ],
  },
};

const STRIDE = 92;
const HALF_WIDTH = 24;

/** Paw prints at even steps along a route, left and right in turn. */
const walk = (curves: Point[][]) => {
  const prints: { x: number; y: number; angle: number }[] = [];
  let sinceLast = STRIDE;
  let last: Point | null = null;
  for (const [a, b, c, d] of curves) {
    for (let step = 0; step <= 200; step++) {
      const t = step / 200;
      const u = 1 - t;
      const at = (i: 0 | 1) =>
        u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i];
      const point: Point = [at(0), at(1)];
      if (last) {
        const dx = point[0] - last[0];
        const dy = point[1] - last[1];
        const length = Math.hypot(dx, dy);
        sinceLast += length;
        if (length > 0 && sinceLast >= STRIDE) {
          sinceLast = 0;
          const side = prints.length % 2 ? HALF_WIDTH : -HALF_WIDTH;
          prints.push({
            // Rounded, so the server and the browser print the same numbers.
            x: Math.round(point[0] - (dy / length) * side),
            y: Math.round(point[1] + (dx / length) * side),
            angle: Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90),
          });
        }
      }
      last = point;
    }
  }
  return prints;
};

/** The cat's paw prints across a poster, appearing one step at a time. */
export const PawTrail = ({ route }: { route: keyof typeof ROUTES }) => {
  const { width, curves } = ROUTES[route];
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} 1000`}
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 hidden size-full fill-paw lg:block"
    >
      {walk(curves).map(({ x, y, angle }, index) => (
        <g
          key={index}
          transform={`translate(${x} ${y}) rotate(${angle}) scale(1.55)`}
        >
          <g
            className="animate-print"
            style={{ animationDelay: `${300 + index * 110}ms` }}
          >
            <path d="M0-5C10-5 18 3 18 11C18 19 10 23 0 23S-18 19-18 11C-18 3-10-5 0-5Z" />
            <ellipse cx="-16" cy="-9" rx="7" ry="8" transform="rotate(-24 -16 -9)" />
            <ellipse cx="0" cy="-18" rx="7.5" ry="8.5" />
            <ellipse cx="16" cy="-9" rx="7" ry="8" transform="rotate(24 16 -9)" />
          </g>
        </g>
      ))}
    </svg>
  );
};
