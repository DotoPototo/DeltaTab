// Adds the item, or removes it if it's there. In place, so a store-owned list saves the change.
export const toggleIn = <T>(list: T[], item: T) => {
  const index = list.indexOf(item);
  if (index >= 0) list.splice(index, 1);
  else list.push(item);
};

export const uniqueBy = <T>(list: T[], key: (item: T) => unknown = (item) => item): T[] => {
  const first = new Map<unknown, T>();
  for (const item of list) if (!first.has(key(item))) first.set(key(item), item);
  return [...first.values()];
};
