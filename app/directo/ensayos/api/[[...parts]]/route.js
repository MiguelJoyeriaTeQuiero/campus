import rehearsals from '../../../../../server/rehearsal-request.cjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function run(request, context) {
  const {parts = []} = await context.params;
  return rehearsals.rehearsalRequest(request, parts);
}

export {run as GET, run as POST};
