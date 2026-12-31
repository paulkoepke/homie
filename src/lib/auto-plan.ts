interface PlannedDay {
  date: string
  meal?: { recipe_id: string }
}

export interface AutoPlan {
  /** Days from today on that have no meal yet. */
  freeDates: string[]
  /** Recipes that are neither archived nor planned in this week. */
  recipeIds: string[]
}

/** What can be planned in a week without having a meal twice. */
export function autoPlanOptions(
  days: PlannedDay[],
  recipes: { id: string; archived_at: string | null }[],
  today: string,
): AutoPlan {
  const planned = new Set(days.map((day) => day.meal?.recipe_id))
  return {
    freeDates: days.filter((day) => !day.meal && day.date >= today).map((day) => day.date),
    recipeIds: recipes
      .filter((recipe) => !recipe.archived_at && !planned.has(recipe.id))
      .map((recipe) => recipe.id),
  }
}

/**
 * A random recipe for every free day, each one at most once. They come from the third that was not
 * planned for the longest time, so that weeks still differ. Recipes that never were go first.
 */
export function pickMeals(
  { freeDates, recipeIds }: AutoPlan,
  history: { date: string; recipe_id: string }[],
): { date: string; recipe_id: string }[] {
  const lastDates = new Map<string, string>()
  for (const { date, recipe_id } of history) {
    if (date > (lastDates.get(recipe_id) ?? '')) lastDates.set(recipe_id, date)
  }
  const lastDate = (id: string) => lastDates.get(id) ?? ''
  // Shuffled first, because the sorting keeps the order of recipes with the same date.
  const oldest = shuffle(recipeIds).sort((a, b) => lastDate(a).localeCompare(lastDate(b)))
  const pool = oldest.slice(0, Math.max(freeDates.length, Math.ceil(oldest.length / 3)))
  const picked = shuffle(pool)
  return freeDates.slice(0, picked.length).map((date, index) => ({ date, recipe_id: picked[index] }))
}

function shuffle<T>(items: T[]): T[] {
  const left = [...items]
  return items.map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0])
}
