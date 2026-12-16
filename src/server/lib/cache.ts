// Concurrent requests share one read. Slow reads keep the previous value until they finish.
export function cached<T>(ttl: number, load: () => Promise<T>, patience = 1500) {
  let value: T | undefined;
  let loaded = -Infinity;
  let pending: Promise<void> | undefined;

  async function refresh() {
    try {
      value = await load();
    } catch {
      value = undefined;
    } finally {
      loaded = performance.now();
      pending = undefined;
    }
  }

  return async function read(): Promise<T | undefined> {
    if (!pending && performance.now() - loaded >= ttl) pending = Promise.resolve().then(refresh);
    if (pending) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, patience);
      });
      await Promise.race([pending, timeout]);
      clearTimeout(timer);
    }
    return value;
  };
}
