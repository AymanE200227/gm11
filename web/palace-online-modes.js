export const palaceOnlineModes = Object.freeze({ pool: 2, xo4: 2, chess: 2, parcheesi: 4 });
export const isPalaceOnline = kind => Object.hasOwn(palaceOnlineModes, kind);
export const xoFourLines = [
  ...Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => r * 4 + c)),
  ...Array.from({ length: 4 }, (_, c) => Array.from({ length: 4 }, (_, r) => r * 4 + c)),
  [0, 5, 10, 15], [3, 6, 9, 12],
];
