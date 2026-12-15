// The Swiss Ephemeris data files in ./ephe (Astrodienst's sepl/semo/seas_18.se1,
// built from NASA JPL DE441) must be what serves every calculation. Without them
// the provider silently drops to the Moshier approximation, which is what
// production ran on before these files were added.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getEphemeris, computeChart } from "@/lib/astro/engine";

test("the engine runs on the Swiss Ephemeris data files, not Moshier", async () => {
  const eph = await getEphemeris();
  assert.equal(eph.precision, "swisseph");
  assert.equal(eph.timingGrade, true);
});

test("the golden instant still matches (Sun 87.8466°, 2026-07-14 12:00 UT)", async () => {
  const chart = await computeChart(new Date(Date.UTC(2026, 6, 14, 12, 0, 0)), 17.385, 78.4867);
  const errArcsec = Math.abs(chart.positions.sun.lon - 87.8466) * 3600;
  assert.ok(errArcsec < 1, `Sun off by ${errArcsec.toFixed(2)}″`);
});
