// UTC seconds only, matching the dated lab evidence. Treat windows as [start, end).
function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return NaN;
  const n = Date.parse(value);
  return Number.isFinite(n) && new Date(n).toISOString() === value.replace('Z','.000Z') ? n : NaN;
}
export function clearWindow(batch, notice) {
  const start = timestamp(batch?.bookEnd), end = timestamp(batch?.deliveryEnd);
  const a = timestamp(notice?.starts), b = timestamp(notice?.ends);
  return batch?.bulletin === 'M-17' && notice?.synthetic === true && notice?.centre === 'B' &&
    timestamp(notice.issuedAt) <= timestamp(batch.asOf) && start < end && a < b &&
    (b <= start || end <= a);
}
