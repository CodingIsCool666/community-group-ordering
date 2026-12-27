// Positions in the three-by-three sheet of decorative, generic dish illustrations.
const illustrations: ReadonlyArray<[RegExp, string]> = [
  [/餛飩|馄饨|雲吞|云吞|\bwontons?\b/i, '0% 50%'],
  [/餃子|饺子|水餃|水饺|煎餃|煎饺|\bdumplings?\b/i, '0% 0%'],
  [/菜包|肉包|包子|饅頭|馒头|\bbuns?\b|\bbao(zi)?\b/i, '50% 0%'],
  [/餡餅|馅饼|肉餅|肉饼|\bmeat pies?\b/i, '100% 0%'],
  [/蔥油餅|葱油饼|scallion pancakes?/i, '50% 50%'],
  [/小黃瓜|小黄瓜|cucumber salad/i, '100% 50%'],
  [/湯麵|汤面|牛肉[麵面]|拌[麵面]|\bnoodles?\b/i, '0% 100%'],
  [/紅豆[糕餅]|红豆[糕饼]|red bean cakes?/i, '50% 100%'],
  [/韭菜盒|chive pockets?/i, '100% 100%'],
];

export const dishIllustration = (name: string) =>
  illustrations.find(([pattern]) => pattern.test(name))?.[1];
