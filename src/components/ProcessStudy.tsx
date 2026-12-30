"use client";

import { useState } from "react";
import { TimelapsePlayer } from "./TimelapsePlayer";

export function ProcessStudy() {
  const [liberty,setLiberty] = useState(false);
  return <>
    <div className="process-works" role="group" aria-label="Process projects">
      <button type="button" aria-pressed={!liberty} onClick={()=>setLiberty(false)}>Changeover</button>
      <button type="button" aria-pressed={liberty} onClick={()=>setLiberty(true)}>Liberty</button>
    </div>
    <TimelapsePlayer key={String(liberty)} project={liberty ? "liberty" : "changeover"} />
  </>;
}
