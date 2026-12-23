/** A value from the address. When it is there twice, the first one counts. */
export const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;
