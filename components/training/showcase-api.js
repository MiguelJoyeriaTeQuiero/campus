export const showroom="/campus/escaparate";
export const showcasePath=id=>showroom+"/"+encodeURIComponent(id);

export async function readShowcase(accountId,{id,method="GET",body,signal}={}) {
  const response=await fetch(showroom+"/api"+(id?"?id="+encodeURIComponent(id):""),{
    method,credentials:"same-origin",cache:"no-store",signal,
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,accountId})})
  });
  const result=await response.json().catch(()=>null);
  if (!response.ok || result?.accountId!==accountId) {
    throw Object.assign(Error(result?.message || "No se pudo confirmar la vitrina para esta cuenta."),{status:response.status});
  }
  return result;
}

export function publishedLabel(iso) {
  return new Intl.DateTimeFormat("es-ES",{timeZone:"Atlantic/Canary",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(iso));
}
