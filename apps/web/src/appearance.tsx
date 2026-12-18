import React,{createContext,useContext,useEffect,useState} from 'react';
import type {Color,PieceSymbol} from '../../../packages/chess-domain/src/rules.ts';
import {THEMES,DEFAULT,KEY,normalizeAppearance} from './appearance-model.ts';
import type {Appearance,Theme,Cue} from './appearance-model.ts';
export type {Theme} from './appearance-model.ts';
function restore(){try{return normalizeAppearance(JSON.parse(localStorage.getItem(KEY)??'null'))}catch{return DEFAULT}}
export function playCue(prefs:Appearance,cue:Cue){if(!prefs.sound||prefs.volume===0||typeof Audio==='undefined')return;
 try{const sound=new Audio('/art/sound/'+cue+'.wav');sound.volume=prefs.volume/100;void sound.play().catch(()=>{})}catch{/* audio is optional; visual feedback is authoritative */}
}
const Context=createContext<{prefs:Appearance;update:(v:Partial<Appearance>)=>void;cue:(c:Cue)=>void;storageFailed:boolean}>({prefs:DEFAULT,update:()=>{},cue:()=>{},storageFailed:false});
export function AppearanceProvider({children}:{children:React.ReactNode}){
 const [prefs,setPrefs]=useState(restore),[storageFailed,setStorageFailed]=useState(false);
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs));setStorageFailed(false)}catch{setStorageFailed(true)}},[prefs]);
 return <Context.Provider value={{prefs,update:v=>setPrefs(p=>normalizeAppearance({...p,...v})),cue:c=>playCue(prefs,c),storageFailed}}><div className="appearance-root" data-motion={prefs.motion}>{children}</div></Context.Provider>
}
export const useAppearance=()=>useContext(Context);
export const piecePath=(theme:Theme,color:Color,kind:PieceSymbol)=>'/art/pieces/'+theme+'-'+color+'-'+kind+'.svg';
export function Piece({color,kind,extra='',motion}:{color:Color;kind:PieceSymbol;extra?:string;motion?:{dx:number;dy:number}}){
 const {prefs}=useAppearance();
 return <img className={'piece atlas-piece '+(color==='w'?'ivory':'ebony')+(extra?' '+extra:'')+(motion&&prefs.motion!=='off'?' arrival':'')} src={piecePath(prefs.theme,color,kind)} alt="" aria-hidden="true" draggable={false} width="96" height="96" {...(motion?{style:{'--move-x':(motion.dx*113.636)+'%','--move-y':(motion.dy*113.636)+'%'} as React.CSSProperties}:{})}/>;
}
export function Brand({subtitle}:{subtitle:string}){return <div className="brand"><span className="monogram"><Piece color="w" kind="n"/></span><div><strong>CHECKMATE ATELIER</strong><small>{subtitle}</small></div></div>}
const themeNames:Record<Theme,string>={studio:'استوديو · Ember & Ivory',light:'نورديك · فاتح',tournament:'بطولة · دون زخرفة',contrast:'تباين عالٍ'};
export function AppearanceSettings(){
 const {prefs,update,storageFailed}=useAppearance();
 return <><h2>المظهر والإتاحة</h2><div className="appearance-themes">{THEMES.map(theme=><button key={theme} type="button" aria-pressed={prefs.theme===theme} className={'theme-preview '+theme} onClick={()=>update({theme})}><div className="theme-sample"><img src={piecePath(theme,'w','n')} alt=""/><img src={piecePath(theme,'b','k')} alt=""/></div><span>{themeNames[theme]}</span></button>)}</div>
 <label className="appearance-check"><input type="checkbox" checked={prefs.motion==='off'} onChange={e=>update({motion:e.target.checked?'off':'system'})}/> تقليل الحركة دائماً</label><p className="small muted">يُحترم إعداد تقليل الحركة في الجهاز أيضاً.</p>
 <label className="appearance-check"><input type="checkbox" checked={prefs.sound} onChange={e=>{update({sound:e.target.checked});if(e.target.checked)playCue({...prefs,sound:true},'confirm')}}/> مؤثرات صوتية اختيارية</label>
 <label>مستوى الصوت <span dir="ltr">{prefs.volume}%</span><input aria-label="مستوى الصوت" type="range" min="0" max="100" step="5" value={prefs.volume} onChange={e=>update({volume:Number(e.target.value)})}/></label>
 <button disabled={!prefs.sound||!prefs.volume} onClick={()=>playCue(prefs,'move')}>جرّب صوت النقلة</button>
 <p className="small muted" role="status">{storageFailed?'تعذر حفظ التفضيلات؛ التغييرات تعمل حتى إغلاق الصفحة.':'تُحفظ تفضيلاتك على هذا الجهاز.'}</p></>
}
