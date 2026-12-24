import path from "node:path";
import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";
import { withReviews } from "./ooc.mjs";

const statuses = ["revise", "falsePositive", "exception"];

function file(projectId, result) {
  return path.join("projects", projectId, "reviews", String(result.chapter), result.sourceHash + ".json");
}

async function read(store, projectId, result) {
  const record = await store.readJson(file(projectId, result), null, row =>
    row?.projectId === projectId && row.chapter === result.chapter && row.sourceHash === result.sourceHash &&
    row.items && typeof row.items === "object" && !Array.isArray(row.items) &&
    Object.entries(row.items).every(([key, v]) => /^[a-f0-9]{64}$/.test(key) && statuses.includes(v?.status) &&
      typeof v.id === "string" && typeof v.speakerId === "string"));
  return record || { projectId, chapter: result.chapter, sourceHash: result.sourceHash, items: {} };
}

export async function restoreReviews(store, projectId, result) {
  if (!result.chapter) return result;
  return withReviews(result, (await read(store, projectId, result)).items);
}

export async function reviewHit(service, input) {
  const { projectId, hitId, status, speakerId = "" } = input;
  return service.store.withProjectLock(projectId, async () => {
    const result = await service.check(input);
    if (!result.chapter) fail("bad-args", "请先填写章号，再逐条复核。");
    if (status !== "pending" && !statuses.includes(status)) fail("bad-args", "请选择复核结果。");
    const hit = result.violations.find(row => row.hitId === hitId);
    if (!hit || (hit.review?.id || "") !== (input.expectedReview || "")) {
      fail("conflict-revision", "命中或复核记录有变化，请重新检查。");
    }
    const record = await read(service.store, projectId, result);
    if (status === "pending") delete record.items[hitId];
    else {
      if (speakerId !== "" && !(await service.store.listCards(projectId)).some(c => c.personaId === speakerId)) {
        fail("bad-args", "说话人不在本书中。");
      }
      record.items[hitId] = { id: newId("review"), status, speakerId };
    }
    await service.store.writeJson(file(projectId, result), record);
    return withReviews(result, record.items);
  });
}
