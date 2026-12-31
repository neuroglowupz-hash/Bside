/** Small pictures drawn square by square, to sit beside the pixel headlines. */
const ICONS = {
  logo: ["##..##", "##..##", "..##..", "..##..", "##..##", "##..##"],
  photo: ["############", "#..........#", "#.......##.#", "#.......##.#", "#...#......#", "#..###.....#", "#.#####..#.#", "#########.##", "############", "############"],
  song: [".....#######", ".....#######", ".....#.....#", ".....#.....#", ".....#.....#", ".....#.....#", ".###.#...###", "####.#..####", "####....####", ".##......##."],
  wall: ["############", "#..........#", "#.########.#", "#..........#", "#.######...#", "#..........#", "############", "...###......", "...##.......", "...#........"],
  quiz: ["...######...", "..##....##..", "..##....##..", "........##..", ".......##...", ".....###....", ".....##.....", "............", ".....##.....", ".....##....."],
} as const;

export function PixelIcon({ name, className = "" }: { name: keyof typeof ICONS; className?: string }) {
  const rows: readonly string[] = ICONS[name];
  const d = rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg className={`pix ${className}`} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={d} fill="currentColor" />
    </svg>
  );
}
