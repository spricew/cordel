/* Llavero en memoria para las pruebas. Jest lo usa en lugar del módulo
 * nativo porque está junto a node_modules. */
const items = new Map<string, string>();

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 'WHEN_UNLOCKED_THIS_DEVICE_ONLY';

export const getItemAsync = jest.fn((key: string) => Promise.resolve(items.get(key) ?? null));

export const setItemAsync = jest.fn((key: string, value: string) => {
  items.set(key, value);
  return Promise.resolve();
});

export const deleteItemAsync = jest.fn((key: string) => {
  items.delete(key);
  return Promise.resolve();
});

export function __reset(): void {
  items.clear();
  getItemAsync.mockClear();
  setItemAsync.mockClear();
  deleteItemAsync.mockClear();
}
