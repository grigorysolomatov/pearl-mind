// Tutorial levels for Learn. Each pattern lists the dark pearls as
// [row, col] offsets from the board centre. Not playable yet: the
// Learn screen only lists the names.

export const LEARN = [
  { id: 'origin', name: 'Origin', pattern: [[0, 0]] }, // one point
  { id: 'segment', name: 'Segment', // three points, vertical
    pattern: [[-1, 0], [0, 0], [1, 0]] },
  { id: 'infinity', name: 'Infinity', // all seven points of a column
    pattern: [[-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0]] },
];

// Items shown inside each start-menu screen.
export const SCREENS = { learn: LEARN };
