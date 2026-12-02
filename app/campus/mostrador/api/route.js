import counter from "../../../../server/counter-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function procedures(request) {
  return counter.counterRequest(request);
}

export {procedures as GET, procedures as POST, procedures as PUT};
