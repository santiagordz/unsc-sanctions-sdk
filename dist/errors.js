/**
 * unsc-sanctions-sdk – error classes.
 */
/** Base class for all errors thrown by this SDK. */
export class UNSCError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = "UNSCError";
    }
}
/** Thrown when an argument or option has an invalid value. */
export class UNSCValidationError extends UNSCError {
    /** Name of the invalid parameter, when known. */
    param;
    /** The invalid value that was provided. */
    value;
    constructor(message, param, value) {
        super(message);
        this.name = "UNSCValidationError";
        this.param = param;
        this.value = value;
    }
}
/** Thrown when the UN server returns an unexpected HTTP status. */
export class UNSCHTTPError extends UNSCError {
    status;
    url;
    constructor(status, message, 
    /** URL that was requested. */
    url) {
        super(message);
        this.status = status;
        this.url = url;
        this.name = "UNSCHTTPError";
    }
}
//# sourceMappingURL=errors.js.map