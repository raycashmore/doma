import { useState } from 'react';

/** A query whose arguments change has no result until the new one arrives. Keeps the last result meanwhile. */
export function useLastResult<T>(current: T | undefined): T | undefined {
  const [last, setLast] = useState(current);
  if (current !== undefined && current !== last) setLast(current);
  return current ?? last;
}
