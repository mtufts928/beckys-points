/*
 * Starter recipes: simple, lower-sodium, lighter, and chosen to be gentler on
 * kidneys (lower potassium/phosphorus ingredients, no added salt, modest protein).
 * Nutrition per serving is an ESTIMATE from standard ingredient values.
 * Points are calculated by the app's approximate formula.
 */
export const STARTER_RECIPES = [
  { id: 'r-eggwhite-scramble', name: 'Egg White Scramble with Peppers and Onion', meal: 'breakfast', serves: 1, servingDesc: '1 plate',
    ingredients: ['4 egg whites (or 1 cup carton egg whites)', '1/4 red bell pepper, diced', '2 Tbsp onion, diced', '1 tsp olive oil', 'Black pepper and dried parsley'],
    steps: ['Warm the oil in a nonstick pan over medium heat.', 'Cook pepper and onion 3 minutes until soft.', 'Add egg whites and stir gently until set.', 'Season with pepper and parsley. No salt needed.'],
    nutrition: { calories: 120, satFatG: 0.7, sugarG: 3, proteinG: 15, fiberG: 1, sodiumMg: 220, potassiumMg: 290, phosphorusMg: 30 } },
  { id: 'r-blueberry-cream-wheat', name: 'Cream of Wheat with Blueberries', meal: 'breakfast', serves: 1, servingDesc: '1 bowl',
    ingredients: ['3 Tbsp cream of wheat (dry)', '1 cup water', '1/3 cup blueberries', '1 tsp honey', 'Pinch of cinnamon'],
    steps: ['Bring water to a boil, whisk in cream of wheat.', 'Simmer 2–3 minutes, stirring.', 'Top with blueberries, honey and cinnamon.'],
    nutrition: { calories: 170, satFatG: 0.1, sugarG: 10, proteinG: 4, fiberG: 2, sodiumMg: 5, potassiumMg: 70, phosphorusMg: 45 } },
  { id: 'r-chicken-salad-cranberry', name: 'Cranberry Apple Chicken Salad', meal: 'lunch', serves: 2, servingDesc: '1 cup',
    ingredients: ['6 oz cooked chicken breast, diced', '1 small apple, diced', '2 Tbsp dried cranberries', '1 celery stalk, diced', '3 Tbsp light mayonnaise', '1 tsp lemon juice', 'Lettuce leaves to serve'],
    steps: ['Mix everything except lettuce in a bowl.', 'Chill 15 minutes.', 'Serve on lettuce leaves or low-sodium crackers.'],
    nutrition: { calories: 250, satFatG: 1.5, sugarG: 13, proteinG: 26, fiberG: 2, sodiumMg: 240, potassiumMg: 330, phosphorusMg: 210 } },
  { id: 'r-turkey-lettuce-wraps', name: 'Ginger Turkey Lettuce Wraps', meal: 'lunch', serves: 4, servingDesc: '3 wraps',
    ingredients: ['1 lb 99% lean ground turkey', '1 Tbsp fresh ginger, grated', '2 cloves garlic, minced', '1 Tbsp low-sodium soy sauce', '1 cup shredded cabbage', '1 carrot, shredded', '12 butter lettuce leaves'],
    steps: ['Brown turkey in a nonstick pan, breaking it up.', 'Add ginger and garlic, cook 1 minute.', 'Stir in cabbage, carrot and soy sauce; cook 3 minutes.', 'Spoon into lettuce leaves.'],
    nutrition: { calories: 160, satFatG: 0.5, sugarG: 2, proteinG: 28, fiberG: 1.5, sodiumMg: 230, potassiumMg: 380, phosphorusMg: 230 } },
  { id: 'r-lemon-herb-chicken', name: 'Lemon Herb Baked Chicken', meal: 'dinner', serves: 4, servingDesc: '4 oz chicken',
    ingredients: ['4 small boneless chicken breasts (4 oz each)', '1 lemon (zest and juice)', '1 Tbsp olive oil', '1 tsp garlic powder', '1 tsp dried oregano', 'Black pepper'],
    steps: ['Heat oven to 400°F.', 'Rub chicken with oil, lemon, garlic powder, oregano and pepper.', 'Bake 20–25 minutes until 165°F inside.', 'Rest 5 minutes before slicing.'],
    nutrition: { calories: 180, satFatG: 0.9, sugarG: 0.5, proteinG: 26, fiberG: 0.3, sodiumMg: 75, potassiumMg: 360, phosphorusMg: 240 } },
  { id: 'r-baked-cod-green-beans', name: 'Baked Cod with Green Beans', meal: 'dinner', serves: 2, servingDesc: '1 fillet + 1 cup beans',
    ingredients: ['2 cod fillets (5 oz each)', '2 cups green beans, trimmed', '2 tsp olive oil', '1 tsp dill', 'Lemon wedges', 'Black pepper'],
    steps: ['Heat oven to 425°F.', 'Toss green beans with half the oil on a sheet pan; roast 8 minutes.', 'Add cod, brush with remaining oil, sprinkle dill and pepper.', 'Roast 10–12 minutes until fish flakes. Serve with lemon.'],
    nutrition: { calories: 190, satFatG: 0.7, sugarG: 3, proteinG: 27, fiberG: 3, sodiumMg: 110, potassiumMg: 520, phosphorusMg: 250 } },
  { id: 'r-garlic-pasta-zucchini', name: 'Garlic Pasta with Zucchini', meal: 'dinner', serves: 4, servingDesc: '1 1/4 cups',
    ingredients: ['8 oz spaghetti', '2 small zucchini, sliced', '2 Tbsp olive oil', '3 cloves garlic, sliced', '2 Tbsp grated Parmesan', 'Basil and black pepper'],
    steps: ['Cook pasta in unsalted water; save 1/2 cup water.', 'Sauté garlic in oil 1 minute, add zucchini and cook 4 minutes.', 'Toss with pasta, a splash of pasta water, Parmesan, basil and pepper.'],
    nutrition: { calories: 300, satFatG: 1.6, sugarG: 4, proteinG: 9, fiberG: 3, sodiumMg: 50, potassiumMg: 300, phosphorusMg: 130 } },
  { id: 'r-apple-cabbage-slaw', name: 'Apple Cabbage Slaw', meal: 'snacks', serves: 4, servingDesc: '1 cup',
    ingredients: ['3 cups shredded cabbage', '1 apple, cut in matchsticks', '2 Tbsp apple cider vinegar', '1 Tbsp olive oil', '1 tsp honey', 'Black pepper'],
    steps: ['Whisk vinegar, oil, honey and pepper.', 'Toss with cabbage and apple.', 'Chill 10 minutes.'],
    nutrition: { calories: 75, satFatG: 0.5, sugarG: 9, proteinG: 1, fiberG: 2.5, sodiumMg: 15, potassiumMg: 180, phosphorusMg: 25 } },
  { id: 'r-berry-crisp', name: 'Warm Berry Apple Crisp Cup', meal: 'snacks', serves: 4, servingDesc: '1 small cup',
    ingredients: ['1 apple, diced', '1 cup mixed berries', '1/3 cup rolled oats', '1 Tbsp butter, melted', '1 Tbsp brown sugar', '1/2 tsp cinnamon'],
    steps: ['Heat oven to 375°F.', 'Divide fruit into 4 small ramekins.', 'Mix oats, butter, sugar and cinnamon; sprinkle on top.', 'Bake 20 minutes until bubbling.'],
    nutrition: { calories: 120, satFatG: 1.8, sugarG: 11, proteinG: 1.5, fiberG: 3, sodiumMg: 2, potassiumMg: 120, phosphorusMg: 45 } },
];

export const MEAL_IDEAS = [
  { meal: 'breakfast', text: 'Egg white scramble + a slice of white toast + a small apple' },
  { meal: 'lunch', text: 'Turkey lettuce wraps + apple cabbage slaw' },
  { meal: 'dinner', text: 'Lemon herb chicken + white rice + green beans' },
  { meal: 'snacks', text: 'Berries, grapes, or unsalted rice cakes with a little honey' },
];
