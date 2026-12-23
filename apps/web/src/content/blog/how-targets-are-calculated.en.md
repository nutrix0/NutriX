---
title: How NutriX calculates your calorie and protein targets
description: The formulas behind your daily targets — Mifflin-St Jeor, activity factors, goal adjustments and the safety limits that keep them sensible.
date: 2026-12-23
---

Most apps give you a calorie number and expect you to trust it. NutriX shows its working. Here is exactly how your targets are calculated, and the limits that stop them from becoming extreme.

## Step 1: energy at rest

Your **basal metabolic rate (BMR)** is the energy your body uses at complete rest. NutriX uses the **Mifflin-St Jeor equation**, which studies have found to be among the more accurate estimates for adults:

- Men: 10 × weight (kg) + 6.25 × height (cm) − 5 × age + 5
- Women: 10 × weight (kg) + 6.25 × height (cm) − 5 × age − 161

If you choose “prefer not to say” for sex, we use the average of the two constants and widen the error band, rather than guessing.

## Step 2: your normal day

BMR is multiplied by an **activity factor** to estimate maintenance — the calories that keep your weight steady:

| Activity level | Factor |
| -------------- | ------ |
| Mostly sitting | 1.2    |
| Light activity | 1.375  |
| Moderate       | 1.55   |
| Active         | 1.725  |
| Very active    | 1.9    |

This is an estimate. Real maintenance can be about 13% higher or lower, so NutriX shows it as a range, and your weight trend over the following weeks tells us more than any formula can.

## Step 3: your goal

- **Weight or fat loss**: a planned pace of about 0.4–0.5 kg a week, never more than 0.75 kg a week or 1% of your body weight a week, and never a deficit of more than 20% of maintenance (25% at a BMI of 30 or more).
- **Muscle gain**: about 250 kcal above maintenance.
- **Weight gain**: about 400 kcal above maintenance.
- **Fitness, endurance or mobility**: maintenance.

Targets are rounded _up_ to the nearest 10 kcal, so rounding never makes a deficit deeper.

## The floors that never move

Whatever the maths says, your calorie target never goes below your BMR, or below 1,200 kcal for women and 1,500 kcal for men. If the floor sits above maintenance, the plan stays at maintenance and activity does the work. If your BMI is under 18.5, NutriX doesn’t plan a weight-loss deficit at all.

## Protein

Protein is set per kilogram of body weight, by goal: about 1.2 g/kg for general fitness, 1.6 g/kg for weight loss and 1.8 g/kg for fat loss or muscle gain. It is capped at 2.2 g/kg and at 35% of calories. If your health answers call for it, protein stays at the ICMR-NIN recommended amount of 0.83 g/kg.

The rest of your calories are split between carbohydrates and fats, with a fibre target and a daily water target between 2 and 4.5 litres.

## When health comes first

If you choose to answer the optional health questions, the answers can change your targets: a condition may rule out a deficit, keep intensity low, or suggest you speak with a doctor first. Those answers are encrypted and used only with your separate consent, which you can withdraw at any time.

## Tested, not just written down

The calculations are plain, deterministic code: the same inputs always give the same targets. Automated tests run thousands of random profiles and check that no floor is ever broken, no deficit exceeds its cap and every number adds up.

> These targets are a starting point, not a prescription. If you have a medical condition, are pregnant or take medication, talk to your doctor before changing how you eat or exercise.
