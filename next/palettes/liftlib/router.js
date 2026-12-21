// Stand-in for the game's router.js: lift.js needs only reducedMotion.
export const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;
