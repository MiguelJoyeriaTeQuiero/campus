import support from "../../../../server/team-insights-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const handle=request=>support.teamInsightsRequest(request);
export {handle as GET,handle as POST};
