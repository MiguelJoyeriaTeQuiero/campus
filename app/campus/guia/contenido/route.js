import guide from '../../../../server/guide-content-request.cjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export const GET=request=>guide.guideContentRequest(request);
