// Learn levels (Grigory 12-09): each level turns a start picture into a
// target picture of the same orbit. Pictures list the white pearls as
// [row, col] offsets from the board centre; the rest are purple.
const col = (c) => [-3, -2, -1, 0, 1, 2, 3].map((r) => [r, c]);
const row = (r) => [-3, -2, -1, 0, 1, 2, 3].map((c) => [r, c]);

export const LEARN = [
  { id: 'line', name: 'Line', // one turn: horizontal to vertical (12-09)
    start: [[0, -1], [0, 0], [0, 1]], target: [[-1, 0], [0, 0], [1, 0]] },
];
// Parked (Grigory 12-09: Learn keeps only Line for now); add back to
// LEARN to restore.
export const PARKED = [
  { id: 'corner', name: 'Corner', // a dot walks across the board
    start: [[-3, -3]], target: [[3, 3]] },
  { id: 'infinity', name: 'Infinity', // a whole column becomes a row
    start: col(0), target: row(0) },
];

// Items shown inside each start-menu screen.
export const SCREENS = { learn: LEARN };
