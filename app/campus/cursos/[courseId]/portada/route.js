import covers from "../../../../../server/course-cover-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function cover(request,context) {
  const {courseId}=await context.params;
  return covers.courseCoverRequest(request,courseId);
}

export {cover as GET, cover as PUT};
