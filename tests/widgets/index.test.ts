import { describe, expect, test } from 'bun:test';
import { widgetName } from '@/widgets';
import type { WidgetInstance } from '@/widgets/types';

const instance = (type: string, title?: string): WidgetInstance => ({ id: 'a', type, title, glance: false, config: {} });

describe('widgetName', () => {
  test('prefers the title the user gave', () => {
    expect(widgetName(instance('weather', ' Home '))).toBe('Home');
  });

  test('falls back to the widget type’s name for a blank title', () => {
    expect(widgetName(instance('weather', '  '))).toBe('Weather');
    expect(widgetName(instance('weather'))).toBe('Weather');
  });

  test('names an unknown type by its id', () => {
    expect(widgetName(instance('gone'))).toBe('gone');
  });
});
