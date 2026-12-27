import { type CsvRow, formatCsv } from "./csv";

describe("formatCsv", () => {
  const rows: CsvRow[] = [
    { seed: "a,b", size: 5 },
    { seed: 'c"d', level: null, solved: true },
  ];

  test("行によって項目が違っても、すべての項目を列にすること", () => {
    const csv = formatCsv(rows);

    expect(csv).toBe('seed,size,level,solved\n"a,b",5,,\n"c""d",,,true\n');
  });
});
