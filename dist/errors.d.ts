/**
 * unsc-sanctions-sdk – error classes.
 */
/** Base class for all errors thrown by this SDK. */
export declare class UNSCError extends Error {
    constructor(message: string, options?: {
        cause?: unknown;
    });
}
/** Thrown when an argument or option has an invalid value. */
export declare class UNSCValidationError extends UNSCError {
    /** Name of the invalid parameter, when known. */
    readonly param?: string;
    /** The invalid value that was provided. */
    readonly value?: unknown;
    constructor(message: string, param?: string, value?: unknown);
}
/** Thrown when the UN server returns an unexpected HTTP status. */
export declare class UNSCHTTPError extends UNSCError {
    readonly status: number;
    /** URL that was requested. */
    readonly url?: string | undefined;
    constructor(status: number, message: string, 
    /** URL that was requested. */
    url?: string | undefined);
}
//# sourceMappingURL=errors.d.ts.map