/**
 * Tiny in-process cache for expensive Firestore reads.
 *
 * The site runs as one long-lived Node process, so a module-level value
 * survives between requests. Concurrent callers share one in-flight load,
 * and a failed load is not cached.
 */
type Slot<T> = { value?: T; expires: number; pending?: Promise<T> };

const slots = new Map<string, Slot<unknown>>();

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const slot = slots.get(key) as Slot<T> | undefined;

  if (slot && slot.value !== undefined && slot.expires > now) return slot.value;
  if (slot?.pending) return slot.pending;

  const pending = load()
    .then((value) => {
      slots.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    })
    .catch((error: unknown) => {
      // keep serving the old value, if any, rather than nothing
      if (slot && slot.value !== undefined) {
        slots.set(key, { value: slot.value, expires: Date.now() + 60_000 });
        return slot.value;
      }
      slots.delete(key);
      throw error;
    });

  slots.set(key, { value: slot?.value, expires: slot?.expires ?? 0, pending });
  return pending;
}
