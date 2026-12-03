/** True when a request failed before reaching the server (offline, DNS, server down). */
export const isNetworkError = (err: unknown) =>
  err instanceof TypeError ||
  (err instanceof Error && /Failed to fetch|NetworkError|Load failed/i.test(err.message));
