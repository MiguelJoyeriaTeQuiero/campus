import profile from "../../../../server/profile-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function image(request) {
  return profile.profileRequest(request);
}

export {image as GET, image as PUT};
