import type { components } from '@nutrix/api';

type S = components['schemas'];

export type Nutrients = S['Nutrients'];
export type NutritionDisplay = S['NutritionDisplay'];
export type NutritionDay = S['NutritionDay'];
export type DayMeal = NutritionDay['meals'][number];
export type PlannedMeal = NonNullable<NutritionDay['planned']>['meals'][number];
export type PlannedItem = PlannedMeal['items'][number];
export type FoodLogEntry = S['FoodLogEntry'];
export type WaterLogEntry = NutritionDay['water']['entries'][number];
export type MealPlan = S['MealPlan'];
export type MealPlanDay = MealPlan['days'][number];
export type MealPlanMeal = MealPlanDay['meals'][number];
export type MealPlanItem = MealPlanMeal['items'][number];
export type FoodSearchItem = S['FoodSearchItem'];
export type FoodItemSummary = S['FoodItemSummary'];
export type FoodDetail = S['UserFoodDetail'];
export type DetailServing = FoodDetail['servings'][number];
export type RecentItem = S['RecentFoods']['items'][number];
export type MealAlternatives = S['MealAlternatives'];
export type ShoppingList = S['ShoppingList'];
export type NutritionHistory = S['NutritionHistory'];
export type SyncRequest = S['NutritionSyncRequest'];
export type SyncResult = S['NutritionSyncResult'];
export type FoodSyncEntry = NonNullable<SyncRequest['foodEntries']>[number];
export type WaterSyncEntry = NonNullable<SyncRequest['waterEntries']>[number];
export type FoodSyncResult = SyncResult['foodResults'][number];
export type WaterSyncResult = SyncResult['waterResults'][number];
export type MealSlot = FoodLogEntry['slot'];
export type DietType = FoodSearchItem['dietType'];
export type Allergen = FoodSearchItem['allergens'][number];
export type FoodCategory = NonNullable<FoodSearchItem['category']>;
export type IssueReason = NonNullable<FoodSearchItem['reasons']>[number];

export const MEAL_SLOTS: readonly MealSlot[] = [
  'breakfast',
  'mid_morning',
  'lunch',
  'evening_snack',
  'dinner',
  'bedtime',
];

export const NUTRIENT_KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG', 'fibreG', 'sugarG', 'sodiumMg'] as const;
