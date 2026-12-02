import appearance from "../../../../../server/appearance-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const handle = request=>appearance.appearanceRequest(request);
export {handle as GET, handle as PUT};
