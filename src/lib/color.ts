/** A poster's most characterful colour (not its most common, which is usually black). Used for its glow. */
export function glowOf(px: ArrayLike<number>, channels: number) {
  const bins = Array.from({ length: 18 }, () => [0, 0, 0, 0]), all = [0, 0, 0], total = px.length / channels;
  for (let i = 0; i < px.length; i += channels) {
    const r = px[i], g = px[i + 1], b = px[i + 2], max = Math.max(r, g, b), c = max - Math.min(r, g, b);
    all[0] += r; all[1] += g; all[2] += b;
    if (c < 34 || max < 60) continue;
    const hue = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4, w = (c / 255) ** 1.6, bin = bins[Math.min(17, Math.floor(hue * 3))];
    bin[0] += r * w; bin[1] += g * w; bin[2] += b * w; bin[3] += w;
  }
  const top = bins.reduce((a, b) => (b[3] > a[3] ? b : a));
  let c = top[3] > total * 0.012 ? top.slice(0, 3).map((v) => v / top[3]) : all.map((v) => v / total);
  const max = Math.max(...c, 1);
  if (max < 120) c = c.map((v) => (v * 120) / max);
  return c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
