// Run: node shared/node/game-formulas.test.mjs. Expected values are the examples printed on meowdb's formula pages.
import assert from "node:assert/strict";
import { fallDamage, shieldGuardChance, walkSpeed, climbSpeed, boostedTier, animationTime, monsterHitChance, damageTaken, avoidFromStats, knockbackAirtime } from "../js/game-formulas.mjs";

assert.equal(fallDamage(44), 0); assert.equal(fallDamage(45), 24); assert.equal(fallDamage(60), 28); assert.equal(fallDamage(120), 33); assert.equal(fallDamage(355), 36);
assert.equal(Math.round(shieldGuardChance(50) * 1000) / 10, 9.1);
assert.equal(walkSpeed(100), 150); assert.equal(climbSpeed(100), 120); assert.equal(walkSpeed(140), 200);
assert.equal(boostedTier(6, true), 4);
assert.equal(knockbackAirtime().sameHeight, 0.27);
assert.equal(avoidFromStats(30, 12), 17);
assert.equal(animationTime([300, 300, 200], 6).nativeMs, 800);
// more avoid never raises the hit chance; a stronger monster hits more
const h = (eva, acc = 100) => monsterHitChance({ playerLevel: 50, mobLevel: 50, mobAcc: acc, playerEva: eva });
assert.ok(h(0) >= h(50) && h(50) >= h(200)); assert.ok(h(50, 200) >= h(50, 100)); assert.ok(h(0) <= 1 && h(1e6) >= 0.08);
// damage: defence lowers it, never below 1
const d = (def) => damageTaken({ mobAttack: 500, def, playerLevel: 50 });
assert.ok(d(0) > d(300) && d(300) > d(3000)); assert.equal(damageTaken({ mobAttack: 1, def: 5000, playerLevel: 50 }), 1);
console.log("game-formulas: all passed");
