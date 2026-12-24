// node test/calc.test.js — index.html의 CALC 블록(비율 · 목표합의서 검증)을 검사한다
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../index.html','utf8').replace(/\r/g,'').match(/\/\/ CALC-START.*\n([\s\S]*?)\/\/ CALC-END/)[1];
const {mixOf,effW,secsOf,agrBad,MAXN,moveSel,selfBad,wScore,gradeOf,evalBad,finalOf,splitRt,rtText,effAgr,msInQ,chkItems,chkBad,verDiff,attOpts,guideOk,guideCnt,distCnt,calMerge,calBad,xlsx,crc32,colName,rateWait}=new Function(src+'\nreturn{mixOf,effW,secsOf,agrBad,MAXN,moveSel,selfBad,wScore,gradeOf,evalBad,finalOf,splitRt,rtText,effAgr,msInQ,chkItems,chkBad,verDiff,attOpts,guideOk,guideCnt,distCnt,calMerge,calBad,xlsx,crc32,colName,rateWait}')();

// 평가 비율: 팀원 6:2:2, 리더 7:2:1 / 성과 안: 경영관리 · 재무 KPI 6:상시 4, 그 외 8:2, 연구소 프로젝트 80
assert.deepStrictEqual(mixOf({type:'팀원',team:'영업팀'}),{W:{perf:60,comp:20,att:20},parts:{kpi:80,routine:20}});
assert.deepStrictEqual(mixOf({type:'팀장',team:'재무팀'}),{W:{perf:70,comp:20,att:10},parts:{kpi:60,routine:40}});
assert.deepStrictEqual(mixOf({type:'팀원',team:'경영관리팀'}).parts,{kpi:60,routine:40});
assert.deepStrictEqual(mixOf({type:'PM',team:'개발1팀',lab:true,prod:[]}).parts,{kpi:80,routine:20}); // 연구소도 KPI 80 : 상시 20
assert.deepStrictEqual(mixOf({type:'팀원',team:'개발2팀',lab:false,prod:['RTU']}).parts,{kpi:80,prod:10,routine:10});
assert.deepStrictEqual(mixOf({type:'팀원',team:'영업팀',prod:['RTU']}).parts,{kpi:80,prod:10,routine:10});
// 전체 비중: 팀원 · 영업팀 KPI 가중치 40% → 60 × 80% × 40% = 19.2%
assert.strictEqual(effW(mixOf({type:'팀원',team:'영업팀'}),'kpi',40),19.2);
assert.deepStrictEqual(secsOf({lab:false}).map(s=>s[0]),['kpi']);
assert.deepStrictEqual(secsOf({lab:false,prod:['RTU']}).map(s=>s[0]),['kpi','prod']);
assert.deepStrictEqual(secsOf({lab:true,prod:[]}).map(s=>s[0]),['kpi']);
assert.strictEqual(MAXN,5);
assert.deepStrictEqual(secsOf({k:'member',prod:['RTU']}).map(s=>s[0]),['kpi','prod','routine']);
assert.deepStrictEqual(secsOf({k:'team'}).map(s=>s[0]),['kpi']);
assert.strictEqual(effW(mixOf({type:'팀원',team:'영업팀'}),'routine',40),4.8);   // 60 × 20% × 40%
assert.strictEqual(effW(mixOf({type:'팀장',team:'재무팀'}),'routine',50),14);    // 70 × 40% × 50%

const it=(id,w,o={})=>({id,sec:'kpi',link:'L',name:'n'+id,formula:'f',target:'t',weight:String(w),...o});
const ms=ids=>ids.map(id=>({item:id,m:'3',plan:'p',out:'o'}));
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
const K3=[it('a',40),it('b',30),it('c',30)],rt=(id,w,name='업무')=>({id,sec:'routine',name,weight:String(w)}),rb=(...r)=>agrBad(mem,{items:[...K3,...r],ms:ms(['a','b','c'])});
assert(rb().some(x=>x.includes('상시업무: 1개 이상')));
assert.deepStrictEqual(rb(rt('r',100)),[]);                                          // 마일스톤 · 산식 · 목표값은 없어도 된다
assert.deepStrictEqual(rb(...Array.from({length:10},(_,i)=>rt('r'+i,10))),[]);          // 10개까지
assert(rb(...Array.from({length:11},(_,i)=>rt('r'+i,i?9:10))).some(x=>x.includes('최대 10개')));
assert(rb(rt('r',60),rt('q',30)).some(x=>x.includes('90%')));
assert.strictEqual(rb(rt('r',100,'')).length,1);
assert(rb(rt('r',100),rt('q','')).some(x=>x.includes('1 ~ 100%')));
// 예전 글 형식 → 줄마다 한 항목, 10줄 넘으면 마지막에 합쳐 내용을 잃지 않는다
assert.deepStrictEqual(splitRt(' 급여\n\n입퇴사 '),['급여','입퇴사']);assert.deepStrictEqual(splitRt(''),[]);
{const x=splitRt(Array.from({length:12},(_,i)=>'n'+i).join('\n'));assert.strictEqual(x.length,10);assert.strictEqual(x[9],'n9 / n10 / n11')}
assert.strictEqual(rtText({items:[...K3,rt('r',60,'급여'),rt('q',40,'입퇴사')]}),'급여 (60%) / 입퇴사 (40%)');
// 마일스톤 기간: 종료월이 시작월보다 빠르면 오류, 같거나 늦으면 통과
const rg=(m2)=>agrBad(mem,{items:[...K3,rt('r',100)],ms:ms(['a','b','c']).map(x=>({...x,m:'6',m2}))});
assert(rg('3').some(x=>x.includes('종료월')));
assert.deepStrictEqual(rg('6'),[]);assert.deepStrictEqual(rg('9'),[]);
// 연구소: 다른 팀과 같이 KPI + 마일스톤 + 상시업무
const lab={k:'member',lab:true,prod:[]};
assert(agrBad(lab,{items:[],ms:[]}).some(x=>x.startsWith('KPI:')));
assert(agrBad(lab,{items:[],ms:[]}).some(x=>x.includes('상시업무')));
assert(!agrBad(lab,{items:[],ms:[]}).some(x=>x.includes('프로젝트')));
console.log('calc ok');

// 분기 점검: 유효 합의서 · 분기 마일스톤 · 제출 검사
{const D={st:'done',items:[1]},V={list:[{items:[2]},{items:[3]}]};
assert.strictEqual(effAgr(D,V),D);assert.strictEqual(effAgr({st:'rejected'},V),V.list[1]);assert.strictEqual(effAgr({st:'rejected'},undefined),null);assert.strictEqual(effAgr(undefined,undefined),null)}
{const M=[{item:'a',m:'3',m2:'4'},{item:'a',m:'7',m2:''},{item:'b',m:'1'},{item:'a',m:'',m2:'5'}],n=q=>msInQ(M,'a',q).length;assert.deepStrictEqual([n('q1'),n('q2'),n('q3')],[1,1,1]);assert.deepStrictEqual(msInQ(undefined,'a','q1'),[])}
{const I=[{id:'a',name:'수주액'}],c=(x,o={})=>({res:{a:x},...o}),ok={st:'순조',now:'2억'};
assert.deepStrictEqual(chkBad('q1',I,c(ok)),[]);assert.strictEqual(chkBad('q1',I,{res:{}}).length,2);
assert(chkBad('q1',I,c({st:'지연',now:'0'}))[0].includes('막힌 점'));assert.deepStrictEqual(chkBad('q1',I,c({st:'주의',now:'1',note:'n'})),[]);
assert(chkBad('q3',I,c(ok))[0].includes('연말 예상'));assert.deepStrictEqual(chkBad('q3',I,c({...ok,fc:'달성'})),[]);
assert(chkBad('q2',I,c(ok,{chg:{on:true,why:' '}}))[0].includes('목표 변경'));assert.deepStrictEqual(chkBad('q2',I,c(ok,{chg:{on:false,why:''}})),[]);
assert.deepStrictEqual(chkItems({items:[{sec:'kpi'},{sec:'routine'},{sec:'prod'}]}).length,2)}
// 확정본 비교: 변경 · 삭제 · 추가, 예전 글 형식 상시업무
{const x=verDiff({items:[it('a',40),it('b',60)]},{items:[it('a',50,{target:'8억'}),it('c',50)]});
assert.deepStrictEqual(x.map(i=>[i.id,i.kind]),[['a','변경'],['b','삭제'],['c','추가']]);assert.deepStrictEqual(x[0].f,[['목표값','t','8억'],['가중치(%)','40','50']]);
assert.deepStrictEqual(verDiff({items:[it('a',40)]},{items:[it('a',40)]}),[]);
const y=verDiff({items:[],routine:'급여'},{items:[rt('r',100,'급여')],routine:'급여 (100%)'});assert.strictEqual(y.length,1);assert.deepStrictEqual(y[0].f,[['내용','급여','급여 (100%)']])}
console.log('check ok');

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
{const d=S(),R=[{id:'r1',name:'급여'},{id:'r2',name:'입퇴사'}];d.routine='';d.kres.r1={result:'12회'};const e=selfBad(d,IT,R);assert.ok(e.length===1&&e[0].includes('상시업무 2 (입퇴사)'));d.kres.r2={result:'15건'};assert.deepStrictEqual(selfBad(d,IT,R),[])} // 상시업무는 항목마다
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
// 첨부 자료: 근거 대상(KPI · 상시업무 · 추가 성과)과 파일명을 함께 적어야 제출된다
{const its=[{id:'a',sec:'kpi',name:'수주'}],rt=[{id:'r',sec:'routine',name:'급여'}],f=(at,o={})=>{const d=S();d.kres.r={result:'12회'};d.attach=at;return selfBad({...d,...o},its,rt).filter(x=>x.startsWith('첨부'))};
 assert.deepStrictEqual(f([{item:'',file:'',what:''}]),[]);assert.deepStrictEqual(f([{item:'a',file:'1.pdf'},{item:'r',file:'2.pdf'}]),[]);
 assert.strictEqual(f([{item:'',file:'1.pdf'}]).length,1);assert.strictEqual(f([{item:'a',file:''}]).length,1);assert.strictEqual(f([{item:'지워진 항목',file:'1.pdf'}]).length,1);assert.strictEqual(f([{item:'x0',file:'1.pdf'}]).length,1);
 assert.deepStrictEqual(f([{item:'x0',file:'1.pdf'}],{extra:[{goal:'g',result:'r'}]}),[]);
 assert.deepStrictEqual(attOpts(its,rt,[],false).map(g=>g[0]),['KPI','상시업무'])}
// 등급 조정: 가이드 인원은 합계가 늘 n명, 다시 불러와도 조정한 등급은 남는다 (비율은 시험용 숫자)
{const g=[10,20,40,20,10];assert(guideOk(g)&&!guideOk([10,20,40,20,9])&&!guideOk(['','','','',''])&&!guideOk(undefined)&&!guideOk([-10,30,40,30,10]));
 assert.deepStrictEqual(guideCnt(10,g),[1,2,4,2,1]);for(let n=0;n<90;n++)assert.strictEqual(guideCnt(n,g).reduce((a,b)=>a+b),n);
 assert.deepStrictEqual(distCnt(['S','A','A+','B','D+','F']),[1,2,1,0,2]);
 const base={a:{fin:92,g:'A+'},b:{fin:81,g:'B+'}},c=calMerge(null,base);assert.deepStrictEqual(c.grades,{a:'A+',b:'B+'});assert.deepStrictEqual(calBad(c,x=>x),[]);
 c.grades.a='A';assert.strictEqual(calBad(c,x=>x).length,1);c.why.a='분포 조정';assert.deepStrictEqual(calBad(c,x=>x),[]);
 const m=calMerge(c,{a:{fin:95,g:'S'},b:{fin:75,g:'B'},z:{fin:60,g:'D+'}});assert.deepStrictEqual(m.grades,{a:'A',b:'B',z:'D+'});assert.strictEqual(m.why.a,'분포 조정')}
// 엑셀 파일: zip 검사값 · 칸 이름 · 글자는 수식이 아니라 글자로 · 못 쓰는 글자는 뺀다
assert.strictEqual(crc32(Buffer.from('123456789')),0xcbf43926);assert.deepStrictEqual([0,25,26,701,702].map(colName),['A','Z','AA','ZZ','AAA']);
{const t=Buffer.from(xlsx([['가',['이름','점수'],[['=1+1 <&\u0001',82.5]]]])).toString('utf8');assert(t.startsWith('PK')&&t.includes('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;&amp;</t>')&&t.includes('<v>82.5</v>')&&!t.includes('<f>'))}
console.log('final ok');

// 1차 평가는 자기평가 제출 뒤(또는 자기평가 마감이 지난 뒤), 2차 평가는 1차 제출 뒤에만
const T='2028-01-10';
assert.strictEqual(rateWait(1,{},{},T),'self');
assert.strictEqual(rateWait(1,{self:true},{},T),'');
assert.strictEqual(rateWait(1,{},{selfDue:'2028-01-10'},T),'self'); // 마감 당일은 아직 기다린다
assert.strictEqual(rateWait(1,{},{selfDue:'2028-01-09'},T),'');
assert.strictEqual(rateWait(1,{self:true},{firstFrom:'2028-01-11'},T),'date');
assert.strictEqual(rateWait(2,{self:true},{},T),'first');
assert.strictEqual(rateWait(2,{first:true},{},T),'');
assert.strictEqual(rateWait(2,{first:true},{secondFrom:'2028-01-11'},T),'date');
console.log('rateWait ok');

// 붉은 박스: 안내 문장마다 고칠 칸의 경로를 함께 준다
{const P=(d,m=team)=>{const at=[];agrBad(m,d,at);return at},I=(...w)=>w.map((x,i)=>it('abc'[i],x)),M=ms(['a','b','c']);
 assert.deepStrictEqual(P({items:I(30,30,40),ms:M}),[]);
 assert.deepStrictEqual(P({items:I(30,5,40),ms:M}),['items.1.weight']);            // 범위를 벗어난 칸만
 assert.deepStrictEqual(P({items:I(30,30,30),ms:M}),[0,1,2].map(i=>`items.${i}.weight`)); // 합계만 틀리면 모든 가중치
 assert.deepStrictEqual(P({items:I(30,30,40),ms:M.map((x,i)=>i===2?{...x,out:' '}:x)}),['ms.2.out']);
 assert.deepStrictEqual(P({items:I(30,30,40),ms:M.slice(1)}),['+ms']);
 const rtI=[rt('r',100),...I(30,30,40)];rtI[1].name='';assert.deepStrictEqual(P({items:rtI,ms:M},mem),['items.1.name']); // 다른 묶음과 섞여도 저장 순서 번호
 const a1=[];chkBad('q3',[{id:'a',name:'n'}],{res:{a:{st:'지연',now:'1'}}},a1);assert.deepStrictEqual(a1,['res.a.note','res.a.fc']);
 const a2=[];evalBad({scores:{perf:'95',comp:'',att:'70'},why:{}},a2);assert.deepStrictEqual(a2,['why.perf','scores.comp']);
 const a3=[],d=S();d.att=[{trait:'',text:''},{trait:'',text:'x'}];d.regret='';selfBad(d,IT,true,a3);assert.deepStrictEqual([...new Set(a3)],['att.1.trait','regret'])}
console.log('miss ok');
