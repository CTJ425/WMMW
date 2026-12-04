/** True when a request failed before reaching the server (offline, DNS, server down). */
export const isNetworkError = (err: unknown) =>
  err instanceof TypeError ||
  (err instanceof Error && /Failed to fetch|NetworkError|Load failed/i.test(err.message));

/** Text for a page-level load error (docs/UI-SPEC.md §11). `what` names the data, e.g. 「明細」. */
export const loadErrorText = (err: unknown, what: string) =>
  isNetworkError(err)
    ? '伺服器暫時無法連線'
    : `${what}載入失敗：${err instanceof Error ? err.message : String(err)}`;
