import {useState,useRef,useEffect} from 'react'
import {useFeed,useLocal,today,palette,recap} from './store'
import {Play,Star,Trophy} from 'lucide-react'
export function Reel(){
 const video=useRef<HTMLVideoElement>(null)
 const [url,replace]=useState(''),[busy,set]=useState(false),[times,mark]=useState<number[]>([]),[message,say]=useState('')
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 async function analyze(){
 const v=video.current!
 if(!Number.isFinite(v.duration)||!v.duration)return
 set(true);mark([]);say('Sampling frames…')
 const c=document.createElement('canvas');c.width=48;c.height=27
 const ctx=c.getContext('2d',{willReadFrequently:true})!
 const points:{t:number;score:number}[]=[]
 let prev:Uint8ClampedArray|undefined
 try{
 v.pause()
 for(let i=0;i<Math.min(90,Math.ceil(v.duration));i++){
 const t=(i+.5)*v.duration/Math.min(90,Math.ceil(v.duration))
 await new Promise<void>((ok,no)=>{const id=setTimeout(no,4000);v.onseeked=()=>{clearTimeout(id);ok()};v.currentTime=t})
 ctx.drawImage(v,0,0,48,27)
 const pixels=ctx.getImageData(0,0,48,27).data
 if(prev){let delta=0;for(let j=0;j<pixels.length;j+=4)delta+=Math.abs(pixels[j+1]-prev[j+1]);if(delta)points.push({t,score:delta})}
 prev=pixels
 }
 mark(points.sort((a,b)=>b.score-a.score).slice(0,5).map(p=>p.t));v.currentTime=0;say(points.length?'Largest visual changes · select a timestamp':'No significant frame changes.')
 }catch{say('Could not seek this file. Try a shorter MP4.')}finally{set(false)}
 }
 return <article><h2>Video lab</h2><p>Pick a clip you own. Frame changes are estimated on your device. No video is uploaded.</p><input aria-label="Local video" type="file" accept="video/*" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f){replace(URL.createObjectURL(f));mark([]);say('')}}}/>{url&&<><video ref={video} src={url} controls onError={()=>say('Unsupported video format.')}/><button disabled={busy} onClick={analyze}>Find scene changes</button><p>{message}</p>{times.map(t=><button key={t} onClick={()=>{video.current!.currentTime=t;video.current!.play()}}><Play/>{t.toFixed(1)}s</button>)}</>}</article>
}
const quiz=[
 ['How many outs end a half-inning?','3','4','2'],
 ['What is a home run with the bases loaded called?','Grand slam','Triple play','Walk-off'],
 ['Which stat measures on-base plus slugging?','OPS','ERA','RBI'],
 ['How many innings are scheduled in a standard MLB game?','9','7','12'],
 ['What does RBI stand for?','Runs batted in','Runs by inning','Runners behind infield'],
 ['How many strikes normally retire a batter?','3','2','4'],
 ['What is a single, double, triple and home run by one player called?','The cycle','A perfect game','A sweep']
]
export function Fans({fav,lineup,stars,picks}:any){
 const [answers,save]=useLocal<Record<string,string>>('answers',{})
 const day=today(),n=Math.floor(Date.parse(day)/86400000),q=quiz[n%quiz.length]
 const opts=q.slice(1);opts.push(...opts.splice(0,n%3))
 const [results,settle]=useLocal<Record<string,boolean>>('settled',{})
 const [status,say]=useState('')
 async function check(){
 const next={...results};let errors=0
 for(const [id,pick] of Object.entries<any>(picks).filter(([id])=>!(id in next)).slice(0,10)){
 try{
 const r=await fetch('/api/games?day='+pick.day)
 const g=(await r.json()).data.find((g:any)=>String(g.id)===id)
 if(g?.state==='Final'&&g.home.score!==g.away.score)next[id]=pick.team===(g.home.score>g.away.score?g.home.id:g.away.id)
 }catch{errors++}
 }
 settle(next);say(errors?'Some games are unavailable. Try later.':'Checked up to ten pending picks against final results.')
 }
 const wins=Object.values(results).filter(Boolean).length
 const right=Object.entries(answers).filter(([d,a])=>quiz[Math.floor(Date.parse(d)/86400000)%quiz.length][1]===a).length
 const badges=[['Club loyalist',!!fav],['Scout',stars.length>0],['Manager',lineup.length===9],['Trivia ace',right>=1],['Forecaster',wins>0]]
 const xp=right*25+wins*50+badges.filter(b=>b[1]).length*10
 let streak=0;while(answers[new Date((n-streak)*86400000).toISOString().slice(0,10)])streak++
 return <div className="split"><article><Trophy/><h2>Fan passport · {xp} XP</h2><p>{fav?.name||'Choose a club in Ballparks'} · {streak} day quiz streak</p>{badges.map(([k,v])=><p key={String(k)}>{v?'✓':'○'} {k} · 10 XP</p>)}<h3>Your season recap</h3><p>{stars.length} watched players · {lineup.length}/9 lineup slots · {right} correct answers</p><p>Saved in this browser only.</p></article><div><article><h2>Daily quiz</h2><p>{q[0]}</p>{opts.map(a=><button key={a} disabled={!!answers[day]} onClick={()=>save({...answers,[day]:a})}>{a}</button>)}{answers[day]&&<p>{answers[day]===q[1]?'Correct! +25 XP':'Answer: '+q[1]}</p>}</article><article><h2>Prediction league</h2><p>{wins} correct · {Object.keys(results).length} settled · {Object.keys(picks).length} submitted</p><p>Pick a winner before first pitch on Game day. Each correct pick earns 50 XP.</p><button onClick={check}>Check results</button><p>{status}</p></article></div></div>
}
export function Parks({clubs,fav,setFav,games}:any){
 const [id,choose]=useState(fav?.id),[temp,change]=useState(''),[style,set]=useState('Casual')
 const club=clubs.find((c:any)=>c.id===id)||clubs[0]
 if(!club)return <p>No parks available for this season.</p>
 const weather=games.find((g:any)=>g.home.id===club.id)?.weather
 const degrees=Number(temp||weather?.temp||70)
 return <div className="split"><article><h2>Ballpark explorer</h2><select aria-label="Ballpark" value={club.id} onChange={e=>{choose(Number(e.target.value));change('')}}>{clubs.map((c:any)=><option key={c.id} value={c.id}>{c.name}</option>)}</select><img className="park" src="/park.svg" alt="Illustrated ballpark"/><h2>{club.venue}</h2><p>{club.city} {club.state} · {club.name}</p><button onClick={()=>setFav(club)}><Star/>{fav?.id===club.id?'Favorite club':'Make favorite'}</button><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(club.venue+' '+club.city)} target="_blank" rel="noreferrer">Map ↗</a></article>
 <article><h2>Game day outfit</h2><p>{weather?.temp?weather.condition+' · '+weather.temp+'°F at game time':'No game weather. Enter a temperature or use 70°F.'}</p><label>Temperature °F<input type="number" placeholder={weather?.temp||'70'} value={temp} onChange={e=>change(e.target.value)}/></label><select aria-label="Style" value={style} onChange={e=>set(e.target.value)}><option>Casual</option><option>Premium</option></select>
 <svg viewBox="0 0 300 170" className="jersey"><path d="M110 12L67 32 43 80 81 97 95 68V158H205V68L219 97 257 80 233 32 190 12Q150 60 110 12" fill={palette[club.abbr]||'#267565'}/><text textAnchor="middle" x="150" y="102" fill="white" fontSize="30" fontWeight="bold">{club.abbr}</text></svg>
 <h3>{degrees<55?'Insulated jacket over a jersey':degrees>80?'Breathable tee and sun cap':'Jersey with a light overshirt'}</h3><p>{style==='Premium'?'Pair with chinos and leather sneakers.':'Pair with denim and trainers.'} {/rain|shower/i.test(weather?.condition)?'Pack a rain shell.':''}</p></article></div>
}
export function Analyst({game}:any){
 const [prompt,ask]=useState(''),[answer,say]=useState('')
 function reply(q:string){
 say(/venue|park|where/i.test(q)?game.venue:/weather|temperature/i.test(q)?game.weather.temp?game.weather.temp+'°F · '+game.weather.condition:'No game weather supplied.':/hit/i.test(q)?[game.away,game.home].map(t=>t.abbr+' · '+(t.hits??'—')+' hits').join(' / '):/score|recap|win|inning|won/i.test(q)?recap(game):'Ask about the score, hits, weather or venue.')
 }
 return <article><h2>Box score assistant</h2><p>Local answers from this game’s record.</p><form onSubmit={e=>{e.preventDefault();reply(prompt)}}><input aria-label="Ask about game" placeholder="Who won?" value={prompt} onChange={e=>ask(e.target.value)}/><button>Ask</button></form><p role="status">{answer}</p></article>
}
