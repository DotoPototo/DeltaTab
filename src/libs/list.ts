export const uniqueBy = <T>(list: T[], key: (item: T) => unknown = (item) => item): T[] => {
  const first = new Map<unknown, T>();
  for (const item of list) if (!first.has(key(item))) first.set(key(item), item);
  return [...first.values()];
};
