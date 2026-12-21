/**
 * unsc-sanctions-sdk – error classes.
 */

/** Base class for all errors thrown by this SDK. */
export class UNSCError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "UNSCError";
  }
}

/** Thrown when an argument or option has an invalid value. */
export class UNSCValidationError extends UNSCError {
  /** Name of the invalid parameter, when known. */
  readonly param?: string;
  /** The invalid value that was provided. */
  readonly value?: unknown;

  constructor(message: string, param?: string, value?: unknown) {
    super(message);
    this.name = "UNSCValidationError";
    this.param = param;
    this.value = value;
  }
}

/** Thrown when the UN server returns an unexpected HTTP status. */
export class UNSCHTTPError extends UNSCError {
  constructor(
    public readonly status: number,
    message: string,
    /** URL that was requested. */
    public readonly url?: string
  ) {
    super(message);
    this.name = "UNSCHTTPError";
  }
}
