import { getDict, labels } from '@/i18n';
import { num } from '@/lib/format';
import type { Locale } from '@/lib/locale';
import type { FoodDetail } from '@/lib/public-api';
import styles from '@/app/[lang]/(site)/library.module.css';

type Nutrients = FoodDetail['per100g'];

const ROWS: {
  key: keyof Nutrients;
  label: 'energy' | 'protein' | 'carbs' | 'fat' | 'fibre' | 'sugar' | 'sodium';
  unit: string;
  digits: number;
}[] = [
  { key: 'kcal', label: 'energy', unit: 'kcal', digits: 0 },
  { key: 'proteinG', label: 'protein', unit: 'g', digits: 1 },
  { key: 'carbsG', label: 'carbs', unit: 'g', digits: 1 },
  { key: 'fatG', label: 'fat', unit: 'g', digits: 1 },
  { key: 'fibreG', label: 'fibre', unit: 'g', digits: 1 },
  { key: 'sugarG', label: 'sugar', unit: 'g', digits: 1 },
  { key: 'sodiumMg', label: 'sodium', unit: 'mg', digits: 0 },
];

/** Nutrients per default serving and per 100 g, as an accessible data table. */
export function NutritionTable({ locale, food, caption }: { locale: Locale; food: FoodDetail; caption: string }) {
  const d = getDict(locale);
  const names = labels(locale).macros;
  return (
    <table className={styles.nutrition}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{d.foods.nutrient}</th>
          <th scope="col">
            {d.foods.perServing}
            <br />
            <span className="muted">{food.serving.label}</span>
          </th>
          <th scope="col">{d.foods.per100g}</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r.key}>
            <th scope="row">{names[r.label]}</th>
            <td>
              {num(locale, food.perServing[r.key], r.digits)} {r.unit}
            </td>
            <td>
              {num(locale, food.per100g[r.key], r.digits)} {r.unit}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** schema.org NutritionInformation for the default serving. */
export function nutritionLd(food: FoodDetail) {
  const n = food.perServing;
  return {
    '@type': 'NutritionInformation',
    servingSize: food.serving.label,
    ...(n.kcal !== null ? { calories: `${Math.round(n.kcal)} calories` } : {}),
    proteinContent: `${n.proteinG} g`,
    carbohydrateContent: `${n.carbsG} g`,
    fatContent: `${n.fatG} g`,
    fiberContent: `${n.fibreG} g`,
    sugarContent: `${n.sugarG} g`,
    sodiumContent: `${Math.round(n.sodiumMg)} mg`,
  };
}
