const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Returns `base` with `changes` applied, keeping fields `changes` leaves out. */
export const mergeDeep = <T extends object>(base: T, changes: object): T => {
  const result: Record<string, unknown> = {
    ...(base as Record<string, unknown>),
  };
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    const current = result[key];
    result[key] =
      isRecord(current) && isRecord(value) ? mergeDeep(current, value) : value;
  }
  return result as T;
};
