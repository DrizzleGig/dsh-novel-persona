/**
 * Cordis service dependencies, shared by both halves.
 * `web` is declared because discover/learn need ctx.web; a host without it
 * still mounts the panel and reports web-unavailable.
 */
export const TOOL_INJECT = ["tools", "llm", "agentDefaultModel", "web"];
export const REMOTE_INJECT = ["agents", "workingDirectory", "typert", "llm", "web"];
