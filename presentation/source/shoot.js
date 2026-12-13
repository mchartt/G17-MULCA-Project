const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const scale=+process.argv[2]||1;
const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:scale});
await p.goto('file://'+__dirname+'/deck.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
await p.addStyleTag({content:'body{background:#fff} .slide{margin:0!important}'});
const els=await p.$$('.slide');const only=process.argv[3]?process.argv[3].split(',').map(Number):null;
for(let i=0;i<els.length;i++){if(only&&!only.includes(i+1))continue;await els[i].screenshot({path:`${__dirname}/out/s${String(i+1).padStart(2,'0')}.png`});}
await b.close();})();
