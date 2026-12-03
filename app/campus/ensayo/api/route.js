import rehearsal from '../../../../server/team-rehearsal-request.cjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const handle=request=>rehearsal.teamRehearsalRequest(request);
export {handle as GET,handle as POST};
