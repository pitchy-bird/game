// Bird colours and outfits, unlocked with stars. Nothing is ever sold.
export const BIRD_COLORS = [
  { id: 'yellow', stars: 0, body: '#ffc933', light: '#ffdd85', wing: '#ff9f43', az: 'Sarı', en: 'Yellow' },
  { id: 'blue', stars: 4, body: '#5bb8ff', light: '#9bd4ff', wing: '#2f7fe0', az: 'Mavi', en: 'Blue' },
  { id: 'pink', stars: 9, body: '#ff8fb5', light: '#ffc0d6', wing: '#e85a8c', az: 'Çəhrayı', en: 'Pink' },
  { id: 'green', stars: 16, body: '#5fd68c', light: '#a5edc0', wing: '#27a65d', az: 'Yaşıl', en: 'Green' },
  { id: 'purple', stars: 25, body: '#a98bff', light: '#cfbdff', wing: '#7450e0', az: 'Bənövşəyi', en: 'Purple' },
  { id: 'red', stars: 45, body: '#ff7a6b', light: '#ffb8a8', wing: '#d93f3f', az: 'Qırmızı', en: 'Red' },
  { id: 'white', stars: 65, body: '#f4f7ff', light: '#ffffff', wing: '#b9c7e6', az: 'Ağ', en: 'White' },
  { id: 'gold', stars: 100, body: '#f2b01e', light: '#fff0b3', wing: '#b97a00', az: 'Qızıl', en: 'Gold' },
];

export const OUTFITS = [
  { id: 'none', stars: 0, az: 'Sadə', en: 'Plain' },
  { id: 'party', stars: 2, az: 'Bayram papağı', en: 'Party hat' },
  { id: 'glasses', stars: 6, az: 'Eynək', en: 'Glasses' },
  { id: 'bow', stars: 12, az: 'Kəpənək qalstuk', en: 'Bow tie' },
  { id: 'headphones', stars: 20, az: 'Qulaqlıq', en: 'Headphones' },
  { id: 'tophat', stars: 30, az: 'Maestro papağı', en: 'Maestro hat' },
  { id: 'crown', stars: 40, az: 'Tac', en: 'Crown' },
  { id: 'scarf', stars: 52, az: 'Şərf', en: 'Scarf' },
  { id: 'flowers', stars: 60, az: 'Çiçək çələngi', en: 'Flower wreath' },
  { id: 'shades', stars: 72, az: 'Gün eynəyi', en: 'Sunglasses' },
  { id: 'violin', stars: 85, az: 'Balaca skripka', en: 'Little violin' },
];

/** What became available when the star total went from `before` to `after`. */
export const newRewards = (before, after) => [...BIRD_COLORS, ...OUTFITS].filter((r) => r.stars > before && r.stars <= after);
