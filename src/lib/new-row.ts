/** Ids are chosen on the device, so that a row can be changed before it is sent. */
export function newRow() {
  return { id: crypto.randomUUID(), created_at: new Date().toISOString() }
}
