// Save local provisório. Depois vira save na nuvem (Supabase).
const GOLD_KEY = 'ldm_gold';

export function loadGold(): number {
  return Number(localStorage.getItem(GOLD_KEY) ?? 0) || 0;
}

export function addGold(amount: number): number {
  const total = loadGold() + amount;
  localStorage.setItem(GOLD_KEY, String(total));
  return total;
}
