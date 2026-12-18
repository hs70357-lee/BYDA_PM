// node test/calc.test.js — index.html의 CALC 블록(비율 · 목표합의서 검증)을 검사한다
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../index.html','utf8').match(/\/\/ CALC-START.*\n([\s\S]*?)\/\/ CALC-END/)[1];
const {mixOf,effW,secsOf,agrBad,MAXN,moveSel,selfBad,wScore,gradeOf,evalBad,finalOf}=new Function(src+'\nreturn{mixOf,effW,secsOf,agrBad,MAXN,moveSel,selfBad,wScore,gradeOf,evalBad,finalOf}')();

// 평가 비율: 팀원 6:2:2, 리더 7:2:1 / 성과 안: 경영관리 · 재무 KPI 6:상시 4, 그 외 8:2, 연구소 프로젝트 80
assert.deepStrictEqual(mixOf({type:'팀원',team:'영업팀'}),{W:{perf:60,comp:20,att:20},parts:{kpi:80,routine:20}});
assert.deepStrictEqual(mixOf({type:'팀장',team:'재무팀'}),{W:{perf:70,comp:20,att:10},parts:{kpi:60,routine:40}});
assert.deepStrictEqual(mixOf({type:'팀원',team:'경영관리팀'}).parts,{kpi:60,routine:40});
assert.deepStrictEqual(mixOf({type:'PM',team:'개발1팀',lab:true,prod:[]}).parts,{proj:80,kpi:20});
assert.deepStrictEqual(mixOf({type:'팀원',team:'개발2팀',lab:false,prod:['RTU']}).parts,{kpi:80,prod:10,routine:10});
assert.deepStrictEqual(mixOf({type:'팀원',team:'영업팀',prod:['RTU']}).parts,{kpi:80,prod:10,routine:10});
// 전체 비중: 팀원 · 영업팀 KPI 가중치 40% → 60 × 80% × 40% = 19.2%
assert.strictEqual(effW(mixOf({type:'팀원',team:'영업팀'}),'kpi',40),19.2);
assert.deepStrictEqual(secsOf({lab:false}).map(s=>s[0]),['kpi']);
assert.deepStrictEqual(secsOf({lab:false,prod:['RTU']}).map(s=>s[0]),['kpi','prod']);
assert.deepStrictEqual(secsOf({lab:true,prod:[]}).map(s=>s[0]),['proj','kpi']);
assert.strictEqual(MAXN,5);

const it=(id,w,o={})=>({id,sec:'kpi',link:'L',name:'n'+id,formula:'f',target:'t',weight:String(w),...o});
const ms=ids=>ids.map(id=>({item:id,m:'3',plan:'p'}));
const team={k:'team',lab:false},mem={k:'member',lab:false,type:'팀원',team:'영업팀'};
// 정상: 30+30+40
assert.deepStrictEqual(agrBad(team,{items:[it('a',30),it('b',30),it('c',40)],ms:ms(['a','b','c'])}),[]);
// 6개 → 최대 5개 위반, 가중치 범위 10~40
const six=['a','b','c','d','e','f'].map(x=>it(x,10));six[0].weight='50';
const e6=agrBad(team,{items:six,ms:ms(six.map(x=>x.id))});
assert(e6.some(x=>x.includes('최대 5개')),e6);
assert(e6.some(x=>x.includes('10 ~ 40%')),e6);
// 합계 100 아님 · 마일스톤 없음 · 연결 없음
const e2=agrBad(team,{items:[it('a',30,{link:''}),it('b',30)],ms:ms(['b'])});
assert(e2.some(x=>x.includes('60%')),e2);
assert(e2.some(x=>x.includes('KPI 1: 마일스톤')),e2);
assert(e2.some(x=>x.includes('상위 목표')),e2);
// 개인은 상시업무 필수
assert(agrBad(mem,{items:[it('a',40),it('b',30),it('c',30)],ms:ms(['a','b','c']),routine:''}).some(x=>x.includes('상시업무')));
assert.deepStrictEqual(agrBad(mem,{items:[it('a',40),it('b',30),it('c',30)],ms:ms(['a','b','c']),routine:'급여'}),[]);
// 마일스톤 기간: 종료월이 시작월보다 빠르면 오류, 같거나 늦으면 통과
const rg=(m2)=>agrBad(mem,{items:[it('a',40),it('b',30),it('c',30)],ms:ms(['a','b','c']).map(x=>({...x,m:'6',m2})),routine:'급여'});
assert(rg('3').some(x=>x.includes('종료월')));
assert.deepStrictEqual(rg('6'),[]);assert.deepStrictEqual(rg('9'),[]);
// 연구소: 프로젝트(기여도) + 상시업무 KPI, 각 합계 100
const lab={k:'member',lab:true,prod:[]};
const P=it('p',100,{sec:'proj',link:'',role:'주력'}),K=it('k',100);
assert.deepStrictEqual(agrBad(lab,{items:[P,K],ms:ms(['p','k'])}),[]);
assert(agrBad(lab,{items:[{...P,role:''},K],ms:ms(['p','k'])}).some(x=>x.includes('기여도')));
console.log('calc ok');

// 줄 순서 바꾸기: 같은 영역 안에서만, 선택한 줄끼리 순서 유지, 끝에서는 멈춤
const L=()=>[{id:'a',sec:'kpi'},{id:'p',sec:'proj'},{id:'b',sec:'kpi'},{id:'c',sec:'kpi'},{id:'d',sec:'kpi'}],ids=a=>a.map(x=>x.id).join('');
const kpi=x=>x.sec==='kpi';
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['c']),-1)),'apcbd');
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['b']),-1)),'bpacd');      // 프로젝트 줄은 건너뛴다
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['a']),-1)),'apbcd');      // 맨 위는 그대로
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['b','c']),-1)),'bpcad');  // 두 줄 함께
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['a','b']),1)),'cpabd');
assert.strictEqual(ids(moveSel(L(),kpi,new Set(['d']),1)),'apbcd');       // 맨 아래는 그대로
console.log('move ok');

// 자기평가 제출 검사
const S=()=>({kres:{a:{result:'34억',share:'60'}},routine:'급여 12회',extra:[],attach:[],comp:{expert:'사례',second:''},att:[{trait:'상호협력',text:'사례'},{trait:'',text:''},{trait:'',text:''}],regret:'r',nextGoal:'g',selfScore:{perf:'80',comp:'75',att:'90'},selfWhy:{}});
const IT=[{id:'a',name:'수주액'}];
assert.deepStrictEqual(selfBad(S(),IT,true),[]);
{const d=S();d.kres.a.result='';assert.ok(selfBad(d,IT,true).some(e=>e.includes('결과')))}
{const d=S();d.routine='';assert.ok(selfBad(d,IT,true).length===1);assert.deepStrictEqual(selfBad(d,IT,false),[])}
{const d=S();d.selfScore.att='101';assert.ok(selfBad(d,IT,true)[0].includes('태도'))}
{const d=S();d.att[1].text='x';assert.ok(selfBad(d,IT,true)[0].includes('인재상'))}
{const d=S();d.extra=[{goal:'g',result:'',share:''}];assert.ok(selfBad(d,IT,true)[0].includes('추가 성과 1'))}
{const d=S();d.kres={};assert.ok(selfBad(d,[],true).some(e=>e.includes('1개 이상')))}
console.log('self ok');

// 평가 점수 · 등급 (인사평가 사이트 · 엑셀 산식과 같게)
assert.strictEqual(wScore({perf:60,comp:20,att:20},{perf:'85',comp:'80',att:'90'}),85);
assert.strictEqual(wScore({perf:70,comp:20,att:10},{perf:'83',comp:'77',att:'91'}),82.6);   // 58.1+15.4+9.1
assert.strictEqual(wScore({perf:60,comp:20,att:20},{perf:'85',comp:'',att:'90'}),null);
assert.strictEqual(gradeOf(86,80),'A');assert.strictEqual(gradeOf(95,95),'S');assert.strictEqual(gradeOf(74.9,70),'C+');assert.strictEqual(gradeOf(69.9,65),'C');
assert.strictEqual(gradeOf(82,55),'D+');                                                  // 60 미만 지표가 있으면 D+ 이하
assert.deepStrictEqual(evalBad({scores:{perf:'85',comp:'80',att:'75'},why:{}}),[]);
assert.strictEqual(evalBad({scores:{perf:'95',comp:'80',att:'75'},why:{}}).length,1);
assert.deepStrictEqual(evalBad({scores:{perf:'95',comp:'80',att:'75'},why:{perf:'근거'}}),[]);
assert.strictEqual(evalBad({scores:{perf:'',comp:'80',att:'101'},why:{}}).length,2);
console.log('eval ok');

// 최종 점수: 1차 60% + 2차 40%, 2차 평가자가 없으면 1차 100%, 연구소 팀원 PM 80% + 1차 20%
const W6={perf:60,comp:20,att:20},F=(p,c,a,sub=true)=>({submitted:sub,scores:{perf:p,comp:c,att:a}});
{const x=finalOf(W6,F('85','80','80'),F('75','70','70'),null,false,false);assert.strictEqual(x.w1,83);assert.strictEqual(x.w2,73);assert.strictEqual(x.fin,79);assert.strictEqual(x.g,'B')}
{const x=finalOf(W6,F('85','80','80'),null,null,false,true);assert.strictEqual(x.fin,83);assert.strictEqual(x.g,'B+')}          // 2차 없음 → 1차 100%
{const x=finalOf(W6,F('85','80','80'),F('75','70','70',false),null,false,false);assert.strictEqual(x.fin,null)}           // 2차 미제출 → 아직 없음
{const x=finalOf(W6,F('85','80','80'),null,null,false,false);assert.strictEqual(x.fin,null)}
{const x=finalOf(W6,F('70','80','80'),F('70','80','80'),{perf:'90',comp:''},true,false);assert.strictEqual(x.r1.perf,86);assert.strictEqual(x.r1.comp,80);assert.strictEqual(x.r1.att,80)} // 90*.8+70*.2
{const x=finalOf(W6,F('90','90','50'),null,null,false,true);assert.strictEqual(x.fin,82);assert.strictEqual(x.g,'D+')}      // 60 미만 지표 → D+
console.log('final ok');
