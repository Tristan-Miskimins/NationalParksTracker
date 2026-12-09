export interface Category { id: string; label: string; icon: string; custom?: boolean }

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'hikes', label: 'Hikes', icon: '🥾' },
  { id: 'views', label: 'Views', icon: '🏔️' },
  { id: 'wildlife', label: 'Wildlife', icon: '🦌' },
  { id: 'crowds', label: 'Crowds', icon: '👥' },
  { id: 'camping', label: 'Camping', icon: '⛺' },
  { id: 'lodging', label: 'Lodging', icon: '🛖' },
  { id: 'accessibility', label: 'Accessibility', icon: '♿' },
  { id: 'uniqueness', label: 'Uniqueness', icon: '✨' },
  { id: 'nightsky', label: 'Night Sky', icon: '🌌' },
];

export const CATEGORY_HINTS: Record<string, string> = {
  crowds: '5 = peaceful, 1 = elbow to elbow',
  accessibility: 'How easy it was to get to and get around',
};

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'] as const;
export type Season = (typeof SEASONS)[number];

export function seasonFor(dateStr: string): Season | '' {
  if (!dateStr) return '';
  const m = Number(dateStr.slice(5, 7));
  if (m >= 3 && m <= 5) return 'Spring';
  if (m >= 6 && m <= 8) return 'Summer';
  if (m >= 9 && m <= 11) return 'Fall';
  return 'Winter';
}

export const WEATHER = [
  { id: 'sunny', label: 'Sunny', icon: '☀️' },
  { id: 'partly', label: 'Partly cloudy', icon: '⛅' },
  { id: 'cloudy', label: 'Overcast', icon: '☁️' },
  { id: 'rain', label: 'Rain', icon: '🌧️' },
  { id: 'storm', label: 'Storms', icon: '⛈️' },
  { id: 'snow', label: 'Snow', icon: '❄️' },
  { id: 'fog', label: 'Fog', icon: '🌫️' },
  { id: 'wind', label: 'Windy', icon: '💨' },
  { id: 'hot', label: 'Hot', icon: '🥵' },
  { id: 'cold', label: 'Cold', icon: '🥶' },
  { id: 'smoke', label: 'Smoky', icon: '🔥' },
  { id: 'perfect', label: 'Perfect', icon: '👌' },
];

export const WILDLIFE = [
  { id: 'black-bear', label: 'Black bear', icon: '🐻' },
  { id: 'grizzly', label: 'Grizzly / brown bear', icon: '🐻' },
  { id: 'moose', label: 'Moose', icon: '🫎' },
  { id: 'elk', label: 'Elk', icon: '🦌' },
  { id: 'deer', label: 'Deer', icon: '🦌' },
  { id: 'bison', label: 'Bison', icon: '🦬' },
  { id: 'bighorn', label: 'Bighorn sheep', icon: '🐏' },
  { id: 'mtn-goat', label: 'Mountain goat', icon: '🐐' },
  { id: 'pronghorn', label: 'Pronghorn', icon: '🦌' },
  { id: 'caribou', label: 'Caribou', icon: '🦌' },
  { id: 'wolf', label: 'Wolf', icon: '🐺' },
  { id: 'coyote', label: 'Coyote', icon: '🐺' },
  { id: 'fox', label: 'Fox', icon: '🦊' },
  { id: 'mtn-lion', label: 'Mountain lion', icon: '🐆' },
  { id: 'marmot', label: 'Marmot', icon: '🐿️' },
  { id: 'pika', label: 'Pika', icon: '🐭' },
  { id: 'prairie-dog', label: 'Prairie dog', icon: '🐿️' },
  { id: 'bald-eagle', label: 'Bald eagle', icon: '🦅' },
  { id: 'condor', label: 'Condor', icon: '🦅' },
  { id: 'owl', label: 'Owl', icon: '🦉' },
  { id: 'puffin', label: 'Puffin', icon: '🐧' },
  { id: 'alligator', label: 'Alligator / croc', icon: '🐊' },
  { id: 'manatee', label: 'Manatee', icon: '🦭' },
  { id: 'whale', label: 'Whale', icon: '🐋' },
  { id: 'orca', label: 'Orca', icon: '🐋' },
  { id: 'seal', label: 'Seal / sea lion', icon: '🦭' },
  { id: 'sea-turtle', label: 'Sea turtle', icon: '🐢' },
  { id: 'tortoise', label: 'Desert tortoise', icon: '🐢' },
  { id: 'rattlesnake', label: 'Rattlesnake', icon: '🐍' },
  { id: 'bat', label: 'Bats', icon: '🦇' },
  { id: 'salmon', label: 'Salmon run', icon: '🐟' },
  { id: 'wild-horse', label: 'Wild horses', icon: '🐎' },
];

export const WOULD_RETURN = [
  { id: 'yes', label: 'Absolutely', icon: '💚' },
  { id: 'season', label: 'Different season', icon: '🍂' },
  { id: 'maybe', label: 'Maybe', icon: '🤔' },
  { id: 'no', label: 'Once was enough', icon: '✋' },
] as const;
