import learning from "../../../../server/learning-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function order(request) {
  return learning.lessonOrderRequest(request);
}

export {order as GET, order as PATCH};
