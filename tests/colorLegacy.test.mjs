// 12-14a (owner 12/14/26: "match the CCI chart- ALL COLORS NEED TO MATCH"): every color hex = the manufacturer chart;
// a saved quote carries the hex, so every OLDER hex must still read back as the SAME color name.
import test from "node:test"
import assert from "node:assert/strict"
import { COLOR_LEGACY_HEX, legacyHex, sameColorHex } from "../src/lib/colorLegacy.js"
import { CA_COLORS, CCI_COLORS, matchSavedColor, paletteFor } from "../src/lib/colorSheetHtml.js"

// [name, hex before 12-14a, hex now]
const CCI = [
  ["White", "#F2F1EA", "#D8D7D5"], // 12-14b owner pick
  ["Galvalume", "#B9BCBB", "#B8BDC2"],
  ["Black", "#1D1E20", "#1A1917"],
  ["Quaker Gray", "#57534A", "#4E4943"],
  ["Pewter Gray", "#8A8A88", "#8B837C"],
  ["Earth Brown", "#74472A", "#614434"],
  ["Evergreen", "#2C5745", "#374B3C"],
  ["Slate Blue", "#4A7191", "#4A6273"],
  ["King Blue", "#2591CE", "#3A82AF"],
  ["Cardinal Red", "#D8291D", "#C62B1D"],
  ["Barn Red", "#A63A20", "#91351E"],
  ["Merlot", "#5C2320", "#711C1E"],
  ["Burgundy", "#46201F", "#3B1D1A"],
  ["Tan", "#B18F6C", "#A18467"],
  ["Clay", "#A8977E", "#9B8974"],
  ["Sandstone", "#D2C4A0", "#CCBC9E"],
  ["Pebble Beige", "#DBD1B0", "#CCBC9F"],
]
const CA = [
  ["Charcoal", "#6B6360", "#615B5D"],
  ["Light Gray", "#9EA5A8", "#9997A0"],
  ["Black", "#1A1A1A", "#0E0F10"],
  ["Cocoa Brown", "#5C3A2E", "#61443F"],
  ["Light Stone", "#C9B99A", "#C9B6AA"],
  ["Ivory", "#EDD5C0", "#E7CCBD"],
  ["Sahara Tan", "#B8956A", "#B59480"],
  ["Clay", "#9E8880", "#968883"],
  ["Hawaiian Blue", "#3A6B8A", "#496D83"],
  ["Barn Red", "#7D3030", "#873F39"],
  ["Bright White", "#DDDDE8", "#D5D0D7"],
  ["Arctic White", "#CFD0C6", "#CFD0C6"],
  ["Ivy Green", "#1E4D3A", "#1A4339"],
  ["Bright Red", "#BC1E2D", "#9E282A"],
  ["Burnished Slate", "#555A4A", "#5A534D"],
  ["Galvalume", "#B8BDC2", "#B8BDC2"],
  ["Burgundy", "#4A1E2A", "#58353B"],
  ["Copper Penny", "#C47F2A", "#B87333"],
]
// [name, hex before 8/25/26]
const CCI_PRE825 = [
  ["White", "#F4F1EC"],
  ["Galvalume", "#B8BDC2"],
  ["Black", "#1A1A1A"],
  ["Quaker Gray", "#52524F"],
  ["Pewter Gray", "#7A7D7F"],
  ["Earth Brown", "#4F3A2E"],
  ["Evergreen", "#1F4231"],
  ["Slate Blue", "#3A5E7A"],
  ["King Blue", "#1B7AB4"],
  ["Cardinal Red", "#D62A1F"],
  ["Barn Red", "#A2392B"],
  ["Merlot", "#5D2A2E"],
  ["Burgundy", "#4B1A23"],
  ["Tan", "#B7986A"],
  ["Clay", "#A99172"],
  ["Sandstone", "#CCBC9D"],
  ["Pebble Beige", "#D6C8A5"],
]

test("the color sheet palettes carry today's chart hexes", () => {
  for (const [n, , h] of CCI) assert.equal(CCI_COLORS.find((c) => c.n === n).h, h, n)
  for (const [n, , h] of CA) assert.equal(CA_COLORS.find((c) => c.n === n).h, h, n)
})

test("a saved quote's older hex -> the same color name (CCI: before 12/14 and before 8/25; CA: before 12/14)", () => {
  const cci = paletteFor("CCI").list, ca = paletteFor("CA").list
  for (const [n, o, h] of CCI) { assert.equal(matchSavedColor(cci, o).n, n, n + " " + o); assert.equal(matchSavedColor(cci, h).n, n); assert.equal(matchSavedColor(cci, o.toLowerCase()).n, n) }
  for (const [n, o] of CCI_PRE825) assert.equal(matchSavedColor(cci, o).n, n, n + " " + o)
  for (const [n, o, h] of CA) { assert.equal(matchSavedColor(ca, o).n, n, n + " " + o); assert.equal(matchSavedColor(ca, h).n, n) }
  // CA Galvalume / Black: the CCI map must not move them (they used to be CCI pre-8/25 hexes too)
  assert.equal(matchSavedColor(ca, "#B8BDC2").n, "Galvalume")
  assert.equal(matchSavedColor(ca, "#1A1A1A").n, "Black")
  assert.equal(matchSavedColor(ca, "#CFD0C6").n, "Arctic White")
  assert.equal(matchSavedColor(cci, "TBD"), null)
  assert.equal(matchSavedColor(cci, ""), null)
})

test("legacyHex / sameColorHex", () => {
  assert.equal(legacyHex("cci", "#57534a"), CCI.find((r) => r[0] === "Quaker Gray")[2])
  assert.equal(legacyHex("CA", "#555A4A"), CA.find((r) => r[0] === "Burnished Slate")[2])
  assert.equal(legacyHex("CCI", CCI[0][2]), null) // today's hex is not an older one
  assert.ok(sameColorHex("#57534A", CCI.find((r) => r[0] === "Quaker Gray")[2]))
  assert.ok(!sameColorHex("#57534A", "#4A6273"))
  // every new hex is unique (Galvalume: one silver for both makers, 12-14b), and never an older hex of another color
  assert.equal(CCI.find((r) => r[0] === "Galvalume")[2], CA.find((r) => r[0] === "Galvalume")[2])
  const now = [...CCI, ...CA].map((r) => r[2]), uniq = [...CCI, ...CA.filter((r) => r[0] !== "Galvalume")].map((r) => r[2])
  assert.equal(new Set(uniq).size, uniq.length)
  for (const m of [COLOR_LEGACY_HEX.CCI, COLOR_LEGACY_HEX.CA]) for (const h of now) assert.ok(!(h in m), h + " is a legacy key")
})

import { quoteToSeed } from "../src/lib/designSeed.js"

test("design link seed: a quote's color reads the same page color with its older hex and with today's (CCI and CA)", () => {
  const base = { btype: "standard", bw: "24", bl: "30", bh: "10", wfg: "Closed", wbg: "Closed", wle: "Closed", wre: "Closed" }
  const seed = (mfr, h) => { const r = quoteToSeed({ mfr, fields: { ...base, cr: h, cw: h, ct: h } }); assert.ok(r.ok, r.reason); return { c: r.seed.design.colors, notes: r.notes.filter((n) => /color/i.test(n)) } }
  for (const [n, o, h] of CCI) { const a = seed("CCI", o), b = seed("CCI", h); assert.deepEqual(a.c, b.c, n); assert.deepEqual(a.notes, b.notes, n); assert.equal(b.notes.length, 0, n + ": " + b.notes) }
  for (const [n, o] of CCI_PRE825) assert.deepEqual(seed("CCI", o).c, seed("CCI", CCI.find((r) => r[0] === n)[2]).c, n)
  for (const [n, o, h] of CA) { const a = seed("CA", o), b = seed("CA", h); assert.deepEqual(a.c, b.c, n); assert.deepEqual(a.notes, b.notes, n) }
})
