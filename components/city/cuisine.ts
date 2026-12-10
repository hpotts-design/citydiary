// Cuisine categories and their colors. The scene uses `base` for walls and
// awnings and `neon` for glowing accents. The UI always shows the category
// name next to its color, so color is never the only cue.

export type CuisineCategory = 'pizza' | 'deli' | 'grill' | 'latin' | 'asian' | 'plant' | 'southern' | 'other';

export interface CuisineStyle {
  label: string;
  base: string;
  dark: string;
  neon: string;
}

export const CUISINE_STYLES: Record<CuisineCategory, CuisineStyle> = {
  pizza: { label: 'Pizza', base: '#E4572E', dark: '#5A1E10', neon: '#FF7A59' },
  deli: { label: 'Deli and appetizing', base: '#B9804F', dark: '#4A2E17', neon: '#FFB86B' },
  grill: { label: 'Steak and grill', base: '#9B2C42', dark: '#3D0F1A', neon: '#FF4D7A' },
  latin: { label: 'Mexican and Latin', base: '#2A9D8F', dark: '#0E3B36', neon: '#3CF0D0' },
  asian: { label: 'Asian', base: '#6C5CE7', dark: '#241C5C', neon: '#B39DFF' },
  plant: { label: 'Vegetarian', base: '#4C9A2A', dark: '#1B3A0E', neon: '#8CFF6B' },
  southern: { label: 'Southern and soul', base: '#3D6FB0', dark: '#132845', neon: '#5BC8FF' },
  other: { label: 'Other', base: '#7B8494', dark: '#2A2F38', neon: '#E5E9F0' },
};

const MATCHERS: Array<[CuisineCategory, RegExp]> = [
  ['pizza', /pizza|italian|pasta/],
  ['deli', /deli|appetizing|bagel|sandwich|bakery/],
  ['grill', /steak|grill|bbq|barbecue|burger joint|chophouse/],
  ['latin', /mexican|taco|latin|cuban|peruvian|dominican|salvadoran/],
  ['asian', /chinese|japanese|korean|thai|vietnamese|asian|ramen|sushi|dim sum|indian/],
  ['plant', /vegetarian|vegan|plant/],
  ['southern', /soul|southern|cajun|creole/],
];

export function cuisineCategory(cuisine: string | null | undefined): CuisineCategory {
  const text = (cuisine ?? '').toLowerCase();
  for (const [category, pattern] of MATCHERS) if (pattern.test(text)) return category;
  return 'other';
}

export function cuisineStyle(cuisine: string | null | undefined): CuisineStyle {
  return CUISINE_STYLES[cuisineCategory(cuisine)];
}
