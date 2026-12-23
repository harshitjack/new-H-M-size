export type Gender = "women" | "men";
export type Category = "T-shirts" | "Tops";
export type FitPreference = "slim" | "regular" | "loose";

export type SizeRange = {
  size: string;
  chestMin: number;
  chestMax: number;
  waistMin: number;
  waistMax: number;
};

export type BrandChart = {
  brand: string;
  gender: Gender;
  category: Category;
  sizes: SizeRange[];
  source: "SAMPLE" | "DATABASE";
  sourceLink?: string;
  incomplete?: boolean;
};

const womenSizes: SizeRange[] = [
  { size: "XS", chestMin: 76, chestMax: 82, waistMin: 60, waistMax: 66 },
  { size: "S", chestMin: 82, chestMax: 88, waistMin: 66, waistMax: 72 },
  { size: "M", chestMin: 88, chestMax: 94, waistMin: 72, waistMax: 78 },
  { size: "L", chestMin: 94, chestMax: 102, waistMin: 78, waistMax: 86 },
  { size: "XL", chestMin: 102, chestMax: 110, waistMin: 86, waistMax: 94 },
  { size: "XXL", chestMin: 110, chestMax: 118, waistMin: 94, waistMax: 102 },
];

const menSizes: SizeRange[] = [
  { size: "XS", chestMin: 84, chestMax: 90, waistMin: 70, waistMax: 76 },
  { size: "S", chestMin: 90, chestMax: 96, waistMin: 76, waistMax: 82 },
  { size: "M", chestMin: 96, chestMax: 102, waistMin: 82, waistMax: 88 },
  { size: "L", chestMin: 102, chestMax: 108, waistMin: 88, waistMax: 94 },
  { size: "XL", chestMin: 108, chestMax: 114, waistMin: 94, waistMax: 100 },
  { size: "XXL", chestMin: 114, chestMax: 120, waistMin: 100, waistMax: 106 },
];

const brands = ["Zara", "H&M", "Uniqlo", "Mango", "Westside"];

export const SAMPLE_CHARTS: BrandChart[] = brands.flatMap((brand, brandIndex) =>
  (["women", "men"] as const).flatMap((gender) =>
    (["T-shirts", "Tops"] as const).map((category) => {
      const base = gender === "women" ? womenSizes : menSizes;
      const offset = brandIndex % 3 === 1 ? 2 : brandIndex % 3 === 2 ? -2 : 0;
      return {
        brand,
        gender,
        category,
        source: "SAMPLE" as const,
        sizes: base.map((range) => ({
          size: range.size,
          chestMin: range.chestMin + offset,
          chestMax: range.chestMax + offset,
          waistMin: range.waistMin + offset,
          waistMax: range.waistMax + offset,
        })),
      };
    }),
  ),
);

export const BRANDS = brands;

export function getChart(brand: string, gender: Gender, category: Category) {
  return SAMPLE_CHARTS.find(
    (chart) =>
      chart.brand === brand &&
      chart.gender === gender &&
      chart.category === category,
  );
}

export function findClosestSizes(sizes: SizeRange[], chest: number, waist: number) {
  if (!sizes.length) return { primary: undefined, alternative: undefined, isBetween: false };

  const score = (range: SizeRange) => {
    const chestGap = Math.max(range.chestMin - chest, 0, chest - range.chestMax);
    const waistGap = Math.max(range.waistMin - waist, 0, waist - range.waistMax);
    return Math.hypot(chestGap, waistGap);
  };
  const exact = sizes
    .map((range, index) => ({ range, index }))
    .filter(({ range }) =>
      chest >= range.chestMin &&
      chest <= range.chestMax &&
      waist >= range.waistMin &&
      waist <= range.waistMax,
    )
    .sort((a, b) => score(a.range) - score(b.range));

  if (exact.length) {
    return { primary: exact[0].range, alternative: undefined, isBetween: false };
  }

  const closest = sizes
    .map((range, index) => ({ range, index, score: score(range) }))
    .sort((a, b) => a.score - b.score);
  const first = closest[0];
  const adjacentIndex = [first.index - 1, first.index + 1].find((index) => {
    const adjacent = sizes[index];
    if (!adjacent) return false;
    const lower = sizes[Math.min(index, first.index)];
    const upper = sizes[Math.max(index, first.index)];
    return chest >= Math.min(lower.chestMin, upper.chestMin) &&
      chest <= Math.max(lower.chestMax, upper.chestMax) &&
      waist >= Math.min(lower.waistMin, upper.waistMin) &&
      waist <= Math.max(lower.waistMax, upper.waistMax);
  });
  const second = adjacentIndex === undefined
    ? undefined
    : closest.find(({ index }) => index === adjacentIndex);
  return {
    primary: first.range,
    alternative: second?.range,
    isBetween: Boolean(second),
  };
}
