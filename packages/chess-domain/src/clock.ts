/** Local injected monotonic clock. Idle wall time from another process is not charged. */
export class TurnAnchor{
 #anchor:number;
 readonly #now:()=>number;
 constructor(now:()=>number){this.#now=now;this.#anchor=now()}
 elapsed(instant=this.#now()):number{return Math.max(0,Math.floor(instant-this.#anchor))}
 reset():void{this.#anchor=this.#now()}
 // Start next anchor at commit intent time to avoid granting time during storage latency.
 set(instant:number):void{this.#anchor=instant}
 now():number{return this.#now()}
}
