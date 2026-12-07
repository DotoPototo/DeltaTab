import { describe, test, expect } from 'bun:test';
import { widgetDefinition } from '@/widgets';

const sanitise = (type: string, config: Record<string, unknown>) => {
  const definition = widgetDefinition(type)!;
  return definition.sanitise!({ ...definition.defaults(), ...config }) as Record<string, unknown>;
};

describe('widget sanitise hooks', () => {
  test('keyed lists lose their duplicates, as each item is a v-for key', () => {
    const zone = { tz: 'Europe/Oslo', label: 'Oslo' };
    expect(sanitise('clocks', { zones: [zone, { ...zone, label: 'Again' }] }).zones).toEqual([zone]);
    expect(sanitise('releases', { repos: ['vuejs/core', 'vuejs/core', 7] }).repos).toEqual(['vuejs/core']);
    expect(
      sanitise('shortcuts', {
        pinned: [
          { url: 'https://a.dev/', title: 'A' },
          { url: 'https://a.dev/', title: 'B' },
        ],
      }).pinned
    ).toHaveLength(1);
    expect(sanitise('calendar', { weekend: [6, 0, 6] }).weekend).toEqual([6, 0]);
    const feed = { id: 'a', kind: 'hn', value: 'front_page', label: 'HN' };
    expect(sanitise('feeds', { sources: [feed, { ...feed, id: 'b' }, { ...feed, value: 'ask_hn' }], filters: ['x', 'x'] })).toMatchObject({
      sources: [feed],
      filters: ['x'],
    });
  });

  test('GitHub and Weather configs are repaired like the rest', () => {
    expect(sanitise('github', { showMine: 'yes' })).toEqual({ showReviews: true, showMine: true });
    const place = { name: 'Oslo', latitude: 59.9, longitude: 10.7 };
    expect(sanitise('weather', { location: place }).location).toEqual(place);
    expect(sanitise('weather', { location: { name: 'Oslo', latitude: 'north', longitude: 10.7 } }).location).toBeNull();
    expect(sanitise('weather', { location: 'Oslo' }).location).toBeNull();
  });
});
