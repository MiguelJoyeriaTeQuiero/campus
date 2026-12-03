import guide from '../../../../server/guide-progress-request.cjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const handle=request=>guide.guideProgressRequest(request);
export {handle as GET,handle as PUT};
