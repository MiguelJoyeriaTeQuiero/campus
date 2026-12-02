import validation from "../../../../server/store-validation-request.cjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function storePractice(request) {
  return validation.storeValidationRequest(request);
}

export {storePractice as GET, storePractice as POST, storePractice as PUT};
