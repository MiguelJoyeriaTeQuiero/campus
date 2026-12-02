import lessons from "../../../../server/lesson-groups.cjs";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const PUT=request=>lessons.lessonGroupsRequest(request);
