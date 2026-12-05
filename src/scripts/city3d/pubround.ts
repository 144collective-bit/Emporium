/*
 * A round at the Brook & Lantern's bar (docs/pub-inside-plan.md, the owner's pick, 2026-12-05): bought for a few Dorras
 * (a game price, booked as Drinks in the Vault's ledger), nothing carried away; walked up to at the bar's end
 * (pubroom.ts `BAR_SPOT`), the toast and the cheer index.ts's. DOM-free, tested in tests/pubroom.test.ts; loaded when
 * he first orders, so the boot doesn't carry it.
 */
import { pay, type BuyResult, type TycoonSave } from './tycoon';

/** What a round costs, in Dorras, and the level it needs */
export const ROUND = { price: 300, level: 1 } as const;
/** Buy a round (free play: on the house) */
export const orderRound = (s: TycoonSave): BuyResult => pay(s, ROUND.price, ROUND.level, 'drinks');
