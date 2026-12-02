/** Narrows a value that passed a `required` validator. */
export function requiredValue<T>(value: T | null): T {
  if (value === null) {
    throw new Error('A required field passed validation without a value');
  }
  return value;
}

/** Trims text and turns blank input into `undefined`, so optional fields are omitted from requests. */
export function optionalText(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
