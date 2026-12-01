const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Checked before a query so a malformed id is a 404, not a database error
export const isUuid = (id: string) => UUID_PATTERN.test(id)
