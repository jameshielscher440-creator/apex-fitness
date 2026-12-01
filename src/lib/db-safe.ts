export async function safeDb<T>(fn: () => Promise<T>, fallback: T, label = "database query"): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.warn(`${label} failed; using fallback.`, error);
    return fallback;
  }
}
