type StepResult={outcome?:string;waiting?:string};

/** Continue only after a confirmed skip; never retry an uncertain delivery. */
export async function advanceScenario(next:()=>Promise<StepResult>,current:()=>boolean,wait:()=>Promise<void>){
  let skipped=false;
  while(current()){
    const result=await next();
    if(result?.outcome==='skipped'){skipped=true;continue;}
    // Older frozen runtimes retain the skipped event's delay. Keep one click
    // active until it expires, while allowing selection or operation cancellation.
    if(skipped&&result?.waiting==='delay'){await wait();continue;}
    return result;
  }
}
