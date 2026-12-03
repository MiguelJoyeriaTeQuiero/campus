'use strict';

// Project the same joined rows as tq_actor in the isolated RPC transport.
function actorRpc(sections, {p_section,p_token}) {
  const auth=sections.get(p_section)?.rows || [];
  const lookup=(rows,kind,id)=>rows.find(row=>row.kind===kind && row.parent==='' && row.id===id)?.payload;
  const session=lookup(auth,'logins',p_token);
  if (!session || session.until<=Date.now()) return null;
  const account=lookup(auth,'accounts',session.email);
  if (!account || (session.accountId!=null && session.accountId!==account.id)) return null;
  const person=lookup(sections.get('training')?.rows || [],'people',account.id) || null;
  if (account.role!=='admin' && (account.role!=='employee' || !person || person.active===false ||
      person.email?.trim().toLowerCase()!==session.email)) return null;
  const {hash,...publicAccount}=account;
  return structuredClone({session,account:publicAccount,person});
}
module.exports={actorRpc};
