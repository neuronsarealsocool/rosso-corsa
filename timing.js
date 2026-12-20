const milliseconds=seconds=>Math.round(seconds*1000)
const pad=n=>String(n).padStart(2,'0')

export function formatTime(ms){
 return pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0')
}

export function formatSeconds(seconds){
 return Number.isFinite(seconds)&&seconds>0?formatTime(milliseconds(seconds)):'--:--.---'
}

export function raceTimes(race,lapOne,lapTwo){
 const total=milliseconds(race)
 const laps=[milliseconds(lapOne),milliseconds(lapTwo)]
 // Keep the server sum exact without moving a rounding error into a timed lap.
 const grid=total-laps[0]-laps[1]
 return {total,laps,grid}
}
