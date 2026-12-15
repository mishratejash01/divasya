// ============================================================================
//  DIVASYA · Reports — birth details → a computed chart (server only)
//  Geocodes the place and casts the kundli. A place that cannot be found is
//  an error the person can fix, never a silent fall back to Delhi: a chart
//  for the wrong city is a wrong Lagna.
// ============================================================================

import { geocodePlace } from "../geocode";
import { computeKundli } from "../kundli/index";
import type { BirthInput } from "./input";
import type { PersonChart } from "./match";

export async function resolvePerson(input: BirthInput): Promise<PersonChart | null> {
  const geo = await geocodePlace(input.place);
  if (!geo) return null;
  const kundli = await computeKundli({ dob: input.dob, tob: input.tob, lat: geo.lat, lon: geo.lon, tz: geo.tz });
  return { input, placeLabel: geo.display || input.place, kundli };
}
