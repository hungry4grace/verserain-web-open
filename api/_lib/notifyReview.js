// "等你審核" notices (a map place, a 愛心行動 pool or its cash appeal, a reading
// contest) are snapshots written when the thing was submitted. Read back as
// they are, they keep asking the admin to review long after someone has.
// withReviewStatus tags each one with the thing's CURRENT status, so the 🔔
// list can say 已通過 instead of showing 去審核 forever.
//
// lookups: { place(id), pool(id), contest(id) } → the stored record or null.
// A thing that no longer exists is 'gone'. If a lookup fails, the items come
// back untouched — the inbox must still load.

const REVIEW_KINDS = {
  place_submitted: { idKey: 'placeId', lookup: 'place' },
  pool_submitted: { idKey: 'poolId', lookup: 'pool' },
  contest_submitted: { idKey: 'contestId', lookup: 'contest' },
};

function statusOf(item, record) {
  if (!record) return 'gone';
  if (item.kind === 'pool_submitted' && item.cash) return (record.cashAppeal && record.cashAppeal.status) || 'gone';
  return record.status || 'pending';
}

export async function withReviewStatus(items, lookups) {
  const wanted = new Map(); // `${lookup}:${id}` → { lookup, id }
  for (const it of items) {
    const spec = REVIEW_KINDS[it && it.kind];
    const id = spec && it[spec.idKey];
    if (id) wanted.set(`${spec.lookup}:${id}`, { lookup: spec.lookup, id: String(id) });
  }
  if (!wanted.size) return items;
  let found;
  try {
    const entries = await Promise.all([...wanted].map(async ([key, { lookup, id }]) => [key, await lookups[lookup](id)]));
    found = new Map(entries);
  } catch {
    return items;
  }
  return items.map((it) => {
    const spec = REVIEW_KINDS[it && it.kind];
    const id = spec && it[spec.idKey];
    if (!id) return it;
    return { ...it, reviewStatus: statusOf(it, found.get(`${spec.lookup}:${id}`)) };
  });
}
