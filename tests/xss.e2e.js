const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  let pwned = false; const errs=[];
  await pg.exposeFunction('__pwn', () => { pwned = true; });
  pg.on('pageerror', e => errs.push(String(e).slice(0,150)));
  pg.on('dialog', d => d.dismiss());
  await pg.route('**/*', r => r.request().url().startsWith(process.env.BASE_URL) ? r.continue() : r.abort());
  await pg.goto(process.env.BASE_URL+'/index.html');
  await require('./helpers').createUserUI(pg, 'T', '493817', 'abcdef', null, 'abcdef');
  await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000});
  const r = await pg.evaluate(async () => {
    const evil = '"><img src=x onerror=__pwn()>';
    const data = { students:[evil, 'ok'], subjects:[evil],
      incidents:[
        {id:'a" onmouseover="__pwn()', student:'ok', date:'2025-10-01T10:00', slotRange:'<img src=x onerror=__pwn()>', block:'m', subject:evil},
        {id:'b', student:'ok', date:'<img src=x onerror=__pwn()>', slotRange:'9-10', block:'m'},
        {id:'c', student:'ok', date:'2025-10-02T10:00', slotRange:'9-10', block:'m', notes:'=cmd|calc'} ],
      attachments:{ ok:[
        {id:'1',name:'x',url:'javascript:__pwn()'},
        {id:'2',name:'h',mime:'application/pdf',dataUrl:'data:text/html;base64,PHNjcmlwdD5fX3B3bigpPC9zY3JpcHQ+'},
        {id:'3',name:'good',url:'https://example.com'} ]}};
    const s = sanitizeBackup(data);
    return { inc:s.incidents.map(i=>i.id+'|'+i.slotRange), att:s.attachments.ok.map(a=>a.id), csv:csvSafe('=cmd'), safe:[isSafeUrl('javascript:1'),isSafeUrl('https://a.b')] };
  });
  console.log(JSON.stringify(r)); console.log('pwned',pwned,'errs',errs);
  if (pwned || r.att.join()!=='3' || r.csv!=="'=cmd" || r.safe[0]!==false) { console.error('FALLO XSS'); process.exit(1); }
  await b.close();
})();
