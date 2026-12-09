const test = require("node:test");
const assert = require("node:assert/strict");
const { createProgressWriter } = require("../components/training/onboarding-repository.mjs");
const { emptyWelcomeProgress } = require("../shared/welcome-content.mjs");

const initial = () => ({ id: "session-a", version: 1, status: "in_progress", progress: emptyWelcomeProgress() });

test("una respuesta lenta del servidor conserva la última edición y ordena terminar y revelar", async () => {
  const record = initial(), writes = [];
  let release;
  const firstWrite = new Promise(resolve => { release = resolve; });
  const repo = { async save(snapshot) {
    writes.push(snapshot);
    if (writes.length === 1) await firstWrite;
    return { ...snapshot, version: snapshot.version + 1 };
  }};
  const writer = createProgressWriter(repo, record, () => {}, assert.fail);
  writer.update({ ...record.progress, reason: "Un recuerdo" });
  writer.update({ ...writer.current.progress, stage: 6, completed: [0, 6] }, "completed");
  writer.update({ ...writer.current.progress, revealed: true });
  const finished = writer.flush();
  release();
  await finished;
  assert.deepEqual(writes.map(item => [item.version, item.status, item.progress.revealed]),
    [[1, "completed", false], [2, "completed", true]]);
  assert.equal(writer.current.progress.reason, "Un recuerdo");
  assert.equal(writer.dirty, false);
});

test("un fallo conserva la entrada local para reintentar con la misma versión", async () => {
  const record = initial(), error = new Error("Conexión interrumpida");
  let attempts = 0;
  const writer = createProgressWriter({ async save(snapshot) {
    assert.equal(snapshot.version, 1);
    if (++attempts === 1) throw error;
    return { ...snapshot, version: 2 };
  }}, record, () => {}, () => {});
  writer.update({ ...record.progress, other: "Broche de mi abuela" });
  await assert.rejects(writer.flush(), error);
  assert.equal(writer.dirty, true);
  await writer.flush();
  assert.equal(writer.current.progress.other, "Broche de mi abuela");
  assert.equal(writer.dirty, false);
});
