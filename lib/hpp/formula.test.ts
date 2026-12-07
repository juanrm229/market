import { test } from "node:test";
import assert from "node:assert/strict";
import { Workbook, type ApiSheet } from "./workbook.ts";
import { XError } from "./formula.ts";

/** Workbook mini: sheet "S" dengan sel sesuai peta {A1: nilai | "=rumus"}. */
function wbOf(cells: Record<string, number | string | boolean>, names: Record<string, string> = {}): Workbook {
  const rowData: { values: { userEnteredValue?: { formulaValue: string }; effectiveValue?: { numberValue?: number; stringValue?: string; boolValue?: boolean } }[] }[] = [];
  for (const [a1, v] of Object.entries(cells)) {
    const m = /^([A-Z]+)(\d+)$/.exec(a1)!;
    const c = m[1].charCodeAt(0) - 65;
    const r = Number(m[2]) - 1;
    (rowData[r] ??= { values: [] }).values[c] = typeof v === "string" && v.startsWith("=") ? { userEnteredValue: { formulaValue: v } } : { effectiveValue: typeof v === "number" ? { numberValue: v } : typeof v === "boolean" ? { boolValue: v } : { stringValue: v } };
  }
  for (const row of rowData) if (row) for (let i = 0; i < row.values.length; i++) row.values[i] ??= {};
  const wb = new Workbook();
  wb.todayFixed = 46000;
  wb.ingestSheet({ properties: { title: "S", sheetId: 1 }, data: [{ rowData: rowData.map((r) => r ?? { values: [] }) }] } as ApiSheet);
  wb.ingestNames(Object.entries(names).map(([name, ref]) => {
    const m = /^([A-Z]+)(\d+)$/.exec(ref)!;
    const c = m[1].charCodeAt(0) - 65;
    const r = Number(m[2]) - 1;
    return { name, range: { sheetId: 1, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: c, endColumnIndex: c + 1 } };
  }));
  return wb;
}
const val = (wb: Workbook, a1: string) => {
  const v = wb.get("S", a1);
  return v instanceof XError ? v.code : v;
};

test("aritmetika, presedensi, persen, ^ dan unary minus", () => {
  const wb = wbOf({ A1: "=2+3*4", A2: "=(2+3)*4", A3: "=10%*50", A4: "=-2^2", A5: "=2^3^2", A6: "=10/4", A7: "=1/0", A8: '="a"&1&TRUE' });
  assert.equal(val(wb, "A1"), 14);
  assert.equal(val(wb, "A2"), 20);
  assert.equal(val(wb, "A3"), 5);
  assert.equal(val(wb, "A4"), 4); // sama seperti Excel/Sheets
  assert.equal(val(wb, "A5"), 64);
  assert.equal(val(wb, "A6"), 2.5);
  assert.equal(val(wb, "A7"), "#DIV/0!");
  assert.equal(val(wb, "A8"), "a1TRUE");
});

test("AND/OR berhenti di argumen penentu (short-circuit), IF malas", () => {
  const wb = wbOf({ B1: "", A1: '=OR(NOT(ISNUMBER(B1)),ABS(B1)<=1)', A2: '=AND(FALSE,ABS("x")>1)', A3: "=IF(TRUE,1,1/0)", A4: "=IFERROR(1/0,7)" });
  assert.equal(val(wb, "A1"), true);
  assert.equal(val(wb, "A2"), false);
  assert.equal(val(wb, "A3"), 1);
  assert.equal(val(wb, "A4"), 7);
});

test("pembulatan: ROUNDUP/ROUNDDOWN/ROUND dengan digit negatif dan galat floating point", () => {
  const wb = wbOf({ A1: "=ROUNDUP(4101,-2)", A2: "=ROUNDDOWN(8899,-2)", A3: "=ROUNDUP(1.1*100,0)", A4: "=ROUND(2.5,0)", A5: "=ROUND(-2.5,0)", A6: "=ROUNDUP(-1.2,0)" });
  assert.equal(val(wb, "A1"), 4200);
  assert.equal(val(wb, "A2"), 8800);
  assert.equal(val(wb, "A3"), 110); // 1.1*100 = 110.00000000000001
  assert.equal(val(wb, "A4"), 3);
  assert.equal(val(wb, "A5"), -3);
  assert.equal(val(wb, "A6"), -2);
});

test("perbandingan pada 15 digit signifikan", () => {
  const wb = wbOf({ A1: "=0.1+0.2=0.3", A2: "=ABS(0.10000000000000009)<=0.1", A3: '="A"="a"', A4: "=1<\"a\"" });
  assert.equal(val(wb, "A1"), true);
  assert.equal(val(wb, "A2"), true);
  assert.equal(val(wb, "A3"), true);
  assert.equal(val(wb, "A4"), true); // angka < teks
});

test("operasi array menjaga sel kosong (bukan #N/A) dan SUMPRODUCT", () => {
  const wb = wbOf({ A1: "x", A2: "y", A3: "x", B1: 10, B2: 20, B3: 30, C1: "", D1: '=SUMPRODUCT((A1:A3="x")*(C1:C3="z"),B1:B3)', D2: '=SUMPRODUCT((A1:A3="x")*(1),B1:B3)', D3: '=SUMPRODUCT(--(A1:A3="x"),B1:B3)' });
  assert.equal(val(wb, "D1"), 0);
  assert.equal(val(wb, "D2"), 40);
});

test("SUMIF/SUMIFS/COUNTIF/AVERAGEIFS dengan kriteria operator & wildcard", () => {
  const wb = wbOf({ A1: "apel", A2: "apricot", A3: "jeruk", B1: 1, B2: 2, B3: 3, E1: '=SUMIF(A1:A3,"ap*",B1:B3)', E2: '=COUNTIF(B1:B3,">1")', E3: '=SUMIFS(B1:B3,A1:A3,"<>jeruk",B1:B3,">=2")', E4: '=AVERAGEIFS(B1:B3,A1:A3,"ap*")' });
  assert.equal(val(wb, "E1"), 3);
  assert.equal(val(wb, "E2"), 2);
  assert.equal(val(wb, "E3"), 2);
  assert.equal(val(wb, "E4"), 1.5);
});

test("INDEX/MATCH (eksak, wildcard, kolom penuh) dan nama bernama", () => {
  const wb = wbOf({ A1: "k1", A2: "k2", A3: "k3", B1: 100, B2: 200, B3: 300, D1: '=INDEX(B:B,MATCH("K2",A:A,0))', D2: '=MATCH("k*",A1:A3,0)', D3: "=MATCH(250,B1:B3,1)", D4: "=Harga*2", Z1: 21 }, { Harga: "Z1" });
  assert.equal(val(wb, "D1"), 200);
  assert.equal(val(wb, "D2"), 1);
  assert.equal(val(wb, "D3"), 2);
  assert.equal(val(wb, "D4"), 42);
});

test("override + reset menghitung ulang rantai formula", () => {
  const wb = wbOf({ A1: 100, B1: "=A1*2", C1: "=B1+1" });
  assert.equal(val(wb, "C1"), 201);
  wb.setOverride("S", 0, 0, 500);
  wb.reset();
  assert.equal(val(wb, "C1"), 1001);
  wb.clearOverrides();
  wb.reset();
  assert.equal(val(wb, "C1"), 201);
});

test("rumus tak didukung dibekukan pada nilai sheet; referensi melingkar → #REF!", () => {
  const wb = wbOf({ A1: '=IMPORTRANGE("x","y")', B1: "=A1", C1: "=D1", D1: "=C1" });
  assert.equal(val(wb, "B1"), null); // nilai terakhir sheet tidak ada → kosong
  assert.equal(val(wb, "C1"), "#REF!");
  assert.ok(wb.frozen.get("IMPORTRANGE"));
});

test("TEXT: angka, persen dan tanggal", () => {
  const wb = wbOf({ A1: '=TEXT(12345.678,"#,##0")', A2: '=TEXT(0.1234,"0.0%")', A3: '=TEXT(46339,"dd-mm-yyyy")' });
  assert.equal(val(wb, "A1"), "12,346");
  assert.equal(val(wb, "A2"), "12.3%");
  assert.equal(val(wb, "A3"), "13-11-2026");
});
