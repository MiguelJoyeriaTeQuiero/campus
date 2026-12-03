import updates from "../../../../server/course-updates-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function courseUpdates(request) {
  return updates.courseUpdatesRequest(request);
}

export {courseUpdates as GET, courseUpdates as POST};
