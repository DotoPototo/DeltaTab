import type { IconName } from '@/libs/icons';

interface Condition {
  label: string;
  day: IconName;
  night: IconName;
}

const condition = (label: string, day: IconName, night: IconName = day): Condition => ({ label, day, night });

const UNKNOWN = condition('Unknown', 'material-symbols:cloud-rounded');

/** WMO weather interpretation codes, as used by Open-Meteo. */
const CODES: Record<number, Condition> = {
  0: condition('Clear', 'material-symbols:sunny-rounded', 'material-symbols:bedtime-rounded'),
  1: condition('Mostly clear', 'material-symbols:sunny-rounded', 'material-symbols:bedtime-rounded'),
  2: condition('Partly cloudy', 'material-symbols:partly-cloudy-day-rounded', 'material-symbols:partly-cloudy-night-rounded'),
  3: condition('Overcast', 'material-symbols:cloud-rounded'),
  45: condition('Fog', 'material-symbols:foggy-rounded'),
  48: condition('Freezing fog', 'material-symbols:foggy-rounded'),
  51: condition('Light drizzle', 'material-symbols:rainy-rounded'),
  53: condition('Drizzle', 'material-symbols:rainy-rounded'),
  55: condition('Heavy drizzle', 'material-symbols:rainy-rounded'),
  56: condition('Freezing drizzle', 'material-symbols:weather-mix-rounded'),
  57: condition('Freezing drizzle', 'material-symbols:weather-mix-rounded'),
  61: condition('Light rain', 'material-symbols:rainy-rounded'),
  63: condition('Rain', 'material-symbols:rainy-rounded'),
  65: condition('Heavy rain', 'material-symbols:rainy-rounded'),
  66: condition('Freezing rain', 'material-symbols:weather-mix-rounded'),
  67: condition('Freezing rain', 'material-symbols:weather-mix-rounded'),
  71: condition('Light snow', 'material-symbols:weather-snowy-rounded'),
  73: condition('Snow', 'material-symbols:weather-snowy-rounded'),
  75: condition('Heavy snow', 'material-symbols:weather-snowy-rounded'),
  77: condition('Snow grains', 'material-symbols:weather-snowy-rounded'),
  80: condition('Showers', 'material-symbols:rainy-rounded'),
  81: condition('Heavy showers', 'material-symbols:rainy-rounded'),
  82: condition('Violent showers', 'material-symbols:rainy-rounded'),
  85: condition('Snow showers', 'material-symbols:weather-snowy-rounded'),
  86: condition('Snow showers', 'material-symbols:weather-snowy-rounded'),
  95: condition('Thunderstorm', 'material-symbols:thunderstorm-rounded'),
  96: condition('Thunderstorm, hail', 'material-symbols:thunderstorm-rounded'),
  99: condition('Thunderstorm, hail', 'material-symbols:thunderstorm-rounded'),
};

export const weatherLabel = (code: number) => (CODES[code] ?? UNKNOWN).label;

export const weatherIcon = (code: number, isDay = true): IconName => {
  const match = CODES[code] ?? UNKNOWN;
  return isDay ? match.day : match.night;
};

export const isPrecipitating = (code: number) => (code >= 51 && code <= 67) || (code >= 71 && code <= 77) || (code >= 80 && code <= 86) || code >= 95;
