export type RefreshHandler = () => Promise<boolean>;

let handler: RefreshHandler | null = null;
let inFlightRefresh: Promise<boolean> | null = null;

export function setRefreshHandler(next: RefreshHandler | null): void {
  handler = next;
}

export async function attemptTokenRefresh(): Promise<boolean> {
  if (!handler) return false;
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      return await handler();
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}
