import plates from '../../../../../server/guide-plate-request.cjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request,context) {
  const {id}=await context.params;
  return plates.guidePlateRequest(request,id);
}
