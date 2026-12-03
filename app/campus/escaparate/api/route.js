import showcase from '../../../../server/showcase-request.cjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const handle = request=>showcase.showcaseRequest(request);
export {handle as GET, handle as PUT, handle as POST};
