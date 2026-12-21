import {env} from 'cloudflare:workers'

export const dynamic='force-dynamic'
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
const hour=3600000

async function handle(req:Request){
 const db=env.DB
 if(!db)return fail('Standings are temporarily unavailable.',503)
 const weather=new URL(req.url).searchParams.get('weather')
 if(!weather||!['heavy','light','dry'].includes(weather))return fail('Choose a weather category.')
 // The browser's private driver key is never returned in public results.
 const player=req.headers.get('x-rosso-driver')||''
 if(player&&!uuid.test(player))return fail('Invalid driver key.')
 let message=''
 if(req.method==='POST'){
  if(!uuid.test(player)||req.headers.get('content-type')!=='application/json')return fail('Invalid submission.')
  const size=Number(req.headers.get('content-length'))
  if(size>1024)return fail('Submission is too large.',413)
  const raw=await req.text()
  if(raw.length>1024)return fail('Submission is too large.',413)
  const data=JSON.parse(raw)
  const now=Date.now()
  if(data?.action==='start'){
   const ticket=crypto.randomUUID()
   await db.batch([
    db.prepare('DELETE FROM runs WHERE started < ?').bind(now-hour*2),
    db.prepare('INSERT OR REPLACE INTO runs(player,weather,ticket,started) VALUES(?,?,?,?)').bind(player,weather,ticket,now)
   ])
   return reply({ticket})
  }
  if(data?.action==='remove'){
   await db.prepare('DELETE FROM scores WHERE player=? AND weather=?').bind(player,weather).run()
   message='Your time was removed.'
  }else if(data?.action==='post'||data?.action==='sync'){
   const {ticket,laps,grid}=data
   const name=typeof data.name==='string'?data.name.trim().normalize('NFC'):''
   if(!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,15}$/u.test(name))return fail('Use 1–16 letters or numbers, spaces, dots, dashes or underscores.')
   if(!Number.isInteger(grid)||grid<1000||grid>hour||
     !Array.isArray(laps)||laps.length!==2||!laps.every(t=>Number.isSafeInteger(t)&&t>=26000&&t<=hour))return fail('A completed two-lap race is required.')
   const total=grid+laps[0]+laps[1],lap=Math.min(...laps)
   // Retrying after a lost response must never duplicate a score or change its tie-break.
   const improve=`ON CONFLICT(player,weather) DO UPDATE SET name=excluded.name,total=excluded.total,
    lap=excluded.lap,posted=excluded.posted,offline=excluded.offline WHERE excluded.total<scores.total`
   let save
   if(data.action==='sync'){
    // Device timing is a plausibility check only. Label these results publicly.
    if(!Number.isSafeInteger(data.elapsed)||data.elapsed<total-2000||data.elapsed>2*hour||total>2*hour)
     return fail('Invalid offline race duration.')
    save=await db.prepare(`INSERT INTO scores(player,weather,name,total,lap,posted,offline)
     VALUES(?,?,?,?,?,?,1) ${improve}`).bind(player,weather,name,total,lap,now).run()
   }else{
    if(typeof ticket!=='string'||!uuid.test(ticket))return fail('Missing start ticket.')
    // D1 batches are atomic. The conditional insert and consumption use the same ticket.
    const where='player=? AND weather=? AND ticket=? AND started BETWEEN ? AND ?'
    const args=[player,weather,ticket,now-2*hour,now-total+2000]
    const [result,consume]=await db.batch([
     db.prepare(`INSERT INTO scores(player,weather,name,total,lap,posted)
      SELECT player,weather,?,?,?,? FROM runs WHERE ${where} ${improve}`).bind(name,total,lap,now,...args),
     db.prepare('DELETE FROM runs WHERE '+where).bind(...args)
    ])
    if(!consume.meta.changes)return fail('Race expired, already posted or too short. Start a new race.',409)
    save=result
   }
   message=save.meta.changes?'Race time posted.':'Your personal best is still on the board.'
  }else return fail('Unknown action.')
 }
 const {results}=await db.prepare(`WITH ranked AS (
  SELECT ROW_NUMBER() OVER (ORDER BY total,posted,player) AS place, name,total,lap,offline,player=? AS mine
  FROM scores WHERE weather=?
 ) SELECT * FROM ranked WHERE place<=20 OR mine=1 ORDER BY place`).bind(player,weather).all()
 return reply({weather,rows:results,message})
}
async function endpoint(req:Request){
 try{return await handle(req)}catch(e){
  if(e instanceof SyntaxError)return fail('Invalid submission.')
  console.error('Leaderboard request failed',e instanceof Error?e.message:'unknown')
  return fail('Standings unavailable. Try again shortly.',503)
 }
}
// Browsers give local HTML files an opaque origin. Never use cookies for these requests.
async function standings(req:Request){
 const origin=req.headers.get('Origin')
 const res=req.method==='OPTIONS'?new Response(null,{status:204}):await endpoint(req)
 if(origin==='null'||origin==='file://'){
  res.headers.set('Access-Control-Allow-Origin',origin)
  res.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS')
  res.headers.set('Access-Control-Allow-Headers','Content-Type, X-Rosso-Driver')
  res.headers.set('Access-Control-Max-Age','3600')
 }
 res.headers.append('Vary','Origin')
 return res
}
export const GET=standings
export const POST=standings
export const OPTIONS=standings
