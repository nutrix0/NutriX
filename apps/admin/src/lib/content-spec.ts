import vocab from './vocab.json';

/**
 * Form layouts for each content type. The API validates everything again (same rules as the content
 * imports); these specs only decide which inputs to show. Fields not listed here are kept as they are
 * and can be edited in the Advanced (JSON) view.
 */
export const CONTENT_TYPES = ['exercises', 'foods', 'recipes', 'achievements'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];
export const isContentType = (t: string): t is ContentType => (CONTENT_TYPES as readonly string[]).includes(t);

export const TYPE_LABEL: Record<ContentType, { one: string; many: string; key: 'slug' | 'code' }> = {
  exercises: { one: 'Exercise', many: 'Exercises', key: 'slug' },
  foods: { one: 'Food', many: 'Foods', key: 'slug' },
  recipes: { one: 'Recipe', many: 'Recipes', key: 'slug' },
  achievements: { one: 'Badge', many: 'Badges', key: 'code' },
};

export type Field =
  | { kind: 'text'; path: string; label: string; help?: string; required?: boolean }
  | {
      kind: 'number';
      path: string;
      label: string;
      help?: string;
      step?: number;
      min?: number;
      max?: number;
      required?: boolean;
    }
  | { kind: 'boolean'; path: string; label: string; help?: string }
  | { kind: 'select'; path: string; label: string; options: readonly string[]; optional?: boolean; help?: string }
  | { kind: 'multi'; path: string; label: string; options: readonly string[]; help?: string }
  | { kind: 'tags'; path: string; label: string; help?: string }
  | { kind: 'localized'; path: string; label: string; multiline?: boolean; help?: string }
  | { kind: 'localizedList'; path: string; label: string; help?: string; itemLabel: string }
  | {
      kind: 'list';
      path: string;
      label: string;
      itemLabel: string;
      fields: Field[];
      newItem: Record<string, unknown>;
      help?: string;
    }
  | { kind: 'ingredients'; path: string; label: string; help?: string };

export interface Section {
  title: string;
  fields: Field[];
}

const servings: Field = {
  kind: 'list',
  path: 'servings',
  label: 'Servings',
  itemLabel: 'Serving',
  help: 'Portion sizes people can pick. Exactly one should be the default.',
  newItem: { key: '', label: { en: '' }, grams: 100 },
  fields: [
    { kind: 'text', path: 'key', label: 'Key', help: 'Lowercase, e.g. cup, piece, 100g', required: true },
    { kind: 'localized', path: 'label', label: 'Label' },
    { kind: 'number', path: 'grams', label: 'Grams', min: 1, step: 1, required: true },
    { kind: 'boolean', path: 'default', label: 'Default serving' },
  ],
};

const nutrients = (prefix: string): Field[] => [
  { kind: 'number', path: `${prefix}.kcal`, label: 'Energy (kcal)', step: 1, min: 0, required: true },
  { kind: 'number', path: `${prefix}.proteinG`, label: 'Protein (g)', step: 0.01, min: 0, required: true },
  { kind: 'number', path: `${prefix}.carbsG`, label: 'Carbs (g)', step: 0.01, min: 0, required: true },
  { kind: 'number', path: `${prefix}.fatG`, label: 'Fat (g)', step: 0.01, min: 0, required: true },
  { kind: 'number', path: `${prefix}.fibreG`, label: 'Fibre (g)', step: 0.01, min: 0 },
  { kind: 'number', path: `${prefix}.sugarG`, label: 'Sugar (g)', step: 0.01, min: 0 },
  { kind: 'number', path: `${prefix}.sodiumMg`, label: 'Sodium (mg)', step: 1, min: 0 },
];

export const SPECS: Record<ContentType, Section[]> = {
  exercises: [
    {
      title: 'Names',
      fields: [
        { kind: 'localized', path: 'name', label: 'Name' },
        { kind: 'tags', path: 'aliases', label: 'Aliases', help: 'Comma-separated words people search for' },
      ],
    },
    {
      title: 'Movement',
      fields: [
        { kind: 'multi', path: 'primaryMuscles', label: 'Primary muscles', options: vocab.muscles },
        { kind: 'multi', path: 'secondaryMuscles', label: 'Secondary muscles', options: vocab.muscles },
        { kind: 'select', path: 'movementPattern', label: 'Movement pattern', options: vocab.movementPatterns },
        { kind: 'select', path: 'mechanics', label: 'Mechanics', options: vocab.mechanics },
        { kind: 'select', path: 'trackingType', label: 'Tracking', options: vocab.trackingTypes },
        { kind: 'boolean', path: 'unilateral', label: 'One side at a time' },
        { kind: 'number', path: 'difficulty', label: 'Difficulty (1–5)', min: 1, max: 5, step: 1, required: true },
      ],
    },
    {
      title: 'Where and with what',
      fields: [
        { kind: 'multi', path: 'location', label: 'Location', options: vocab.exerciseLocations },
        {
          kind: 'multi',
          path: 'equipment',
          label: 'Equipment',
          options: vocab.equipment,
          help: 'None ticked = bodyweight',
        },
      ],
    },
    {
      title: 'Safety',
      fields: [
        {
          kind: 'select',
          path: 'impact',
          label: 'Impact',
          options: vocab.impact,
          help: 'Safety-relevant: needs a review note to publish',
        },
        {
          kind: 'multi',
          path: 'contraindicationTags',
          label: 'Contraindications',
          options: vocab.contraindications,
          help: 'Safety-relevant: the plan builder excludes this exercise for people with these conditions',
        },
      ],
    },
    {
      title: 'How to do it',
      fields: [
        { kind: 'localizedList', path: 'instructions', label: 'Steps', itemLabel: 'Step' },
        { kind: 'localizedList', path: 'cues', label: 'Form cues', itemLabel: 'Cue' },
        { kind: 'localizedList', path: 'commonMistakes', label: 'Common mistakes', itemLabel: 'Mistake' },
      ],
    },
    {
      title: 'Related exercises',
      fields: [
        { kind: 'tags', path: 'regressions', label: 'Easier versions', help: 'Slugs, comma-separated' },
        { kind: 'tags', path: 'progressions', label: 'Harder versions', help: 'Slugs, comma-separated' },
        { kind: 'tags', path: 'alternatives', label: 'Alternatives', help: 'Slugs, comma-separated' },
      ],
    },
    {
      title: 'Media',
      fields: [
        { kind: 'text', path: 'media.thumbnailUrl', label: 'Thumbnail URL', help: 'https only; host the file first' },
        { kind: 'text', path: 'media.videoUrl', label: 'Video URL' },
        {
          kind: 'text',
          path: 'media.license',
          label: 'Licence',
          help: '"none" when there is no media; otherwise the licence name',
        },
        { kind: 'text', path: 'media.attribution', label: 'Attribution', help: 'Who made it and where it came from' },
      ],
    },
  ],
  foods: [
    {
      title: 'Names',
      fields: [
        { kind: 'localized', path: 'name', label: 'Name' },
        {
          kind: 'tags',
          path: 'aliases',
          label: 'Aliases',
          help: 'Comma-separated, including Hindi words in Latin script',
        },
        { kind: 'select', path: 'category', label: 'Category', options: vocab.foodCategories },
      ],
    },
    {
      title: 'Diet and allergens',
      fields: [
        { kind: 'select', path: 'dietType', label: 'Diet type', options: vocab.dietTypes, help: 'Safety-relevant' },
        { kind: 'boolean', path: 'jainFriendly', label: 'Jain-friendly', help: 'Safety-relevant' },
        { kind: 'multi', path: 'allergens', label: 'Allergens', options: vocab.allergens, help: 'Safety-relevant' },
        { kind: 'multi', path: 'flags', label: 'Flags', options: vocab.foodFlags },
        { kind: 'number', path: 'costTier', label: 'Cost tier (1–3)', min: 1, max: 3, step: 1 },
      ],
    },
    { title: 'Nutrition per 100 g', fields: nutrients('per100g') },
    {
      title: 'Source',
      fields: [
        { kind: 'select', path: 'quality.source', label: 'Source', options: vocab.nutrientSources },
        {
          kind: 'select',
          path: 'quality.grade',
          label: 'Grade',
          options: vocab.grades,
          help: 'A measured · B close match · C estimated',
        },
        {
          kind: 'text',
          path: 'quality.reference',
          label: 'Reference',
          help: 'e.g. USDA FDC 168893: Wheat flour, whole-grain',
        },
        { kind: 'number', path: 'uncertaintyPct', label: 'Uncertainty (±%)', min: 0, max: 100, step: 1 },
      ],
    },
    { title: 'Servings', fields: [servings] },
  ],
  recipes: [
    {
      title: 'Names',
      fields: [
        { kind: 'localized', path: 'name', label: 'Name' },
        { kind: 'tags', path: 'aliases', label: 'Aliases' },
        { kind: 'select', path: 'role', label: 'Role in a meal', options: vocab.recipeRoles },
        { kind: 'multi', path: 'cuisines', label: 'Cuisines', options: vocab.cuisines },
        { kind: 'multi', path: 'mealSlots', label: 'Meals', options: vocab.mealSlots },
        { kind: 'multi', path: 'tags', label: 'Tags', options: vocab.recipeTags },
      ],
    },
    {
      title: 'Ingredients',
      fields: [
        {
          kind: 'ingredients',
          path: 'ingredients',
          label: 'Ingredients (raw grams for the whole batch)',
          help: 'Nutrition, diet type, Jain flag and allergens are computed from these on save.',
        },
        { kind: 'number', path: 'cookedYieldGrams', label: 'Cooked weight of the batch (g)', min: 1, step: 1 },
        { kind: 'number', path: 'yieldServings', label: 'Servings in the batch', min: 0.5, step: 0.5 },
        { kind: 'number', path: 'prepMinutes', label: 'Preparation (minutes)', min: 0, step: 1 },
      ],
    },
    { title: 'Method', fields: [{ kind: 'localizedList', path: 'steps', label: 'Steps', itemLabel: 'Step' }] },
    { title: 'Servings', fields: [servings] },
  ],
  achievements: [
    {
      title: 'Badge',
      fields: [
        { kind: 'localized', path: 'title', label: 'Title' },
        { kind: 'localized', path: 'description', label: 'Description', multiline: true },
        { kind: 'select', path: 'category', label: 'Category', options: vocab.achievementCategories },
        { kind: 'text', path: 'icon', label: 'Icon', help: 'Icon name, lowercase with dashes (e.g. dumbbell)' },
      ],
    },
    {
      title: 'Earned when',
      fields: [
        { kind: 'select', path: 'metric', label: 'Metric', options: vocab.achievementMetrics },
        { kind: 'number', path: 'threshold', label: 'Threshold', min: 1, step: 1 },
      ],
    },
  ],
};

/** A blank document for a new item (the key is added from the form). */
export const NEW_ITEM: Record<ContentType, Record<string, unknown>> = {
  exercises: {
    name: { en: '' },
    aliases: [],
    primaryMuscles: [],
    secondaryMuscles: [],
    movementPattern: vocab.movementPatterns[0],
    equipment: [],
    location: ['gym', 'home'],
    difficulty: 1,
    impact: 'low',
    mechanics: 'compound',
    unilateral: false,
    trackingType: 'reps',
    contraindicationTags: [],
    instructions: [{ en: '' }],
    cues: [{ en: '' }],
    commonMistakes: [{ en: '' }],
    regressions: [],
    progressions: [],
    alternatives: [],
  },
  foods: {
    name: { en: '' },
    aliases: [],
    category: vocab.foodCategories[0],
    dietType: 'vegetarian',
    jainFriendly: false,
    allergens: [],
    flags: [],
    costTier: 1,
    servings: [{ key: '100g', label: { en: '100 g', hi: '100 ग्राम' }, grams: 100, default: true }],
    per100g: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fibreG: 0, sugarG: 0, sodiumMg: 0 },
    quality: { source: 'estimated', grade: 'C', reference: '' },
    uncertaintyPct: 25,
  },
  recipes: {
    name: { en: '' },
    aliases: [],
    cuisines: [],
    mealSlots: ['lunch', 'dinner'],
    tags: [],
    role: 'main',
    ingredients: [],
    cookedYieldGrams: 500,
    yieldServings: 2,
    servings: [{ key: '100g', label: { en: '100 g', hi: '100 ग्राम' }, grams: 100, default: true }],
    prepMinutes: 20,
    steps: [{ en: '' }],
  },
  achievements: {
    category: 'workouts',
    metric: vocab.achievementMetrics[0],
    threshold: 1,
    icon: 'star',
    title: { en: '' },
    description: { en: '' },
  },
};

/** Display name of a content item (its English name or title). */
export function itemName(data: unknown): string {
  const d = (data ?? {}) as { name?: { en?: string }; title?: { en?: string } };
  return d.name?.en || d.title?.en || '';
}
