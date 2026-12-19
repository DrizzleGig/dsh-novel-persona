/**
 * Stable error codes for dsh-novel-persona.
 * Tools and the UI branch on `code`, never on message text.
 */
export const ERROR_CODES = Object.freeze({
  BAD_ARGS: "bad-args",
  BAD_DIR: "bad-dir",
  DIR_NOT_FOUND: "dir-not-found",
  NOT_FOUND: "not-found",
  CONFLICT: "conflict",
  CONFLICT_REVISION: "conflict-revision",
  IO_ERROR: "io-error",
  PARSE_FAILED: "parse-failed",
  UNSUPPORTED_FORMAT: "unsupported-format",
  ENCODING_REQUIRED: "encoding-required",
  EMPTY_TEXT: "empty-text",
  FILE_TOO_LARGE: "file-too-large",
  PATH_ESCAPE: "path-escape",
  WEB_UNAVAILABLE: "web-unavailable",
  BROWSER_UNAVAILABLE: "browser-unavailable",
  WEB_FAILED: "web-failed",
  MODEL_UNAVAILABLE: "model-unavailable",
  MODEL_FAILED: "model-failed",
  MODEL_BAD_JSON: "model-bad-json",
  JOB_BUSY: "job-busy",
  JOB_CANCELED: "job-canceled",
  SNAPSHOT_INVALID: "snapshot-invalid",
  TAG_PACK_INVALID: "tag-pack-invalid",
  STORAGE_CORRUPT: "storage-corrupt",
});

export class PersonaError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {unknown} [details]
   */
  constructor(code, message, details) {
    super(message);
    this.name = "PersonaError";
    this.code = code;
    this.details = details;
  }
}

/**
 * @param {string} code
 * @param {string} message
 * @param {unknown} [details]
 * @returns {never}
 */
export function fail(code, message, details) {
  throw new PersonaError(code, message, details);
}
