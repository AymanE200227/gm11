// Original compact ship layout shared by the renderer and authoritative server.
export const SHIP = [
  '#####################',
  '#.....##.....##.....#',
  '#.....##.....##.....#',
  '#...................#',
  '#.....##.....##.....#',
  '###.######.######.###',
  '###.######.######.###',
  '#...................#',
  '#.....##.....##.....#',
  '#.....##.....##.....#',
  '#.....##.....##.....#',
  '#####################',
];
export const ROOMS = [
  { x: 1, y: 1, w: 5, h: 4, name: 'المفاعل', color: '#bc756d' },
  { x: 8, y: 1, w: 5, h: 4, name: 'القاعة', color: '#70b6b2' },
  { x: 15, y: 1, w: 5, h: 4, name: 'الملاحة', color: '#739fca' },
  { x: 1, y: 7, w: 5, h: 4, name: 'الكهرباء', color: '#d1ac61' },
  { x: 8, y: 7, w: 5, h: 4, name: 'المخزن', color: '#91b674' },
  { x: 15, y: 7, w: 5, h: 4, name: 'المختبر', color: '#b891bf' },
];
export const STATIONS = [
  { x: 2, y: 2, name: 'ضبط المفاعل', icon: 'Atom' },
  { x: 18, y: 2, name: 'مسار السفينة', icon: 'Radar' },
  { x: 2, y: 9, name: 'ربط الكهرباء', icon: 'Zap' },
  { x: 10, y: 9, name: 'تحميل الشحنة', icon: 'Package' },
  { x: 18, y: 9, name: 'تحليل العينة', icon: 'FlaskConical' },
];
export const EMERGENCY = { x: 10, y: 2 };
export const VENTS = [{ x: 4, y: 2 }, { x: 16, y: 3 }, { x: 4, y: 9 }];
export const COLORS = ['#ed655e', '#4aa5ed', '#6fcd89', '#f4c65e', '#ce87ed', '#f292bb', '#ededdf', '#e69c5e', '#56c8cb', '#8c93a8'];
export const walkable = (x, y) => Number.isInteger(x) && Number.isInteger(y) && SHIP[y]?.[x] === '.';
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function visible(a, b, radius) {
  if (distance(a, b) > radius) return false;
  const steps = Math.ceil(distance(a, b) * 3);
  for (let i = 1; i < steps; i++) {
    if (!walkable(Math.round(a.x + (b.x - a.x) * i / steps), Math.round(a.y + (b.y - a.y) * i / steps))) return false;
  }
  return true;
}
export function pathTo(from, to) {
  if (!walkable(to.x, to.y)) return [];
  const queue = [[from]], seen = new Set([`${from.x},${from.y}`]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i], p = path.at(-1);
    if (p.x === to.x && p.y === to.y) return path.slice(1);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy }, key = `${n.x},${n.y}`;
      if (walkable(n.x, n.y) && !seen.has(key)) { seen.add(key); queue.push([...path, n]); }
    }
  }
  return [];
}
