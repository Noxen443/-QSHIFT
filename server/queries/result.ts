// drizzle's mysql2 driver returns [ResultSetHeader, fields] for writes; some
// modes return the header alone. The number of rows a write really changed is
// what makes a conditional UPDATE usable as a lock.
export function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  if (header && typeof header === "object" && "affectedRows" in header) {
    const value = (header as { affectedRows: unknown }).affectedRows;
    return typeof value === "number" ? value : 0;
  }
  return 0;
}
