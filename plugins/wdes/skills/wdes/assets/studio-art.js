function studioArt(id) {
  // Keep gradients and clips local when several previews share a document.
  const uid = 'wdes' + (studioArt.serial = (studioArt.serial || 0) + 1) + '-';
  const ref = key => `url(#${uid}${key})`;
  const many = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
  let seed = 451;
  const rnd = n => ((seed = seed * 16807 % 2147483647) % n);
  const group = (transform, content) => `<g transform="${transform}">${content}</g>`;
  const path = (d, fill, attrs='') => `<path d="${d}" fill="${fill}" ${attrs}/>`;
  const line = (d, stroke, width=1, opacity=1) => path(d,'none',`stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"`);
  const ellipse = (x,y,a,b,fill) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}"/>`;
  const circle = (x,y,r,c) => ellipse(x,y,r,r,c);
  const box = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const ground = c => box(0,0,480,360,c);
  let defs = '', art = '';
  function shade(key, colors, x=0, y=1) {
    defs += `<linearGradient id="${uid}${key}" x2="${x}" y2="${y}">` +
      colors.map((color,i) => `<stop offset="${i/(colors.length-1)}" stop-color="${color}"/>`).join('') + '</linearGradient>';
    return ref(key);
  }
  function clip(key, shape, content) {
    defs += `<clipPath id="${uid}${key}">${shape}</clipPath>`;
    return `<g clip-path="${ref(key)}">${content}</g>`;
  }

  if (id === 'booking') {
    const pine = 'M0 0L-3 16 -1 15 -6 28 -3 26 -9 41 -4 38 -13 56 -7 53 -16 73 -10 70 -20 93 -2 89 -2 100 2 100 2 89 18 93 10 70 15 73 7 53 12 56 5 38 9 41 3 26 6 28 1 15 3 16Z';
    const grove = (count,x,y,step,h,range,color) => many(count,i => {
      const size = h+rnd(range);
      return group(`translate(${x+i*step} ${y-size}) scale(${size/100})`,path(pine,color));
    });
    art = ground(shade('sky',['#8fc0c1','#ffedc4','#ffe09c'])) +
      circle(188,99,47,'#fff5ca') +
      line('M61 64h68m-84 5h42m158 27h80m-29-5h54','#fff8df',2,.6) +
      path('M0 123L50 99 110 137 164 115 206 134 284 63 310 90 325 80 411 144 480 90V220H0Z','#8da8a5') +
      path('M206 134L284 63 310 90 325 80 349 98 327 92 311 107 293 95 285 105 284 82 267 108 266 94 242 124 246 110Z','#fff4db') +
      path('M284 82L280 118 303 146 271 136 248 162 202 156 251 120 245 136Z','#638a8b') +
      path('M0 65Q58 73 124 138L216 174 309 130 380 110 480 56V220H0Z',shade('haze',['#386a71','#b7c8ac'])) +
      path('M0 123Q85 121 171 184L283 188Q380 127 480 111V215H0Z','#477b77') +
      grove(70,-3,205,7,21,20,'#58857c') +
      path('M0 173Q150 209 480 160V215H0Z',shade('mist',['#72998b','#e8dcb0'])) +
      box(0,205,480,160,shade('water',['#a6c5ac','#448c8b','#114d5a'])) +
      path('M0 205L480 205V318L358 285 324 278 237 250 293 230 0 233Z','#185957','opacity=".48"') +
      many(29,i => line(`M${276+i+Math.round(6*Math.sin(i*4))} ${228+i*2.3}h${92-i*3}`,
        i%3?'#f78f47':'#ffbf72',i%4===0?1:2,.72-i*.022)) +
      many(115,() => line(`M${rnd(485)-30} ${209+rnd(153)}h${6+rnd(66)}`,rnd(2)?'#fff3cc':'#0e4048',1+rnd(2),.24)) +
      many(54,() => line(`M${149+rnd(55)} ${207+rnd(135)}h${5+rnd(39)}`,'#ffe7a9',1+rnd(3),.7)) +
      grove(13,0,211,7,37,55,'#225351') +
      grove(21,264,221,11,46,62,'#235853') +
      grove(9,381,223,14,86,94,'#103f40') +
      path('M480 181L403 200 330 206 262 216 211 220 264 226 480 234Z','#143c39') +
      path('M251 215L301 203 480 210 480 229 343 217Z','#ac753c') +
      group('translate(268 143)',
        path('M0 41L30 0 63 42V72H0Z','#ee843d') +
        box(61,39,47,33,'#b84623') +
        many(18,i => line(`M${2+i*6} 43v28`,'#772e1e',1,.46)) +
        path('M29 0H81L115 44H60Z','#153b40') +
        box(80,4,9,20,'#1b3435') +
        line('M-5 45L30 -2 64 45','#662f21',6) +
        line('M-5 43L30 -4 82 -4','#ffd18a',2) +
        box(21,43,16,29,'#49362a') + box(24,46,10,13,'#ffcc72') +
        box(24,21,12,13,'#66351f') + box(26,23,8,9,'#ffe598') +
        many(2,i => box(68+21*i,48,15,15,'#673729') + box(70+21*i,50,11,11,'#ffd16d')) +
        box(-2,70,113,5,'#192f2c')) +
      path('M320 220H342L273 246H217Z','#dbac72') +
      many(7,i => line(`M${320-i*14} ${220+i*3.5}h${22+i*5}`,'#764826',1)) +
      box(217,245,57,5,'#422d20') + box(222,239,5,22,'#233834') + box(263,238,5,23,'#233834') +
      grove(4,420,264,21,135,106,'#123935') +
      path('M480 227L423 249 396 248 355 268 480 283ZM0 178L94 197 133 212H0Z','#113634') +
      grove(4,0,349,21,163,126,'#0c3032') +
      path('M0 300Q128 336 180 360H0ZM480 313L413 321 360 360H480Z','#0c3032') +
      many(3,i => line(`M${107+22*i} ${93-i*9}q4 -1 7 4q1 -5 7 -6`,'#2b4a47',1.5));
  } else if (id === 'commerce') {
    const form = 'M198 69H280Q275 108 283 122C297 146 350 155 347 218Q345 263 308 302Q246 319 174 302Q135 265 133 218C131 153 187 145 197 122Q202 110 198 69Z';
    art = ground(shade('plaster',['#e9c395','#f7dfbb','#f3d5ac'],1,.4)) +
      path('M0 0H314L0 253ZM372 0H419L0 334V295Z','#ab714f','opacity=".32"') +
      path('M0 249L480 224V360H0Z','#e4b883') +
      path('M236 309L0 309V251L209 264Z','#ad714e') +
      ellipse(224,304,91,11,'#935735') +
      path(form,shade('clay',['#93694a','#d6b18a','#f6e2c2','#fff2d7','#f2d8b7'],1,0)) +
      clip('surface',path(form,'white'),
        many(5,i => line(`M115 ${158+i*23}Q228 ${192+i*23} 360 ${156+i*23}`,i%2?'#bd582e':'#244950',i%2?5:12)) +
        many(10,i => line(`M128 ${133+i*14}Q235 ${165+i*14} 358 ${138+i*14}`,'#783e26',1,.22)) +
        many(220,()=>circle(133+rnd(219),74+rnd(240),.4+rnd(3)/4,'#835b40')) +
        path('M110 50H214Q226 113 201 147Q130 203 196 320H114Z','#492815','opacity=".16"')) +
      line('M198 92Q235 104 279 92','#275556',6) +
      ellipse(239,69,42,8,'#fff1d2') + ellipse(239,69,35,5,'#8d5f3b');
  } else if (id === 'menu') {
    const herb = (x,y,angle) => group(`translate(${x} ${y}) rotate(${angle})`,
      path('M0 0Q-31 -16 0 -43Q29 -27 0 0','#276035') +
      path('M0 0Q-31 -16 0 -43Q-6 -21 0 0','#62873b') +
      line('M0 3Q-5 -17 0 -38','#b7bc55',1.5));
    art = ground('#943d25') +
      many(18,i=>line(`M0 ${i*22}h480`,'#fbd899',1,.25)+line(`M${i*30} 0v360`,'#fbd899',2,.19)) +
      ellipse(232,193,166,166,'#642f21') +
      circle(240,180,163,shade('dish',['#fffbdd','#ddbb8a'],.6,1)) +
      circle(240,180,151,'#293f3b') + circle(240,180,148,'#fcf0c9') +
      many(52,i=>group(`rotate(${i*360/52} 240 180)`,ellipse(240,46,3,7,'#34564a'))) +
      circle(240,180,120,'#bc9262') + circle(240,180,116,'#b13f1b') +
      clip('bowl',circle(240,180,114,'white'),many(35,i=>{
        const noodle = `M${141+rnd(37)} 180C127 56 349 63 328 181S${99+rnd(106)} 317 ${183+rnd(42)} 184Q228 113 279 176`;
        return group(`rotate(${i*61} 240 180) translate(${rnd(53)-26} ${rnd(40)-20})`,
          line(noodle,'#ac4616',10) + line(noodle,i%3?'#efa131':'#ffd36a',7)+line(noodle,'#ffe59a',1,.8));
      })) +
      many(12,i => group(`rotate(${i*30} 240 180)`,circle(244,85,11,'#bf2717') + ellipse(248,82,4,2,'#ff8354'))) +
      many(85,()=>group(`rotate(${rnd(360)} 240 180)`,box(240,80+rnd(100),2+rnd(7),3,rnd(4)?'#ffe9af':'#274732'))) +
      herb(240,180,5)+herb(240,180,110)+herb(240,180,-80)+herb(178,221,-120)+herb(286,146,71);
  } else {
    const dark = '#1b3346', ivory = '#fff9dc';
    if (id === 'general') {
      const arch = 'M145 263V133A95 95 0 0 1 335 133V263Z';
      art = ground('#e4ceb2') +
        path('M0 0H260L0 230ZM345 0H480V245H68Z','#f9eacf') +
        clip('window',path(arch,'white'),
          ground(shade('vista',['#39878f','#fff0c8'])) + circle(256,116,39,'#fff9de') +
          path('M135 121Q225 189 342 143V268H135Z','#5e9790') +
          path('M135 227Q237 175 342 165V268H135Z','#235868') +
          path('M135 170Q240 199 342 261H135Z','#163b40') +
          path('M145 264V125A93 93 0 0 1 240 38Q165 64 165 133V264Z','#ad744c')) +
        many(5,i=>box(145-i*17,259+i*18,190+i*34,18,i%2?'#a77251':'#fff3d8'));
    } else if (id === 'directory') {
      art = ground('#efe4c5') +
        group('rotate(-21 240 180)',many(11,i => line(`M-100 ${i*47-70}h720M${i*69-90} -120v620`,'#fffdf1',7)) +
          box(191,122,123,83,'#aec89a') + box(397,220,129,85,'#aec89a') +
          line('M-50 285C150 438 278 225 630 275','#75b9c6',44) +
          line('M27 119H324V258H527','#8b4722',6)) +
        path('M240 190Q191 133 191 111A49 49 0 1 1 289 111Q289 133 240 190Z','#ca482e') + circle(240,110,19,ivory);
    } else if (id === 'public-service') {
      art = ground('#9bbec0') + circle(310,128,75,'#ffdf88') +
        box(0,262,480,100,'#688b84') + box(108,140,264,151,dark) +
        many(6,i=>group(`translate(${111+46*i} 146)`,box(0,0,27,116,ivory)+box(17,0,10,116,'#cca97b')+box(-4,0,35,12,'#e2c090'))) +
        path('M73 137L240 48 407 137V150H73Z',ivory) + path('M114 128L240 63 366 128Z','#c68856')+circle(240,101,17,ivory) +
        many(5,i=>box(95-i*9,262+i*11,290+i*18,11,i%2?'#cab38b':ivory));
    } else if (id === 'support') {
      art=ground('#166765')+many(15,i=>line(`M-10 ${i*27}q30 -17 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0`,'#77c6b9',2,.65)) +
        line('M240 45C432 45 432 315 240 315S48 45 240 45Z','#ffe2a5',5) +
        many(8,i=>group(`rotate(${22.5+45*i} 240 180)`,line('M240 85A95 95 0 0 1 307.2 112.8',i%2?'#ef613e':ivory,64).replace('round','butt')+line('M240 66A114 114 0 0 1 314 93','#fff',4,.35)));
    } else if (id === 'checkout') {
      art=ground('#b0d0b0')+path('M0 310L110 246 240 310 122 360H0Z','#649382') +
        path('M115 125L240 63 365 125 240 190Z','#ffda90') +
        path('M115 125L240 190V311L115 249Z','#ae683b') +
        path('M365 125L240 190V311L365 249Z','#dd8c43') +
        path('M161 102L191 87 316 151V203L286 218V166Z','#fff1c9') +
        circle(169,221,24,'#265949')+line('M157 219l9 11 16 -20',ivory,5);
    } else if (id === 'dashboard' || id === 'saas' || id === 'docs') {
      const blue = id==='docs'?'#a58cfe':id==='saas'?'#837bfb':'#4cb6f8';
      art = ground('#111e38') +
        many(27,i=>line(`M0 ${i*20}h480M${i*20} 0v360`,'#8ca2ce',.6,.28));
      if(id==='dashboard') {
        art += many(16,i=>{const h=i*10+32+rnd(69); return box(39+i*26,292-h,13,h,blue);}) +
          line('M34 211L89 202 165 153 229 168 305 102 350 125 432 61','#ffe198',4) + circle(305,102,9,'#ffe198');
      } else if(id==='docs') {
        art += many(4,i=>group(`translate(0 ${65-i*43})`,path('M72 181L240 92 408 181 240 270Z',i===3?blue:'#293663',`stroke="${blue}" stroke-width="2"`))) +
          line('M201 100L165 118 201 136M279 100L315 118 279 136M257 93L223 144',ivory,7);
      } else {
        art += many(52,i=>line(`M-5 ${140+i*4}C135 ${-95+i*7} 160 ${465-i*4} 291 ${180-i*2}S448 ${190+i*3} 500 ${97+i*3}`,i%6?blue:'#93e2ff',1.6));
      }
    } else if (id === 'learning') {
      art = ground(dark)+many(110,()=>circle(rnd(480),rnd(360),.5+rnd(2),ivory)) +
        circle(240,180,93,shade('orb',['#ffec88','#f37547','#b3493d'],.55,1))+
        group('rotate(-24 240 180)',many(7,i=>line(`M156 ${151-i*3}A${138+i*8} ${37+i*3} 0 1 0 324 ${151-i*3}`,'#94d9e1',2)))+
        circle(370,77,26,'#9bdac9');
    } else if (id === 'editorial') {
      art=ground('#f6d6a7')+circle(285,137,79,'#d75032')+
        path('M0 167Q81 100 235 182T480 135V360H0Z','#8a943f')+
        path('M0 267Q173 96 480 263V360H0Z','#3d6153')+
        path('M0 346Q238 204 480 202V360H0Z','#173e42')+
        many(13,i=>line(`M480 ${214+i*8}Q${245+i*12} 220 ${i*40} 370`,'#deb975',2))+
        many(4,i=>ellipse(117+i*17,173-i*7,8,38+rnd(20),'#183c38'));
    } else {
      const event = id==='event', studio = id==='studio';
      art=ground(event?'#4b1137':studio?'#f3cc90':'#ede7da');
      if(studio) {
        art+=many(24,i=>group(`rotate(${i*15} 240 180)`,path('M240 180Q180 30 240 25L260 96Z',i%2?'#c6311e':'#1b333a')))+circle(240,180,55,'#f3cc90')+circle(240,180,28,'#1b333a');
      } else if (event) {
        art+=many(32,i=>group(`rotate(${i*4} 240 180)`,ellipse(240,180,184-i*3,48+i,i%2?'#fe658b':'#ffba74').replace('fill=', 'fill="none" stroke=')))+circle(240,180,48,'#ffde6b');
      } else {
        art+=circle(163,153,92,'#db532b')+path('M164 303V168A100 100 0 0 1 364 168V303Z','#343463')+
          many(12,i=>line(`M${174+i*8} 302V168A${90-i*8} ${90-i*8} 0 0 1 ${354-i*8} 168V302`,ivory,2))+
          circle(326,253,61,'#e8b246');
      }
    }
  }
  defs += `<filter id="${uid}grain"><feTurbulence baseFrequency=".68" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="display:block" aria-hidden="true"><defs>${defs}</defs>${art}<rect width="480" height="360" filter="${ref('grain')}" opacity=".14" pointer-events="none"/></svg>`;
}
