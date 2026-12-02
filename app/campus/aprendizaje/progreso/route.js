import learning from "../../../../server/learning-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function progress(request) {
  return learning.progressRequest(request);
}

export {progress as GET, progress as PUT};
