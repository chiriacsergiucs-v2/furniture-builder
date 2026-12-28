/** A value kept outside rendering: a gesture made once reads what the last render gave it. */
export function latest<T>() {
  let value: T | null = null;
  return {
    get: () => value,
    set: (next: T | null) => {
      value = next;
    },
  };
}
