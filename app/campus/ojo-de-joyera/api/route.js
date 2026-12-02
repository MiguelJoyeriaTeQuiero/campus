import eye from "../../../../server/jeweler-eye-request.cjs";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const handle=request=>eye.jewelerEyeRequest(request);
export {handle as GET,handle as POST,handle as PUT};
