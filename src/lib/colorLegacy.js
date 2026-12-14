// colorLegacy.js — every older on-screen hex of a manufacturer's color -> today's hex of the SAME color.
// A mirror of COLOR_LEGACY_HEX in the quote program (public/build/quote-builder.html, 12-14a). Saved quotes store the
// color as its hex (cr / cw / ct / cwn), so whatever reads a saved quote's color goes through here and keeps its NAME.
// CCI: the 2026-08-25 resample + 12-14a (the CCI color chart photo); CA: 12-14a (CA Master Price Book 7/16/26 p23).
// Plain JS, no imports (node-testable).

export const COLOR_LEGACY_HEX = {
  CCI: {
    '#F4F1EC': '#D4D3D0', '#B8BDC2': '#97918B', '#1A1A1A': '#1A1917', '#52524F': '#4E4943',
    '#7A7D7F': '#8B837C', '#4F3A2E': '#614434', '#1F4231': '#374B3C', '#3A5E7A': '#4A6273',
    '#1B7AB4': '#3A82AF', '#D62A1F': '#C62B1D', '#A2392B': '#91351E', '#5D2A2E': '#711C1E',
    '#4B1A23': '#3B1D1A', '#B7986A': '#A18467', '#A99172': '#9B8974', '#CCBC9D': '#CCBC9E',
    '#D6C8A5': '#CCBC9F', '#F2F1EA': '#D4D3D0', '#B9BCBB': '#97918B', '#1D1E20': '#1A1917',
    '#57534A': '#4E4943', '#8A8A88': '#8B837C', '#74472A': '#614434', '#2C5745': '#374B3C',
    '#4A7191': '#4A6273', '#2591CE': '#3A82AF', '#D8291D': '#C62B1D', '#A63A20': '#91351E',
    '#5C2320': '#711C1E', '#46201F': '#3B1D1A', '#B18F6C': '#A18467', '#A8977E': '#9B8974',
    '#D2C4A0': '#CCBC9E', '#DBD1B0': '#CCBC9F',
  },
  CA: {
    '#6B6360': '#615B5D', '#9EA5A8': '#9997A0', '#1A1A1A': '#0E0F10', '#5C3A2E': '#61443F',
    '#C9B99A': '#C9B6AA', '#EDD5C0': '#E7CCBD', '#B8956A': '#B59480', '#9E8880': '#968883',
    '#3A6B8A': '#496D83', '#7D3030': '#873F39', '#DDDDE8': '#D5D0D7', '#1E4D3A': '#1A4339',
    '#BC1E2D': '#9E282A', '#555A4A': '#5A534D', '#B8BDC2': '#CACACA', '#4A1E2A': '#58353B',
    '#C47F2A': '#B87333',
  },
}

const up = (h) => String(h ?? '').trim().toUpperCase()

/** Today's hex for an older hex of this manufacturer ('CCI' / 'CA'); null when it is not one. */
export function legacyHex(mfr, hex) {
  const m = COLOR_LEGACY_HEX[up(mfr)] || {}
  return m[up(hex)] || null
}

/** Same color: equal hexes, or one is an older hex of the other (either manufacturer). */
export function sameColorHex(a, b) {
  const x = up(a), y = up(b)
  if (x === y) return true
  return [COLOR_LEGACY_HEX.CCI, COLOR_LEGACY_HEX.CA].some((m) => m[x] === y || m[y] === x)
}
