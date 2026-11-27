import backend from "../../server/backend.cjs";

export const config = { api: { bodyParser: false, externalResolver: true } };

let ready;

export default async function campusApi(req, res) {
  ready ??= backend.createBackend().catch(error => {
    ready = undefined;
    throw error;
  });
  const { handler } = await ready;
  await new Promise((resolve, reject) => {
    res.once("finish", resolve);
    res.once("close", resolve);
    handler(req, res, reject);
  });
}
