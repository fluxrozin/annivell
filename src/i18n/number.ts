/** 「1,234」。3桁ごとに区切る。 */
export const n = (value: number): string => value.toString().replace(/\B(?=(\d{3})+$)/g, ',');
