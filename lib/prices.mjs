// What the tokens would cost at API prices. Dollars per million tokens, read on 23 December 2026 from
// platform.claude.com/docs/en/about-claude/pricing and developers.openai.com/api/docs/pricing. Standard rates: no batch, fast mode or discount.
// [input, 5 minute cache write, 1 hour cache write, cache read, output]
const claude = (i, read, o) => [i, i * 1.25, i * 2, read, o], gpt = (i, read, o) => [i, i, i, read, o];
const RATES = {
  'claude-fable-5-2': claude(8, 0.2, 40), 'claude-fable-5-1': claude(10, 0.25, 50), 'claude-fable-5': claude(10, 1, 50),
  'claude-opus-5-6': claude(4, 0.2, 20), 'claude-opus-5-5': claude(4, 0.2, 20), 'claude-opus-5': claude(5, 0.5, 25),
  'claude-opus-4-8': claude(5, 0.5, 25), 'claude-opus-4-7': claude(5, 0.5, 25), 'claude-opus-4-6': claude(5, 0.5, 25), 'claude-opus-4-5': claude(5, 0.5, 25), 'claude-opus-4-1': claude(15, 1.5, 75), 'claude-opus-4': claude(15, 1.5, 75),
  'claude-sonnet-5-6': claude(2, 0.1, 10), 'claude-sonnet-5-5': claude(2, 0.1, 10), 'claude-sonnet-5': claude(2, 0.2, 10), 'claude-sonnet-4-6': claude(3, 0.3, 15), 'claude-sonnet-4-5': claude(3, 0.3, 15), 'claude-sonnet-4': claude(3, 0.3, 15),
  'claude-haiku-5-5': claude(0.1, 0.01, 0.5), 'claude-haiku-4-5': claude(1, 0.1, 5),
  'gpt-6.3-astra': gpt(8, 0.4, 40), 'gpt-6.2-astra': gpt(8, 0.4, 40), 'gpt-6-astra': gpt(10, 1, 50), 'gpt-6.2-sol': gpt(2, 0.1, 10), 'gpt-6.1-sol': gpt(2, 0.1, 10), 'gpt-6-sol': gpt(2, 0.2, 10), 'gpt-6.1-terra': gpt(1, 0.05, 5), 'gpt-6-luna': gpt(0.1, 0.01, 0.5),
  'gpt-5.6-sol': gpt(5, 0.5, 30), 'gpt-5.6-terra': gpt(2, 0.2, 12), 'gpt-5.6-luna': gpt(0.2, 0.02, 1.2), 'gpt-5.5': gpt(5, 0.5, 30), 'gpt-5.4': gpt(2.5, 0.25, 15), 'gpt-5.4-mini': gpt(0.75, 0.075, 4.5), 'gpt-5.3-codex': gpt(1.75, 0.175, 14), 'gpt-5.2': gpt(1.75, 0.175, 14), 'gpt-5.1': gpt(1.25, 0.125, 10),
};
// longer prompts cost more on some models: [tokens in the prompt, times the input, times the output]
const LONG = (m) => (m === 'claude-haiku-5-5' ? [1e5, 5, 5] : /^gpt-(6|5\.[456])/.test(m) && m !== 'gpt-5.4-mini' ? [272e3, 2, 1.5] : null);

// adds one request to a bill { usd, blind }. blind: tokens of models without a price here
export function addCost(bill, model, tokens) {
  const m = String(model || '').replace(/-\d{8}$/, ''), r = Object.hasOwn(RATES, m) ? RATES[m] : null;
  if (!r) { bill.blind += tokens.reduce((a, n) => a + n, 0); return; }
  const l = LONG(m), far = l && tokens[0] + tokens[1] + tokens[2] + tokens[3] > l[0];
  tokens.forEach((n, i) => { bill.usd += (n * r[i] * (far ? l[i === 4 ? 2 : 1] : 1)) / 1e6; });
}
// nothing rather than a number that is too low: 0 when over 5% of the tokens have no price
export const total = (bill, tokens) => (bill.blind > tokens * 0.05 ? 0 : Math.round(bill.usd));
