import { expect, it } from 'vitest'
import { autoPlanOptions, pickMeals } from './auto-plan'

const recipe = (id: string, archived_at: string | null = null) => ({ id, archived_at })
const days = [
  { date: '2027-01-04' },
  { date: '2027-01-05', meal: { recipe_id: 'chili' } },
  { date: '2027-01-06' },
  { date: '2027-01-07' },
]

it('leaves out past and planned days, archived recipes and those of this week', () => {
  const recipes = [recipe('chili'), recipe('pizza'), recipe('old', '2026-12-01T00:00:00Z')]
  expect(autoPlanOptions(days, recipes, '2027-01-06')).toEqual({
    freeDates: ['2027-01-06', '2027-01-07'],
    recipeIds: ['pizza'],
  })
})

it('gives every free day a different recipe', () => {
  const recipeIds = ['a', 'b', 'c']
  const meals = pickMeals({ freeDates: ['2027-01-06', '2027-01-07'], recipeIds }, [])
  expect(meals.map((meal) => meal.date)).toEqual(['2027-01-06', '2027-01-07'])
  expect(new Set(meals.map((meal) => meal.recipe_id)).size).toBe(2)
  expect(recipeIds).toEqual(expect.arrayContaining(meals.map((meal) => meal.recipe_id)))
})

it('prefers recipes that were not planned for a long time', () => {
  const recipeIds = ['recent', 'coming', 'old', 'never', 'older', 'last week']
  const history = [
    { date: '2026-10-01', recipe_id: 'old' },
    { date: '2026-09-01', recipe_id: 'older' },
    { date: '2026-12-20', recipe_id: 'recent' },
    { date: '2026-08-01', recipe_id: 'recent' },
    { date: '2027-01-12', recipe_id: 'coming' },
    { date: '2026-12-30', recipe_id: 'last week' },
  ]
  const pick = (freeDates: string[]) =>
    pickMeals({ freeDates, recipeIds }, history).map((meal) => meal.recipe_id)
  for (let run = 0; run < 50; run++) {
    expect(['never', 'older']).toContain(pick(['2027-01-06'])[0])
    expect(pick(['2027-01-05', '2027-01-06', '2027-01-07']).sort()).toEqual(['never', 'old', 'older'])
  }
})
