// node test/rules-eval.test.js [규칙 파일] — firestore.rules의 연말 평가 조건(self · first · second)과 목표합의서 작성 시작일 · 상위 확정(agr)을 꺼내 상황별로 돌려 본다
// shortcut: 규칙 문법을 JS로 바꿔 읽는 간이 시험이다. 문법 오류는 Firebase 콘솔이 게시할 때 잡는다. Java가 있으면 공식 에뮬레이터로 바꾼다
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(process.argv[2]||__dirname+'/../firestore.rules','utf8').replace(/\r/g,'').replace(/^\s*\/\/.*$/gm,'');
const js=e=>e.replace(/\/databases\/\$\(database\)\/documents((?:\/(?:\$\((?:[^()]|\([^()]*\))*\)|\w+))+)/g,(_,p)=>'`'+p.slice(1).replace(/\$\(((?:[^()]|\([^()]*\))*)\)/g,'${$1}')+'`')
 .replace(/\bis string\b/g,'instanceof Str').replace(/\bis map\b/g,'instanceof RMap').replace(/(\w+(?:\.\w+)*) instanceof Str/g,"(typeof $1=='string')").replace(/([\w.]+\([^()]*\)) in (\[[^\]]*\])/g,'has($2,$1)').replace(/(\S+) in (\w[\w.]*)/g,'has($2,$1)').replace(/, \{\}\)/g,', new RMap({}))').replace(/, \[\]\)/g,', list([]))');
const grab=n=>{const i=src.search(new RegExp('function '+n+'\\('));if(i<0)return'';let d=0,j=src.indexOf('{',i);for(;;j++){if(src[j]==='{')d++;if(src[j]==='}'&&!--d)break}return js(src.slice(i,j+1))};
const rule=(col,op)=>{const b=src.slice(src.search(new RegExp(`match /${col}/\\{\\w+\\} \\{`))),m=b.match(new RegExp(`allow ${op}: if ([\\s\\S]*?);`));return js(m[1])};
// 규칙의 지도(map)와 목록(list) 흉내
class RMap{constructor(o){Object.assign(this,o)}get(k,d){return k in this?this[k]:d}keys(){return list(Object.keys(this))}}
const list=a=>{a.size=()=>a.length;a.hasOnly=b=>a.every(x=>b.includes(x));a.removeAll=b=>list(a.filter(x=>!b.includes(x)));return a};
const wrap=v=>Array.isArray(v)?list(v.map(wrap)):v&&typeof v==='object'?new RMap(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,wrap(x)]))):v;
String.prototype.matches=function(r){return new RegExp('^(?:'+r+')$').test(this)};
const FN=['stopped','isAdmin','isMaster','menuOn','me','staff','isMe','line','hasLine','cfgm','evDay','todayKst','notSubmitted','score','selfOk','rater','begun','evOpen','rater1','rater2','selfIn','done','evalOk','manages','isAuthor','editable','agrKeys','agrOpen','parentDone'];
function can(op,col,uid,db,day,data,P='u1'){const t=day.split('-').map(Number),cur=db[col+'/'+P];
 const env={RMap,list,has:(o,k)=>Array.isArray(o)?o.includes(k):k in o,int:Number,duration:{value:()=>0},resource:cur?{data:wrap(cur)}:null,
  request:{auth:{uid},time:{valueOf:()=>0},resource:{data:wrap(data||{})}},exists:p=>p in db,get:p=>{if(!(p in db))throw Error('없는 문서 '+p);return{data:wrap(db[p])}},id:P,a:P};
 const body=FN.map(n=>n==='todayKst'?`function todayKst(){return ${t[0]*1e4+t[1]*100+t[2]}}`:grab(n)).join('\n').replace(/\.replace\('-', ''\)/g,".replaceAll('-','')")+`\nfunction logged(){return false}\nfunction logOk(){return true}\nfunction myTurn(){return false}\nreturn !!(${rule(col,op)});`;
 try{return new Function(...Object.keys(env),body)(...Object.values(env))}catch(e){if(e instanceof SyntaxError||e instanceof ReferenceError)throw e;if(!/^없는 문서/.test(e.message))throw e;return false}} // 없는 문서를 읽으면 규칙은 거부한다. 다른 오류는 시험 도구 문제이므로 드러낸다
const st=from=>['s2','s3','s4','q1','q2','q3'].map(k=>({k,from:'2026-12-17'})).concat({k:'ev',from});
const DB=(from,evd={},x={},cfg={})=>({'config/main':{stages:st(from),evd,...cfg},'users/u1':{},'users/lead':{},'users/exec':{},'users/etc':{},'lines/p_u1':{author:'u1',chain:['lead','HR','exec']},...x});
const S={submitted:true,submittedAt:1,at:1},ev=(o={})=>({scores:{perf:'75',comp:'75',att:'75'},why:{},opinion:'',promo:'',submitted:true,submittedAt:1,at:1,...o}),sf={kres:{},selfScore:{perf:'80',comp:'80',att:'80'},submitted:true,submittedAt:1,at:1};
const W='create, update',D='2028-01-10',ON='2028-01-02',res=[];
const T=(name,want,...a)=>{const got=can(...a);res.push([got===want?'ok ':'BAD',want?'허용':'차단',name]);};
// 기간
T('시작일 비어 있음: 팀장 1차 저장',false,W,'first','lead',DB('',{},{'self/u1':S}),D,ev());
T('시작 전날: 팀장 1차 저장',false,W,'first','lead',DB('2028-01-11',{},{'self/u1':S}),D,ev());
T('시작일 비어 있음: 직원 자기평가 저장',false,W,'self','u1',DB(''),D,sf);
T('시작 당일: 직원 자기평가 저장',true,W,'self','u1',DB(D),D,sf);
T('시작일 비어 있음: 팀장이 제출된 자기평가 읽기',false,'read','self','lead',DB('',{},{'self/u1':S}),D);
T('일정 순서가 다르면 닫힘',false,W,'self','u1',{...DB(ON),'config/main':{stages:st(ON).reverse(),evd:{}}},D,sf);
// 자기평가 → 1차
T('기간 중 · 자기평가 없음: 1차 저장',false,W,'first','lead',DB(ON),D,ev());
T('기간 중 · 자기평가 작성 중: 1차 임시저장',false,W,'first','lead',DB(ON,{},{'self/u1':{...S,submitted:false}}),D,ev({submitted:false}));
T('자기평가 제출: 1차 임시저장',true,W,'first','lead',DB(ON,{},{'self/u1':S}),D,ev({submitted:false}));
T('자기평가 제출: 1차 제출',true,W,'first','lead',DB(ON,{},{'self/u1':S}),D,ev());
T('자기평가 마감 당일 · 미제출: 1차 저장',false,W,'first','lead',DB(ON,{selfDue:D}),D,ev());
T('자기평가 마감 다음 날 · 미제출: 1차 저장',true,W,'first','lead',DB(ON,{selfDue:'2028-01-09'}),D,ev());
T('1차 시작일 전: 1차 저장',false,W,'first','lead',DB(ON,{firstFrom:'2028-01-15'},{'self/u1':S}),D,ev());
T('1차 제출 뒤 마감 전: 고쳐 제출',true,W,'first','lead',DB(ON,{firstDue:D},{'self/u1':S,'first/u1':ev()}),D,ev());
T('1차 제출 뒤 마감 지남: 고쳐 제출',false,W,'first','lead',DB(ON,{firstDue:'2028-01-09'},{'self/u1':S,'first/u1':ev()}),D,ev());
// 1차 → 2차
T('1차 없음: 2차 저장',false,W,'second','exec',DB(ON,{},{'self/u1':S}),D,ev());
T('1차 제출: 2차 저장',true,W,'second','exec',DB(ON,{},{'self/u1':S,'first/u1':ev()}),D,ev());
T('시작일 비어 있음: 2차 저장',false,W,'second','exec',DB('',{},{'self/u1':S,'first/u1':ev()}),D,ev());
T('1차 제출: 2차 평가자가 1차 읽기',true,'read','first','exec',DB(ON,{},{'first/u1':ev()}),D);
// 남의 것
T('피평가자가 자기 1차 점수 읽기',false,'read','first','u1',DB(ON,{},{'first/u1':ev()}),D);
T('다른 직원이 자기평가 읽기',false,'read','self','etc',DB(ON,{},{'self/u1':S}),D);
T('다른 직원이 1차 저장',false,W,'first','etc',DB(ON,{},{'self/u1':S}),D,ev());
T('2차 평가자가 1차 저장',false,W,'first','exec',DB(ON,{},{'self/u1':S}),D,ev());
T('메뉴 OFF: 1차 저장',false,W,'first','lead',DB(ON,{},{'self/u1':S},{menu:{eval:false}}),D,ev());
T('100점 넘는 점수',false,W,'first','lead',DB(ON,{},{'self/u1':S}),D,ev({scores:{perf:'101',comp:'75',att:'75'}}));
T('사용 중지한 팀장',false,W,'first','lead',DB(ON,{},{'self/u1':S,'users/lead':{disabled:true}}),D,ev());
// 관리자
T('마스터: 자기평가 읽기 (시작 전에도)',true,'read','self','boss',{...DB('',{},{'self/u1':S}),'admins/boss':{role:'master'},'users/boss':{}},D);
T('마스터: 보안 기록 없이 저장',false,W,'first','boss',{...DB(ON,{},{'self/u1':S}),'admins/boss':{role:'master'},'users/boss':{}},D,ev());
// 목표합의서 작성 시작일 (이력 · 승인 차례는 여기서 보지 않는다)
const A=(s2,s3,x={},cfg={})=>({'config/main':{stages:[{k:'s2',from:s2},{k:'s3',from:s3}],...cfg},'users/u1':{},'lines/p_u1':{author:'u1',chain:['lead'],parent:'t_팀'},'lines/t_팀':{author:'u1',chain:['HR'],parent:'d_부'},'lines/d_부':{author:'u1',chain:['HR'],parent:null},...x});
const G=(st='draft')=>({kind:'leader',items:[],ms:[],routine:'',st,step:0,msg:'',log:[{act:'컨펌 요청'}],at:1}),AT=(name,want,p,db,data=G())=>T(name,want,W,'agr','u1',Object.fromEntries(Object.entries({...(p==='p_u1'?{'agr/t_팀':{st:'done'}}:p==='t_팀'?{'agr/d_부':{st:'done'}}:{}),...db}).filter(e=>e[1])),D,data,p);
AT('개인 시작일 비어 있음: 임시저장',false,'p_u1',A(ON,''));
AT('개인 시작일 비어 있음: 제출',false,'p_u1',A(ON,''),G('review'));
AT('개인 시작 전날: 임시저장',false,'p_u1',A(ON,'2028-01-11'));
AT('개인 시작 당일: 임시저장',true,'p_u1',A(ON,D));
AT('개인 시작 당일: 제출',true,'p_u1',A(ON,D),G('review'));
AT('개인 시작일만 비어 있음: 팀 임시저장',true,'t_팀',A(ON,''));
AT('개인 시작일만 비어 있음: 부문 제출',true,'d_부',A(ON,''),G('review'));
AT('팀 시작일 비어 있음: 팀 임시저장',false,'t_팀',A('',ON));
AT('수정 요청 받은 개인: 다시 제출',true,'p_u1',A(ON,ON,{'agr/p_u1':G('rejected')}),G('review'));
AT('이미 제출한 개인: 고쳐 저장',false,'p_u1',A(ON,ON,{'agr/p_u1':G('review')}));
// 부문 확정 → 팀, 팀 확정 → 개인
const U=(p,st)=>({['agr/'+p]:{st}});
for(const st of ['draft','review','rejected']){AT(`부문 ${st}: 팀 임시저장`,false,'t_팀',A(ON,ON,U('d_부',st)));AT(`팀 ${st}: 개인 제출`,false,'p_u1',A(ON,ON,U('t_팀',st)),G('review'))}
AT('부문 문서 없음: 팀 임시저장',false,'t_팀',A(ON,ON,{'agr/d_부':undefined}));
AT('팀 문서 없음: 개인 임시저장',false,'p_u1',A(ON,ON,{'agr/t_팀':undefined}));
AT('부문만 확정 · 팀 작성 중: 개인 임시저장',false,'p_u1',A(ON,ON,U('t_팀','draft')));
AT('부문 확정: 팀 제출',true,'t_팀',A(ON,ON),G('review'));
AT('팀 확정: 개인 제출',true,'p_u1',A(ON,ON),G('review'));
AT('부문은 상위 없이 임시저장',true,'d_부',A(ON,ON));
AT('상위 정보가 아직 없음: 개인 임시저장',false,'p_u1',A(ON,ON,{'lines/p_u1':{author:'u1',chain:['lead']}}));
res.forEach(r=>console.log(r.join(' ')));const bad=res.filter(r=>r[0]==='BAD').length;console.log(`${res.length}건 중 불일치 ${bad}건`);assert.strictEqual(bad,0);
