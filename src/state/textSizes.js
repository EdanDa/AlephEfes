// Relative to the reader's browser font size. Keep the existing preference keys.
export const TEXT_SIZES = Object.freeze({ sm: 1, md: 1.125, lg: 1.25, xl: 1.5, xxl: 1.75 });
const sizes = Object.keys(TEXT_SIZES);

export function nextTextSize(current) {
    return sizes[(sizes.indexOf(current) + 1) % sizes.length];
}
