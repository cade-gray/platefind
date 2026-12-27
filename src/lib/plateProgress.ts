/** How far a download has got: plates in so far, and the total when the API says. */
export interface PlateProgress {
  loaded: number;
  total: number | null;
}

/** How much of the list is in, 0 to 1, or null while that isn't known yet. */
export function loadedShare(progress: PlateProgress | null): number | null {
  return progress?.total ? Math.min(1, progress.loaded / progress.total) : null;
}

/** "42%", or null while there is no total to measure against. Never "100%" early. */
export function loadedPercent(progress: PlateProgress | null): string | null {
  const share = loadedShare(progress);
  return share === null ? null : `${Math.floor(share * 100)}%`;
}
