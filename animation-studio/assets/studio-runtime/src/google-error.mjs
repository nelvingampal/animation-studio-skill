export async function googleError(response){
  const payload=await response.json().catch(()=>({}));
  const details=payload.error?.details||[];
  const violations=details.flatMap(d=>Array.isArray(d.violations)?d.violations:[]);
  const daily=violations.find(v=>/PerDay/i.test(v.quotaId||''));
  const seconds=Number(String(details.find(d=>d.retryDelay)?.retryDelay||'').replace(/s$/,''));
  const retrySeconds=Number.isFinite(seconds)&&seconds>0?Math.ceil(seconds):0;
  const hours=Math.floor(retrySeconds/3600),minutes=Math.ceil((retrySeconds%3600)/60);
  const wait=retrySeconds?' Google advises waiting about '+(hours?hours+'h ':'')+minutes+'m before retrying.':' Check the reset time in Google AI Studio.';
  const cap=/^\d+$/.test(String(daily?.quotaValue||''))?Number(daily.quotaValue):null;
  const message=response.status===429?
    (daily?'Gemini daily narration quota reached'+(cap!==null?' ('+cap+' requests per project for this model).':'.'):'Gemini request limit reached.')+wait+' Completed scene recordings stay saved. You can also upload your narration.':
    response.status===401||response.status===403?'Google denied access. Check the API key and model permissions in Google AI Studio.':
    response.status===400?'Google rejected the narration request. Check the selected voice, text length and supported model.':
    'Google narration is unavailable (HTTP '+response.status+'). Try again later.';
  const error=Error(message);error.httpStatus=response.status===429?429:400;error.retrySeconds=retrySeconds;return error;
}