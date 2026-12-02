export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;

/** Mirrors the backend's PasswordConstraints.PATTERN so the form rejects what the API would. */
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()\-_=+])[A-Za-z\d@$!%*?&#^()\-_=+]{8,}$/;

export const PASSWORD_HINT =
  'At least 8 characters with an uppercase letter, a lowercase letter, a digit and a special character';
