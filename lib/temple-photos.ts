// Temple photos kept with the app (public/temples/photos), from the team's
// "temple images" document. They show only where the database has no photos of
// its own for that temple, so photos added to Supabase later take over.
//
// Keys: Live Darshan temple ids, and Sacred Sites temple ids.
export type TemplePhoto = { url: string; credit?: string };

const p = (id: string): TemplePhoto[] => [{ url: `/temples/photos/${id}.webp` }];

export const TEMPLE_PHOTOS: Record<string, TemplePhoto[]> = {
  // Live Darshan
  kashi: p("kashi"), mahakal: p("mahakal"), shirdi: p("shirdi"), siddhi: p("siddhi"),
  somnath: p("somnath"), dwarka: p("dwarka"), ayodhya: p("ayodhya"), kedarnath: p("kedarnath"),
  rameshwaram: p("rameshwaram"), jagannath: p("jagannath"),
  // Sacred Sites (Punjab)
  "durgiana-temple-amritsar": p("durgiana-temple-amritsar"),
  "mukteshwar-mahadev-temple-mukerian": p("mukteshwar-mahadev-temple-mukerian"),
};

/** The database's photos when it has any, otherwise the app's own. */
export const photosFor = <T extends { url: string }>(id: string, fromDb: T[] | null | undefined): (T | TemplePhoto)[] =>
  fromDb && fromDb.length ? fromDb : TEMPLE_PHOTOS[id] ?? [];
