// The 5x7 dot font of Vera's figures (components/DotNumber.tsx in the Vera
// repo), shared by the stage's first render and the piece's script. Each
// dot gets a fixed scatter offset and delay from a seed made of the text, so
// a figure always flies in the same way.

export const FONT: Record<string, string[]> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '%': ['##...', '##..#', '...#.', '..#..', '.#...', '#..##', '...##'],
  '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '.': ['..', '..', '..', '..', '..', '##', '##'],
};

export const CELL = 10;
const GAP = 1; // empty columns between glyphs

export interface Dot {
  x: number;
  y: number;
  round: boolean;
  dx: number;
  dy: number;
  delay: number;
}

export function layout(text: string): { dots: Dot[]; width: number } {
  let seed = [...text].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const dots: Dot[] = [];
  let col = 0;
  for (const ch of text) {
    const glyph = FONT[ch];
    if (!glyph) continue;
    glyph.forEach((row, y) =>
      [...row].forEach((on, x) => {
        if (on !== '#') return;
        dots.push({ x: col + x, y, round: rand() < 0.35, dx: (rand() - 0.5) * 16, dy: (rand() - 0.5) * 10, delay: rand() * 380 });
      }),
    );
    col += glyph[0].length + GAP;
  }
  return { dots, width: col - GAP };
}

/** SVG markup for a figure's dots. */
export function dotsSvg(text: string): string {
  const s = CELL * 0.82;
  return layout(text)
    .dots.map((d) => {
      const cx = d.x * CELL + CELL / 2;
      const cy = d.y * CELL + CELL / 2;
      return d.round
        ? `<circle cx="${cx}" cy="${cy}" r="${s / 2}"/>`
        : `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="1.5"/>`;
    })
    .join('');
}
