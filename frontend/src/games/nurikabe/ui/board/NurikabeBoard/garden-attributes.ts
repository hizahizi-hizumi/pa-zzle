export const CELL_ATTRIBUTE = "data-cell";
export const CLUE_ATTRIBUTE = "data-nurikabe-clue";
export const ISLAND_MARK_ATTRIBUTE = "data-island-mark";
/** 壁の面。値は、直前に変わったマスを除いた `settled` か、すべての `all`。 */
export const WALLS_ATTRIBUTE = "data-nurikabe-walls";
/** 直前の1手で替わる前の、壁と庭の印。 */
export const PREVIOUS_GARDEN_ATTRIBUTE = "data-nurikabe-previous";
/** 完成の姿に替わる前の、囲み終えた庭の面とマスの線と数字と印。 */
export const BEFORE_CLEAR_ATTRIBUTE = "data-nurikabe-before-clear";
