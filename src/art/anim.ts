/**
 * Pulo do Saci numa perna só: sobe e desce em arco, estica no ar
 * e amassa (squash) ao tocar o chão.
 */
export function hop(phase: number, height: number) {
  const s = Math.abs(Math.sin(phase)); // 0 = no chão, 1 = no alto
  const squash = Math.pow(1 - s, 8); // pico só no instante do pouso
  return {
    lift: s * height,
    sx: 1 + squash * 0.22 - s * 0.06,
    sy: 1 - squash * 0.22 + s * 0.08,
    shadow: 1 - s * 0.35,
  };
}
