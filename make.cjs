let deck=[],random=a=>a[Math.floor(Math.random()*a.length)]
function add(category,question,answer,pool){
let options=new Set([String(answer)])
while(options.size<4)options.add(String(random(pool)))
deck.push([category,question,...options])}
function set(c,q,rows){let pool=rows.map(r=>r[1]);for(let [a,b] of rows)add(c,q.replace('@',a),b,pool)}
let places=require('/usr/share/iso-codes/json/iso_3166-1.json')['3166-1']
let names=(lang,type='region')=>new Intl.DisplayNames(lang,{type,fallback:'none'})
let en=names('en')
for(let [lang,label] of [['es','Spanish'],['fr','French'],['de','German'],['it','Italian'],['pt','Portuguese']]){
let dict=names(lang)
set('Languages','Which country or territory is called “@” in '+label+'?',places.map(({alpha_2:k})=>[dict.of(k),en.of(k)]).filter(([a,b])=>a&&b&&a!=b))}
set('World codes','Which country or territory has the three-letter ISO code @?',places.map(x=>[x.alpha_3.split('').join(' '),en.of(x.alpha_2)]))
let currencies=names('en','currency')
set('Money','Which currency uses the code @?',Intl.supportedValuesOf('currency').map(x=>[x.split('').join(' '),currencies.of(x)]))
let cities=Intl.supportedValuesOf('timeZone').filter(x=>/^(America|Asia|Europe|Africa|Australia|Pacific)\//.test(x))
let data=require('fs').readFileSync('/usr/share/zoneinfo/zone.tab','utf8').split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>l.split('\t')).filter(x=>cities.includes(x[2])&&!/Island|Center|[0-9]|Indiana\/Knox/.test(x[2]))
let rows=data.map(([country,,city])=>[city.split('/').pop().replaceAll('_',' '),en.of(country)])
set('Geography','Which country or territory is home to the time zone location @?',rows.filter(([a])=>rows.filter(r=>r[0]==a).length==1))
let days='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')
for(let year=1900;year<=2025;year++)for(let m of [0,6]){let d=new Date(Date.UTC(year,m,m?4:1));add('Calendar','What day of the week was '+(m?'July 4':'January 1')+', '+year+'?',days[d.getUTCDay()],days)}
function numeric(c,q,v){add(c,q,v,[v+1,v-1,v+2,v+5,v+10])}
for(let i=1;i<=150;i++){
let n=i,s='';for(let [v,l] of [[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){s+=l;n-=v}
numeric('Roman numerals','What number is represented by the Roman numeral '+s.split('').join(' ')+'?',i)}
console.log(deck.length)
function pairs(c,q,words){set(c,q,words.split('|').map(a=>a.split('=')))}
pairs('Music','Who released the hit single “@”?','Shake It Off=Taylor Swift|Thriller=Michael Jackson|Purple Rain=Prince|Crazy in Love=Beyoncé|Superstition=Stevie Wonder|Rolling in the Deep=Adele|Uptown Girl=Billy Joel|I Try=Macy Gray|Jolene=Dolly Parton|Piano Man=Billy Joel|Lose Yourself=Eminem|Hotline Bling=Drake|Umbrella=Rihanna|Single Ladies=Beyoncé|Bad Romance=Lady Gaga|Flowers=Miley Cyrus|Blinding Lights=The Weeknd|Respect (1967)=Aretha Franklin|Dancing Queen=ABBA|Bohemian Rhapsody=Queen|Hey Jude=The Beatles|Smells Like Teen Spirit=Nirvana|Crazy Train=Ozzy Osbourne|Get Ur Freak On=Missy Elliott|Juicy=The Notorious B.I.G.|Doo Wop (That Thing)=Lauryn Hill|No Scrubs=TLC|Waterfalls=TLC|Yeah! (2004)=Usher|Hello (2015)=Adele|Love Story (2008)=Taylor Swift|Anti-Hero=Taylor Swift|Blank Space=Taylor Swift|HUMBLE.=Kendrick Lamar|Alright (2015)=Kendrick Lamar|Super Bass=Nicki Minaj|All of Me (2013)=John Legend|Fallin’ (2001)=Alicia Keys|Let’s Stay Together (1971)=Al Green|What’s Going On (1971)=Marvin Gaye')
pairs('Books','Who wrote “@”?','Beloved=Toni Morrison|The Color Purple=Alice Walker|Native Son=Richard Wright|Invisible Man (1952)=Ralph Ellison|Kindred=Octavia Butler|The Fire Next Time=James Baldwin|I Know Why the Caged Bird Sings=Maya Angelou|The Souls of Black Folk=W. E. B. Du Bois|Their Eyes Were Watching God=Zora Neale Hurston|The Great Gatsby=F. Scott Fitzgerald|Pride and Prejudice=Jane Austen|A Christmas Carol=Charles Dickens|The Hobbit=J. R. R. Tolkien|Frankenstein=Mary Shelley|Dracula=Bram Stoker|Hamlet=William Shakespeare|The Raven=Edgar Allan Poe|Little Women=Louisa May Alcott|The Shining=Stephen King|The Hunger Games=Suzanne Collins|The Cat in the Hat=Dr. Seuss|The Adventures of Tom Sawyer=Mark Twain|Charlotte’s Web=E. B. White|Jane Eyre=Charlotte Brontë|Wuthering Heights=Emily Brontë|Animal Farm=George Orwell|The Grapes of Wrath=John Steinbeck|Things Fall Apart=Chinua Achebe')
pairs('Sports','Which sport is @ best known for?','LeBron James=Basketball|Serena Williams=Tennis|Simone Biles=Gymnastics|Tiger Woods=Golf|Babe Ruth=Baseball|Michael Phelps=Swimming|Usain Bolt=Sprinting|Muhammad Ali=Boxing|Pelé=Soccer|Wayne Gretzky=Ice hockey|Tom Brady=American football|Jackie Robinson=Baseball|Caitlin Clark=Basketball|Shaquille O’Neal=Basketball|Venus Williams=Tennis|Mike Tyson=Boxing|Mia Hamm=Soccer|Jesse Owens=Track and field|Patrick Mahomes=American football|Sidney Crosby=Ice hockey|Lionel Messi=Soccer|Naomi Osaka=Tennis|Stephen Curry=Basketball|Derek Jeter=Baseball|Hank Aaron=Baseball|Katie Ledecky=Swimming|Jack Nicklaus=Golf|Floyd Mayweather Jr.=Boxing|Jerry Rice=American football|Billie Jean King=Tennis')
for(let i=2;deck.length<2500;i++){
for(let [c,q,v] of [['Sports','How many points are '+i+' three-pointers worth in basketball?',3*i],['Kitchen','How many tablespoons are in '+i+' US cups?',16*i],['Time','How many minutes are in '+i+' hours?',60*i],['Music','How many beats are in '+i+' full measures of four-four time?',4*i],['Sports','How many points are '+i+' touchdowns worth before conversions?',6*i],['Measures','How many inches are in '+i+' yards?',36*i],['Numbers','What is the square of '+i+'?',i*i],['Time','How many days are in '+i+' weeks?',7*i],['Numbers','What is 25 percent of '+i*4+'?',i],['Measures','How many sides do '+i+' separate pentagons have altogether?',5*i]])if(deck.length<2500)numeric(c,q,v)}
if(new Set(deck.map(r=>r[1])).size!==2500||deck.some(r=>r.length!==6||r.includes('undefined')))throw Error()
require('fs').writeFileSync('dist/deck.js','const deck='+JSON.stringify(deck))
