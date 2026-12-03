import roleShift from '../../../../server/role-shift-request.cjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const handle = request=>roleShift.roleShiftRequest(request);
export {handle as GET,handle as POST};
