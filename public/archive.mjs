// The archive terminal routes a signal between the two middle-row sockets.
const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
const directions = [NORTH, EAST, SOUTH, WEST];
const names = ['north', 'east', 'south', 'west'];
const glyphs = {3:'└', 5:'│', 6:'┌', 9:'┘', 10:'─', 12:'┐'};
const paths = [[3,4,1,2,5], [3,4,7,8,5], [3,0,1,4,7,8,5]];
export const archiveSections = ['Circulation Desk', 'Reference Section', 'Reading Area'];

export const rotateRelay = tile => ((tile << 1) & 15) | (tile >> 3);
export const relayGlyph = tile => glyphs[tile];
export const relayPorts = tile => names.filter((_,i) => tile & directions[i]).join(' and ');

function direction(from, to) {
  if (to === from + 3) return SOUTH;
  if (to === from - 3) return NORTH;
  return to > from ? EAST : WEST;
}

export function createArchiveBoard(variant, section) {
  const pathIndex = (variant + section) % paths.length;
  const path = paths[pathIndex];
  const board = Array.from({length:9}, (_,i) => (i + variant) % 2 ? NORTH | SOUTH : NORTH | EAST);
  path.forEach((index,i) => {
    const entry = i === 0 ? WEST : direction(index,path[i-1]);
    const exit = i === path.length - 1 ? EAST : direction(index,path[i+1]);
    board[index] = entry | exit;
    const turns = i % 2 === 0 ? 1 + ((variant + i + section) % 3) : 0;
    for (let turn = 0; turn < turns; turn++) board[index] = rotateRelay(board[index]);
  });
  if (traceArchive(board).complete) board[3] = rotateRelay(board[3]);
  return board;
}

export function traceArchive(board) {
  const active = new Set();
  let index = 3, entry = WEST;
  while (!active.has(index) && (board[index] & entry)) {
    active.add(index);
    const exit = board[index] ^ entry;
    if (exit === EAST && index === 5) return {active, complete:true};
    if ((exit === WEST && index % 3 === 0) ||
        (exit === EAST && index % 3 === 2) ||
        (exit === NORTH && index < 3) ||
        (exit === SOUTH && index >= 6)) break;
    index += exit === NORTH ? -3 : exit === SOUTH ? 3 : exit === EAST ? 1 : -1;
    entry = ((exit << 2) & 15) | (exit >> 2);
  }
  return {active, complete:false};
}
