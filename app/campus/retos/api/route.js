import weekly from "../../../../server/weekly-request.cjs";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const handle=request=>weekly.weeklyRequest(request);
export {handle as GET,handle as POST,handle as PUT};
