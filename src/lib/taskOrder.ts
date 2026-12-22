const GAP = 10000;

/**
 * Position for a task dropped between two neighbours. Lists are sorted high to
 * low, so `above` is the larger number. Must match the reorder API.
 */
export const orderBetween = (above: number | null, below: number | null) => {
  if (above !== null && below !== null) return (above + below) / 2;
  if (below !== null) return below + GAP;
  if (above !== null) return above / 2;
  return GAP;
};
