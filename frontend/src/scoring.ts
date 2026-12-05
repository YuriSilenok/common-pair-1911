export type Person={id:number;name:string;idFromRasp?:boolean};
export type Participant={key:string;kind:'group'|'teacher'|'prepod';id:number;name:string;subgroup:string};
export type Lesson={id:number;start:string;end:string;date:string;title:string;group:string;room:string;teacher:string;subgroups:number[];subgroupUnknown:boolean};
export type Schedule={lessons:Lesson[];stale:boolean;updated:string|null;fetchedAt:string|null;source:string};
export type Period={start:number;end:number};
export type AvailabilityEdits=Record<string,boolean>;
export const editKey=(year:string,participant:Participant,day:string,period:Period)=>`${year}|${participant.key}|${day}|${period.start}|${period.end}`;
export const isBusy=(lessons:Lesson[],period:Period)=>lessons.some(l=>minutes(l.start)<period.end&&minutes(l.end)>period.start);
export type Contribution={participant:Participant;status:'free'|'busy'|'unknown';score:number;holes:number[];occupied:number[];lessons:Lesson[]};
export type Candidate={date:string;index:number;period:Period;status:'free'|'busy'|'unknown';score:number;contributions:Contribution[]};
export const minutes=(s:string)=>Number(s.slice(11,13))*60+Number(s.slice(14,16));
export const hm=(m:number)=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
export function periodsFor(data:Record<string,Schedule>,edits:AvailabilityEdits={},year='',participantKeys:string[]=[],dates:string[]=[]):Period[]{
  const rows:Period[]=[{start:510,end:600},{start:610,end:700},{start:710,end:800},{start:840,end:930},{start:940,end:1030},{start:1040,end:1130}];
  for(const schedule of Object.values(data))for(const lesson of schedule.lessons){
    const start=minutes(lesson.start),end=minutes(lesson.end);
    if(end-start===90&&(start>=1130||end<=510))rows.push({start,end});
  }
  for(const key of Object.keys(edits)){
    const [editYear,participant,day,a,b]=key.split('|'),start=Number(a),end=Number(b);
    if(editYear===year&&participantKeys.includes(participant)&&dates.includes(day)&&Number.isFinite(start)&&start>=0&&end<=1440&&end-start===90)rows.push({start,end});
  }
  return [...new Map(rows.map(p=>[`${p.start}-${p.end}`,p])).values()].sort((a,b)=>a.start-b.start);
}
export function participantLessons(participant:Participant,schedule:Schedule|undefined,day:string):Lesson[]{
  return (schedule?.lessons||[]).filter(l=>l.date===day&&(participant.kind!=='group'||participant.subgroup==='all'||!l.subgroups.length||l.subgroups.includes(Number(participant.subgroup))));
}
export function rankCandidate(date:string,index:number,periods:Period[],participants:Participant[],data:Record<string,Schedule>,edits:AvailabilityEdits={},year=''):Candidate{
  const contributions=participants.map((participant):Contribution=>{
    const schedule=data[participant.key];
    if(!schedule)return {participant,status:'unknown',score:0,holes:[],occupied:[],lessons:[]};
    const lessons=participantLessons(participant,schedule,date);
    const occupied=periods.flatMap((period,i)=>(edits[editKey(year,participant,date,period)]??isBusy(lessons,period))?[i]:[]);
    if(occupied.includes(index))return {participant,status:'busy',score:0,holes:[],occupied,lessons};
    if(!occupied.length)return {participant,status:'free',score:-1,holes:[],occupied,lessons};
    // Only the distance to the nearest class concerns this meeting; unrelated daily gaps do not.
    const nearest=occupied.reduce((best,i)=>Math.abs(i-index)<Math.abs(best-index)?i:best);
    const first=Math.min(index,nearest),last=Math.max(index,nearest);
    const holes=periods.flatMap((_,i)=>i>first&&i<last?[i]:[]);
    return {participant,status:'free',score:-holes.length,holes,occupied,lessons};
  });
  const status=contributions.some(c=>c.status==='unknown')?'unknown':contributions.some(c=>c.status==='busy')?'busy':'free';
  return {date,index,period:periods[index],status,score:contributions.reduce((total,c)=>total+c.score,0),contributions};
}
export function heatColor(score:number,min:number,max:number):string{
  const t=max===min?1:Math.max(0,Math.min(1,(score-min)/(max-min)));
  // Same palette and mixing rule as room-finder-1072: higher score, stronger blue.
  return `color-mix(in srgb, #d3edff ${Math.round(20+t*80)}%, #f7f8fa)`;
}
export function heatTextColor(_score:number,_min:number,_max:number):string{
  return '#0c2c5b';
}
