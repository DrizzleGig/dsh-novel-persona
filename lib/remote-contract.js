/**
 * Typert remote contract for the persona sidebar.
 * Mirrored in client.js — keep both copies in sync.
 */

const scalar = (validate) => ({
  parse(value) {
    validate(value);
    return value;
  },
  safeParse(value) {
    try {
      validate(value);
      return { success: true, data: value };
    } catch (error) {
      return { success: false, error };
    }
  },
});

const sessionIdSchema = scalar((v) => {
  if (typeof v !== "string" || v.length === 0) throw new Error("sessionId must be a non-empty string");
});
const jsonObjectSchema = scalar((v) => {
  if (v === null || typeof v !== "object" || Array.isArray(v)) throw new Error("options must be a JSON object");
});
const resultSchema = scalar((v) => {
  if (v === null || typeof v !== "object") throw new Error("result must be a JSON object");
});

const codec = (typeSymbol, schema) => ({ mode: "strict", typeSymbol, create: () => schema });
const param = (name, schema) => ({ name, wire: name, source: "json", codec: codec(name, schema) });
const invocation = (method, params) => ({
  id: `dsh-novel-persona#personaPanel/${method}`,
  namespace: "personaPanel",
  service: "personaPanel",
  method,
  invocation: { kind: "direct" },
  parameters: [param("sessionId", sessionIdSchema), ...params],
  result: codec("PersonaResult", resultSchema),
});

export const DESCRIPTORS = [
  invocation("status", []),
  invocation("panelSummary", [param("options", jsonObjectSchema)]),
  invocation("listProjects", []),
  invocation("createProject", [param("options", jsonObjectSchema)]),
  invocation("updateProject", [param("options", jsonObjectSchema)]),
  invocation("deleteProject", [param("options", jsonObjectSchema)]),
  invocation("listCards", [param("options", jsonObjectSchema)]),
  invocation("getCard", [param("options", jsonObjectSchema)]),
  invocation("saveCard", [param("options", jsonObjectSchema)]),
  invocation("deleteCard", [param("options", jsonObjectSchema)]),
  invocation("listTags", [param("options", jsonObjectSchema)]),
  invocation("getTag", [param("options", jsonObjectSchema)]),
  invocation("saveTag", [param("options", jsonObjectSchema)]),
  invocation("deleteTag", [param("options", jsonObjectSchema)]),
  invocation("listConstraints", [param("options", jsonObjectSchema)]),
  invocation("saveConstraint", [param("options", jsonObjectSchema)]),
  invocation("deleteConstraint", [param("options", jsonObjectSchema)]),
  invocation("conflicts", [param("options", jsonObjectSchema)]),
  invocation("listCraft", [param("options", jsonObjectSchema)]),
  invocation("confirmCraft", [param("options", jsonObjectSchema)]),
  invocation("brief", [param("options", jsonObjectSchema)]),
  invocation("check", [param("options", jsonObjectSchema)]),
  invocation("reviewHit", [param("options", jsonObjectSchema)]),
  invocation("chapterModel", [param("options", jsonObjectSchema)]),
  invocation("extractChanges", [param("options", jsonObjectSchema)]),
  invocation("decideChange", [param("options", jsonObjectSchema)]),
  invocation("exportSnapshot", [param("options", jsonObjectSchema)]),
  invocation("previewSnapshot", [param("options", jsonObjectSchema)]),
  invocation("listSnapshots", [param("options", jsonObjectSchema)]),
  invocation("diffSnapshots", [param("options", jsonObjectSchema)]),
  invocation("importText", [param("options", jsonObjectSchema)]),
  invocation("importFile", [param("options", jsonObjectSchema)]),
  invocation("importPath", [param("options", jsonObjectSchema)]),
  invocation("scanFolder", [param("options", jsonObjectSchema)]),
  invocation("startFolderImport", [param("options", jsonObjectSchema)]),
  invocation("listWorks", [param("options", jsonObjectSchema)]),
  invocation("listSearches", [param("options", jsonObjectSchema)]),
  invocation("discover", [param("options", jsonObjectSchema)]),
  invocation("addManualSearch", [param("options", jsonObjectSchema)]),
  invocation("fetchUrl", [param("options", jsonObjectSchema)]),
  invocation("browserLogin", [param("options", jsonObjectSchema)]),
  invocation("browserStatus", []),
  invocation("browserCapture", [param("options", jsonObjectSchema)]),
  invocation("browserSearch", [param("options", jsonObjectSchema)]),
  invocation("browserCaptureBatch", [param("options", jsonObjectSchema)]),
  invocation("listCaptures", [param("options", jsonObjectSchema)]),
  invocation("browserStop", []),
  invocation("learn", [param("options", jsonObjectSchema)]),
  invocation("jobStatus", [param("options", jsonObjectSchema)]),
  invocation("cancelJob", [param("options", jsonObjectSchema)]),
  invocation("listJobs", [param("options", jsonObjectSchema)]),
  invocation("getSettings", []),
  invocation("saveSettings", [param("options", jsonObjectSchema)]),
];
