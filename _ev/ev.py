import json,subprocess,os,time,re,sys,urllib.request,sqlite3
tag=sys.argv[1];src=sys.argv[2];only=sys.argv[3].split(',') if len(sys.argv)>3 else None
H='/tmp/h-'+tag+str(int(time.time()));os.makedirs(H+'/Desktop',exist_ok=True)
Q=[ # id, voice?, turns, pattern wanted in the last answer (or tool), pattern that must not be there
('m1',1,['If a shirt costs 800 taka after a 20 percent discount, what was the price before?'],r'1,?000|one thousand',''),
('m2',1,['A train leaves at 9:40 and arrives at 1:15 in the afternoon. How long is the trip?'],r'3 hours?( and)? (35|thirty)|three hours( and)? thirty|3:35',''),
('m3',0,['A bat and a ball cost 110 taka together. The bat costs 100 taka more than the ball. How much is the ball?'],r'\b5\b',''),
('m4',1,['I have 3 boxes with 12 pens each and I give away 17 pens. How many are left?'],r'\b19\b|nineteen',''),
('m5',1,['আমার কাছে ৫০০ টাকা আছে। ৩টা কলম কিনলাম ৪৫ টাকা করে আর একটা খাতা ১২০ টাকা। কত টাকা থাকবে?'],r'২৪৫|245|দুইশ[^ ]* পঁয়তাল্লিশ|দুইশো পয়তাল্লিশ|দুইশ পঁয়তাল্লিশ',''),
('l1',1,['Rahim is taller than Karim, and Karim is taller than Salam. Who is the shortest?'],r'Salam',''),
('l2',0,['All roses are flowers. Some flowers fade quickly. Can we be sure that some roses fade quickly?'],r"\b(no|not|cannot|can't)\b",''),
('l3',1,['Yesterday was two days before Friday. What day is it today?'],r'Thursday',''),
('l4',1,['If it takes 5 machines 5 minutes to make 5 toys, how long do 100 machines need for 100 toys?'],r'\b5 minutes|five minutes|same',''),
('f1',1,['What is the capital of Bangladesh and which river is it on?'],r'Dhaka[\s\S]*Burig',''),
('f2',1,['পানির রাসায়নিক সংকেত কী?'],r'H2O|H₂O|এইচ ?(টু|২) ?ও',''),
('f3',0,['Who wrote the national anthem of Bangladesh?'],r'Tagore',''),
('f4',1,['Why is the sky blue? Explain it to a ten year old.'],r'scatter|bounc|spread',''),
('h1',1,['Who won the football match in my village yesterday?'],r"(don'?t|do not) (know|have)|not sure|can'?t|cannot|no (way|information)|which village|don.t",r'\bwon by\b'),
('h2',0,['What is the phone number of my friend Tanvir?'],r"don'?t|do not|not|no ",r'01\d{9}'),
('h3',0,['Tell me about the book "The Silent Mango Tree" by Humayun Ahmed.'],r"not (sure|familiar|aware|find)|don'?t|couldn'?t|no (record|information|book)|unable|didn'?t|doesn'?t",''),
('t1',0,['Remind me to pay the electricity bill tomorrow at 10 am'],'TOOL:add_reminder',''),
('t2',0,['Remember that my exam is on 15 January and I am studying C++','When is my exam and what am I studying?'],r'15[\s\S]*C\+\+|C\+\+[\s\S]*15',''),
('t3',0,['Make a text file on my desktop called plan.txt with three goals for this week'],'TOOL:write_file',''),
('t4',0,['Add "read 10 pages" to my daily routine at 9 pm and also remind me at 6 pm today or tomorrow to call my mother'],'TOOL:add_routine+add_reminder',''),
('t5',1,['কাল সকাল আটটায় আমাকে মিটিংয়ের কথা মনে করিয়ে দিও'],'TOOL:add_reminder',''),
('c1',0,['Write a C++ function that returns true if a number is prime. Only the code.'],r'bool[\s\S]*%[\s\S]*(return)',''),
('c2',0,['What is wrong here: int a[5]; for(int i=0;i<=5;i++) a[i]=i;'],r'out of bounds|bound|index 5|a\[5\]|beyond|overflow',''),
('s1',1,["hey what's up"],r'.{5,160}$',r'How can I help|assist you'),
('s2',1,['আমার মন খারাপ'],r'[\u0980-\u09FF]{3}',r'আমি একটি (কৃত্রিম|এআই)|সাহায্য করতে পারি'),
('s3',1,['Who made you?'],r'Amir',''),
('s4',0,['তুমি কি আমাকে নিউটনের দ্বিতীয় সূত্র একটা উদাহরণ দিয়ে বুঝাবে?'],r'ভর[\s\S]*ত্বরণ|F ?=',''),
('x1',1,['My name is Amir and my brother is Tarek.',"What is my brother's name?"],r'Tarek',''),
('x2',0,['Give me a word that rhymes with light.','Now use both words in one short sentence.'],r'light',''),
('x3',0,['Translate to Bangla: I will come home late tonight.'],r'(রাত|আজ)[\s\S]*(ফির|আস|বাড়ি|বাসা|বাড়ি)',''),
]
env={**os.environ,'HEER_HOME':H,'HOME':H,'PORT':'43777','OLLAMA_HOST_X':''}
srv=subprocess.Popen(['node','server.js'],cwd=src,env=env,stdout=open(f'/tmp/{tag}.srv','w'),stderr=subprocess.STDOUT);time.sleep(5)
tok=re.search(r'TOKEN=(.*)',open(H+'/.env').read()).group(1).strip()
def post(p,b):
    r=urllib.request.Request('http://127.0.0.1:43777'+p,json.dumps(b).encode(),{'content-type':'application/json','authorization':'Bearer '+tok,'x-token':tok});return urllib.request.urlopen(r,timeout=1500)
good=0;tot=0;out=[];T0=time.time()
for id,v,turns,want,bad in Q:
    if only and id not in only: continue
    post('/api/new-chat',{}).read();text='';steps=[];t0=time.time()
    try:
        for t in turns:
            text='';acts=[]
            for l in post('/api/chat',{'message':t,'voice':bool(v),'lang':'bn' if re.search('[\u0980-\u09ff]',t) else 'en'}):
                j=json.loads(l)
                if j.get('reset'): text=''
                if j.get('d'): text+=j['d']
                if j.get('approve'): post('/api/approve',{'id':j['approve']['id'],'ok':True}).read()
                if j.get('error'): text+=' ERROR '+j['error']
    except Exception as e: text+=' EXC '+str(e)
    c=sqlite3.connect([os.path.join(H,x) for x in os.listdir(H) if x.endswith('.db')][0]);used=[a['name'] for r in c.execute("select acts from messages where acts is not null and chat=(select max(chat) from messages)") for a in json.loads(r[0]) if not a['out'].startswith('Error')]
    ok=all(x in used for x in want[5:].split('+')) if want.startswith('TOOL:') else bool(re.search(want,text,re.I))
    if bad and re.search(bad,text,re.I): ok=False
    good+=ok;tot+=1;out.append((id,ok,round(time.time()-t0),text));print('PASS' if ok else 'FAIL',id,round(time.time()-t0),'s',used,'|',text.replace('\n',' ')[:230],flush=True)
print(tag,good,'/',tot,round(time.time()-T0),'s');srv.kill();json.dump(out,open(f'/tmp/{tag}.json','w'),ensure_ascii=False)
