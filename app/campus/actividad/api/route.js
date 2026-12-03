import activity from '../../../../server/activity-overview-request.cjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const GET = request=>activity.activityOverviewRequest(request);
