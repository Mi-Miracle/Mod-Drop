/* Mod Drop — маскот-соняшник 🌻
   Живе в кутку оверлею: гойдається, кліпає, радіє новим дропам, засинає, коли прийом вимкнено,
   і може щось сказати (бульбашка + голос). Один і той самий код — на оверлеї і в передпоказі панелі.
   MDMascot.create(parent, { corner: 'bl'|'br', size: 's'|'m'|'l' }) → { set, say, react, sleep, destroy } */
(() => {
  const SIZES = { s: 150, m: 210, l: 290 };
  const CSS = `
  .mdm { position: absolute; bottom: 0; z-index: 60; pointer-events: none; transition: transform .6s cubic-bezier(.3,1.4,.5,1), opacity .4s; }
  .mdm.bl { left: 34px; } .mdm.br { right: 34px; }
  .mdm.br .mdm-flip { transform: scaleX(-1); }
  .mdm.off { transform: translateY(115%); opacity: 0; }
  .mdm svg { display: block; width: 100%; height: auto; overflow: visible; filter: drop-shadow(0 10px 18px rgba(0,0,0,.45)); }
  .mdm-body { transform-origin: 50% 100%; animation: mdm-sway 4.5s ease-in-out infinite; }
  .mdm-head { transform-box: view-box; transform-origin: 100px 92px; animation: mdm-nod 3.2s ease-in-out infinite; }
  .mdm-petals { transform-box: view-box; transform-origin: 100px 92px; animation: mdm-spin 24s linear infinite; }
  .mdm-eye { transform-box: fill-box; transform-origin: 50% 50%; animation: mdm-blink 5s infinite; }
  .mdm-armL { transform-box: view-box; transform-origin: 97px 202px; animation: mdm-armL 3.5s ease-in-out infinite; }
  .mdm-armR { transform-box: view-box; transform-origin: 102px 192px; animation: mdm-armR 3.8s ease-in-out infinite; }
  .mdm-mouthO { opacity: 0; }
  .mdm.talk .mdm-mouth { opacity: 0; } .mdm.talk .mdm-mouthO { opacity: 1; animation: mdm-talk .22s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 0; }
  .mdm.jump .mdm-body { animation: mdm-jump .9s cubic-bezier(.3,1.6,.5,1) 2, mdm-sway 4.5s ease-in-out infinite; }
  .mdm.wave .mdm-armR { animation: mdm-wave .35s ease-in-out 6 alternate; }
  .mdm.cheer .mdm-armL { animation: mdm-cheerL .3s ease-in-out 6 alternate; } .mdm.cheer .mdm-armR { animation: mdm-cheerR .3s ease-in-out 6 alternate; }
  .mdm.point .mdm-armR { transform: rotate(-40deg); animation: none; }
  .mdm-zzz, .mdm-closed { opacity: 0; transition: opacity .4s; }
  .mdm.sleep .mdm-eye { opacity: 0; animation: none; } .mdm.sleep .mdm-closed { opacity: 1; }
  .mdm.sleep .mdm-zzz { opacity: 1; } .mdm.sleep .mdm-body { animation: mdm-breathe 3s ease-in-out infinite; } .mdm.sleep .mdm-head { animation: none; transform: rotate(14deg); }
  .mdm.sleep .mdm-mouth { opacity: .6; }
  .mdm-zzz text { animation: mdm-z 2.4s ease-in-out infinite; } .mdm-zzz text:nth-child(2) { animation-delay: .8s; } .mdm-zzz text:nth-child(3) { animation-delay: 1.6s; }
  .mdm-bubble { position: absolute; bottom: 92%; width: max-content; min-width: 120px; max-width: 460px; padding: 14px 20px; border-radius: 22px; background: #fffdf5; color: #2a1d00;
    font: 800 26px/1.25 "Manrope", "Segoe UI", system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,.35); opacity: 0; transform: translateY(10px) scale(.85); transition: .25s cubic-bezier(.3,1.5,.5,1); white-space: pre-wrap; word-break: break-word; }
  .mdm.bl .mdm-bubble { left: 55%; border-bottom-left-radius: 6px; } .mdm.br .mdm-bubble { right: 55%; border-bottom-right-radius: 6px; }
  .mdm-bubble.on { opacity: 1; transform: none; }
  .mdm-bubble small { display: block; font-size: 17px; font-weight: 700; color: #8a6a12; margin-bottom: 2px; }
  /* ── живі дрібниці: ходить, роззирається, потягується, танцює, ловить метелика ── */
  .mdm-walk { position: relative; transition: transform var(--wt, 2s) linear; }
  .mdm.walking .mdm-body { animation: mdm-hop .42s ease-in-out infinite; }
  .mdm.face-other .mdm-flip { transform: scaleX(-1); } .mdm.br.face-other .mdm-flip { transform: none; }
  .mdm-eyes { transition: transform .35s ease; }
  .mdm.look-l .mdm-eyes { transform: translateX(-5px); } .mdm.look-r .mdm-eyes { transform: translateX(5px); } .mdm.look-u .mdm-eyes { transform: translate(2px, -5px); }
  .mdm.look-l .mdm-head { animation: none; transform: rotate(-9deg); transition: transform .5s; } .mdm.look-r .mdm-head { animation: none; transform: rotate(9deg); transition: transform .5s; }
  .mdm-happy { opacity: 0; transition: opacity .2s; }
  .mdm.happy .mdm-eye { opacity: 0; } .mdm.happy .mdm-happy { opacity: 1; }
  .mdm.stretch .mdm-armL { animation: mdm-cheerL 1s ease-in-out 2 alternate; } .mdm.stretch .mdm-armR { animation: mdm-cheerR 1s ease-in-out 2 alternate; }
  .mdm.stretch .mdm-body { animation: mdm-stretch 2s ease-in-out; }
  .mdm.dance .mdm-body { animation: mdm-dance .5s ease-in-out 8; } .mdm.dance .mdm-armL { animation: mdm-cheerL .25s ease-in-out 16 alternate; } .mdm.dance .mdm-armR { animation: mdm-cheerR .25s ease-in-out 16 alternate .12s; }
  .mdm.spin .mdm-petals { animation-duration: .9s; }
  .mdm.yawn .mdm-mouth { opacity: 0; } .mdm.yawn .mdm-mouthO { opacity: 1; animation: mdm-yawn 2.2s ease-in-out; transform-box: fill-box; transform-origin: 50% 0; }
  .mdm.bask .mdm-head { animation: none; transform: rotate(-8deg) translateY(-4px); transition: transform 1.2s; } .mdm.bask .mdm-petals { filter: brightness(1.25) drop-shadow(0 0 14px #ffd23f); }
  .mdm.peek .mdm-walk { transform: translateX(var(--mx, 0)) translateY(78%) !important; transition: transform .5s ease-in; }
  .mdm.dizzy .mdm-head { animation: mdm-dizzy .6s ease-in-out 5; }
  .mdm.hug .mdm-armL { animation: none; transform: rotate(-38deg); transition: transform .4s; } .mdm.hug .mdm-armR { animation: none; transform: rotate(42deg); transition: transform .4s; }
  .mdm.glow svg { filter: drop-shadow(0 10px 18px rgba(0,0,0,.45)) drop-shadow(0 0 26px rgba(255,210,63,.9)); }
  .mdm-fx { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .mdm-bug { position: absolute; width: 64px; height: 64px; left: 50%; top: 10%; margin: -32px 0 0 -32px; }
  .mdm-bug svg { width: 100%; height: 100%; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  .mdm-bug .wing { transform-box: fill-box; transform-origin: 100% 50%; animation: mdm-flap .14s ease-in-out infinite alternate; }
  .mdm-bug .wing.r { transform-origin: 0 50%; }
  .mdm-heart { position: absolute; left: 50%; top: 8%; font-size: 34px; animation: mdm-heart 1.6s ease-out forwards; }
  /* 🍂 сезонне вбрання */
  .mdm-acc { opacity: 0; transition: opacity .6s; }
  .mdm.ss-winter .acc-knit, .mdm.ss-winter .acc-scarf, .mdm.ss-xmas .acc-santa, .mdm.ss-xmas .acc-scarf, .mdm.ss-autumn .acc-scarf, .mdm.ss-autumn .acc-leafpin,
  .mdm.ss-spring .acc-vinok, .mdm.ss-spring .rib-multi, .mdm.ss-vysh .acc-vinok, .mdm.ss-vysh .rib-multi, .mdm.ss-easter .acc-vinok, .mdm.ss-easter .rib-multi, .mdm.ss-easter .acc-egg,
  .mdm.ss-ind .acc-vinok, .mdm.ss-ind .rib-ind, .mdm.ss-summer .acc-shades, .mdm.ss-halloween .acc-witch, .mdm.ss-bday .acc-party, .mdm.ss-valentine .acc-bow { opacity: 1; }
  .mdm.ss-valentine .mdm-head ellipse[fill="#ff7a7a"] { opacity: .95 !important; }
  .mdm.ss-summer.sleep .acc-shades, .mdm.night .acc-shades { opacity: 0; }
  .mdm.night .acc-knit, .mdm.night .acc-santa, .mdm.night .acc-witch, .mdm.night .acc-party { opacity: 0; }
  .mdm-rib { transform-box: fill-box; }
  .mdm .acc-rib path { animation: mdm-rib 2.6s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 0 0; }
  .mdm .acc-rib path:nth-child(even) { animation-delay: -1.1s; }
  @keyframes mdm-rib { from { transform: rotate(-5deg); } to { transform: rotate(6deg); } }
  /* сезонні витівки */
  .mdm-ball { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, #dfe9f5 60%, #b8c9de); box-shadow: 0 2px 4px rgba(0,0,0,.25); animation: mdm-spitx 1.1s linear forwards; }
  .mdm-poof { position: absolute; width: 70px; height: 50px; margin: -25px 0 0 -35px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.95), rgba(255,255,255,0) 70%); animation: mdm-gas .9s ease-out forwards; }
  .mdm-flake { position: absolute; left: 50%; top: -40%; font-size: 30px; color: #fff; text-shadow: 0 0 6px #9cd0ff; animation: mdm-flake 2.4s ease-in forwards; }
  @keyframes mdm-flake { 0% { transform: translate(-40px, 0) rotate(0); } 50% { transform: translate(20px, 70px) rotate(180deg); } 100% { transform: translate(0, 150px) rotate(360deg) scale(.4); opacity: 0; } }
  .mdm-star { animation: mdm-food 4.4s ease-in-out both; }
  .mdm-star .st { animation: mdm-spin 2.2s linear infinite; transform-box: fill-box; transform-origin: 50% 50%; }
  .mdm-gift { animation: mdm-food 3.8s ease-in-out both; }
  .mdm-gift .lid { transform-box: fill-box; transform-origin: 0 100%; animation: mdm-lid 3.8s ease-in-out both; }
  @keyframes mdm-lid { 0%, 35% { transform: none; } 50%, 100% { transform: translate(-6px, -18px) rotate(-35deg); } }
  .mdm-spk { position: absolute; font-size: 26px; animation: mdm-heart 1.4s ease-out forwards; }
  .mdm-bird { position: absolute; width: 46px; animation: mdm-bird 5s ease-in-out forwards; }
  @keyframes mdm-bird { 0% { transform: translate(260px, -180px) rotate(-10deg); } 30% { transform: translate(0, 0); } 70% { transform: translate(0, 0); } 72% { transform: translate(0, -4px); } 74%, 76% { transform: translate(0, 0); } 100% { transform: translate(-280px, -200px) rotate(10deg); } }
  .mdm-bird .bw { transform-box: fill-box; transform-origin: 30% 80%; animation: mdm-flap .12s ease-in-out infinite alternate; }
  .mdm-rainbow { position: absolute; left: -40%; top: -30%; width: 180%; animation: mdm-rainbow 5s ease-in-out both; }
  @keyframes mdm-rainbow { 0% { opacity: 0; clip-path: inset(0 100% 0 0); } 30% { opacity: .9; clip-path: inset(0 0 0 0); } 80% { opacity: .9; } 100% { opacity: 0; } }
  .mdm-sweat { position: absolute; width: 10px; height: 14px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: #9fd6ff; animation: mdm-wdrop 1s ease-in forwards; }
  .mdm-fan { animation: mdm-food 3.6s ease-in-out both; } .mdm-fan svg { transform-origin: 50% 100%; animation: mdm-fanw .25s ease-in-out infinite alternate; }
  @keyframes mdm-fanw { from { transform: rotate(-18deg); } to { transform: rotate(18deg); } }
  .mdm-leaf { position: absolute; left: 50%; top: -50%; width: 40px; height: 40px; border-radius: 0 80% 0 80%; background: linear-gradient(135deg, #e8742a 0 48%, #a8541c 49% 52%, #e8742a 53%); animation: mdm-leaf 3.6s ease-in-out forwards; }
  @keyframes mdm-leaf { 0% { transform: translate(-60px, 0) rotate(0); } 40% { transform: translate(-20px, 105px) rotate(160deg); } 60% { transform: translate(-20px, 105px) rotate(180deg); } 100% { transform: translate(180px, -60px) rotate(560deg); opacity: 0; } }
  .mdm-umb { animation: mdm-food 4.6s ease-in-out both; }
  .mdm-pumpkin { position: absolute; left: 110%; bottom: 0; width: 46%; animation: mdm-pump 4s cubic-bezier(.3,1.5,.5,1) both; transform-origin: 50% 100%; }
  .mdm.br .mdm-pumpkin { left: auto; right: 110%; }
  @keyframes mdm-pump { 0% { transform: scale(0); } 15%, 85% { transform: scale(1); } 100% { transform: scale(0); } }
  .mdm.scared .mdm-body { animation: mdm-jump .6s cubic-bezier(.3,1.6,.5,1); } .mdm.scared .mdm-eye { transform: scale(1.4); }
  .mdm-card2 { animation: mdm-food 4s ease-in-out both; }
  .mdm-flag { animation: mdm-food 5s ease-in-out both; }
  .mdm-flag .cloth { transform-box: fill-box; transform-origin: 0 50%; animation: mdm-wavec .5s ease-in-out infinite alternate; }
  @keyframes mdm-wavec { from { transform: skewY(-5deg) scaleX(.96); } to { transform: skewY(5deg) scaleX(1); } }
  .mdm-cake { animation: mdm-food 5s ease-in-out both; }
  .mdm-cake .fl { transform-box: fill-box; transform-origin: 50% 100%; animation: mdm-flame .2s ease-in-out infinite alternate; }
  .mdm-cake.out .fl { opacity: 0; transition: opacity .2s; }
  @keyframes mdm-flame { from { transform: scale(.85, 1); } to { transform: scale(1.1, 1.15); } }
  .mdm.blow .mdm-mouth { opacity: 0; } .mdm.blow .mdm-mouthO { opacity: 1; transform: scale(.5); transform-box: fill-box; transform-origin: 50% 50%; }
  .mdm-conf { position: absolute; width: 8px; height: 13px; border-radius: 2px; animation: mdm-crumb 1.4s ease-out forwards; }
  /* 🌙 вечірній режим: ковпак і ліхтарик */
  .mdm-cap, .mdm-lamp { opacity: 0; transition: opacity .8s; }
  .mdm.night .mdm-cap, .mdm.night .mdm-lamp { opacity: 1; }
  .mdm.night .mdm-glow { animation: mdm-glow 2.4s ease-in-out infinite; }
  @keyframes mdm-glow { 0%,100% { opacity: .25; } 50% { opacity: .55; } }
  /* 🌦 погода над маскотом */
  .mdm-wx { position: absolute; left: 50%; bottom: 66%; width: 150%; margin-left: -75%; height: 56%; pointer-events: none; }
  .mdm-cloud { position: absolute; left: 16%; right: 16%; top: 0; height: 46%; animation: mdm-cloud 6s ease-in-out infinite; }
  .mdm-cloud svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 6px 8px rgba(0,0,0,.25)); }
  @keyframes mdm-cloud { 0%,100% { transform: translateX(-8px); } 50% { transform: translateX(8px); } }
  .mdm-drops { position: absolute; left: 20%; right: 20%; top: 36%; bottom: -170%; overflow: hidden; }
  .mdm-drops i { position: absolute; top: -10%; left: var(--l); width: 2.5px; height: 18px; border-radius: 2px; background: linear-gradient(transparent, #9cc8ff); animation: mdm-rain var(--d) linear var(--dl) infinite; }
  .mdm-wx.snow .mdm-drops i { width: 8px; height: 8px; border-radius: 50%; background: #fff; box-shadow: 0 0 4px rgba(255,255,255,.8); animation-name: mdm-snow; }
  @keyframes mdm-rain { from { transform: translateY(0); } to { transform: translateY(520px); } }
  @keyframes mdm-snow { 0% { transform: translate(0,0); } 50% { transform: translate(10px,260px); } 100% { transform: translate(-6px,520px); } }
  .mdm-wx.storm .mdm-flash { position: absolute; left: 34%; top: 30%; width: 40px; height: 90px; background: #fff27a; clip-path: polygon(40% 0, 100% 0, 60% 40%, 90% 40%, 20% 100%, 40% 52%, 10% 52%); opacity: 0; animation: mdm-bolt 5s linear infinite; filter: drop-shadow(0 0 10px #fff27a); }
  @keyframes mdm-bolt { 0%, 86%, 92%, 100% { opacity: 0; } 87%, 91% { opacity: 1; } }
  .mdm-sunr { position: absolute; left: 50%; bottom: -130px; width: 260px; height: 260px; margin-left: -130px; border-radius: 50%;
    background: repeating-conic-gradient(rgba(255,214,80,.35) 0 10deg, transparent 10deg 22deg); -webkit-mask: radial-gradient(circle, #000 30%, transparent 70%); mask: radial-gradient(circle, #000 30%, transparent 70%); animation: mdm-spin 20s linear infinite; }
  .mdm-fog { position: absolute; left: -10%; right: -10%; bottom: -150%; height: 70%; background: linear-gradient(transparent, rgba(230,236,245,.55) 40%, rgba(230,236,245,.65)); filter: blur(6px); animation: mdm-cloud 8s ease-in-out infinite; }
  /* 🌺 друзі маскота — квіточки модерів */
  .mdm-buddy { position: absolute; bottom: 0; width: 46%; z-index: 2; animation: mdm-sprout .9s cubic-bezier(.3,1.5,.5,1) both; transform-origin: 50% 100%; }
  .mdm.bl .mdm-buddy { left: 92%; } .mdm.br .mdm-buddy { right: 92%; }
  .mdm-buddy svg { width: 100%; height: auto; display: block; overflow: visible; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); }
  .mdm-buddy .bb { transform-origin: 50% 100%; animation: mdm-hop .5s ease-in-out 1.1s 5; }
  .mdm-buddy .arm { transform-box: fill-box; transform-origin: 0 50%; animation: mdm-bwave .3s ease-in-out 1s 10 alternate; }
  .mdm-buddy.out { animation: mdm-unsprout .6s ease-in both; }
  .mdm-tag { position: absolute; left: 50%; bottom: 104%; transform: translateX(-50%); white-space: nowrap; padding: 4px 12px; border-radius: 99px; background: #fffdf5; color: #2a1d00; font: 800 17px "Manrope", "Segoe UI", sans-serif; box-shadow: 0 6px 16px rgba(0,0,0,.3); animation: mdm-tag .4s cubic-bezier(.3,1.6,.5,1) .6s both; }
  @keyframes mdm-sprout { from { transform: scale(.1, 0); } to { transform: none; } }
  @keyframes mdm-unsprout { to { transform: scale(.1, 0); } }
  @keyframes mdm-bwave { from { transform: rotate(10deg); } to { transform: rotate(-40deg); } }
  @keyframes mdm-tag { from { opacity: 0; transform: translateX(-50%) translateY(10px) scale(.6); } }
  /* нові витівки: сопілка, поливання, чхання, жонглювання */
  .mdm-prop { position: absolute; pointer-events: none; }
  .mdm-note { position: absolute; font: 800 28px serif; color: #2f5fb3; animation: mdm-note 1.8s ease-out forwards; }
  @keyframes mdm-note { 0% { opacity: 0; transform: translate(0,0) rotate(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(60px,-120px) rotate(25deg); } }
  .mdm-can { left: 18%; top: -10%; width: 46%; animation: mdm-can 3s ease-in-out both; transform-origin: 80% 60%; }
  @keyframes mdm-can { 0% { opacity: 0; transform: translateY(-30px) rotate(0); } 15% { opacity: 1; transform: rotate(0); } 30%, 75% { transform: rotate(-35deg); } 90% { opacity: 1; transform: rotate(0); } 100% { opacity: 0; transform: translateY(-30px); } }
  .mdm-wdrop { position: absolute; width: 6px; height: 11px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: #7fc0ff; animation: mdm-wdrop .7s ease-in forwards; }
  @keyframes mdm-wdrop { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(90px); } }
  .mdm.sneeze .mdm-head { animation: mdm-sneeze .7s ease-in-out; }
  @keyframes mdm-sneeze { 0%,100% { transform: rotate(0); } 40% { transform: rotate(-10deg) translateY(-4px); } 55% { transform: rotate(14deg) translateY(4px); } }
  .mdm-petal { position: absolute; left: 50%; top: 12%; width: 18px; height: 40px; border-radius: 50%; background: #ffc531; border: 2px solid #e59a00; animation: mdm-petal 2.4s ease-out forwards; }
  @keyframes mdm-petal { 0% { transform: rotate(20deg); } 100% { transform: translate(120px, 210px) rotate(400deg); opacity: 0; } }
  .mdm-jug { position: absolute; left: 50%; top: -6%; width: 0; height: 0; animation: mdm-jugx 1.1s ease-in-out infinite alternate; }
  .mdm-jug i { position: absolute; width: 14px; height: 22px; margin: -11px 0 0 -7px; border-radius: 50% 50% 46% 46%; background: linear-gradient(90deg, #2a1708 0 30%, #f1e6cf 30% 40%, #2a1708 40% 60%, #f1e6cf 60% 70%, #2a1708 70%); animation: mdm-jugy .55s cubic-bezier(.3,0,.7,1) infinite alternate; }
  @keyframes mdm-jugx { from { transform: translateX(-46px); } to { transform: translateX(46px); } }
  @keyframes mdm-jugy { from { transform: translateY(40px) rotate(0); } to { transform: translateY(-70px) rotate(220deg); } }
  /* 🍵 побутові витівки: п'є, їсть, відригує, ригає, плює, гикає, селфі, свистить */
  .mdm-say { position: absolute; white-space: nowrap; padding: 4px 12px; border-radius: 14px; background: #fffdf5; color: #2a1d00; font: 900 22px "Manrope", "Segoe UI", sans-serif;
    box-shadow: 0 6px 14px rgba(0,0,0,.3); animation: mdm-say var(--t, 1.4s) cubic-bezier(.3,1.5,.5,1) forwards; transform-origin: 0 100%; }
  .mdm-say.big { font-size: 30px; letter-spacing: .04em; }
  @keyframes mdm-say { 0% { opacity: 0; transform: scale(.3) rotate(-8deg); } 15% { opacity: 1; transform: scale(1.1) rotate(3deg); } 25% { transform: none; } 80% { opacity: 1; } 100% { opacity: 0; transform: translateY(-20px); } }
  .mdm.chew .mdm-mouth { opacity: 0; } .mdm.chew .mdm-mouthO { opacity: 1; animation: mdm-chew .22s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 50%; }
  @keyframes mdm-chew { from { transform: scale(.5, .35); } to { transform: scale(.9, .7); } }
  .mdm.sip .mdm-mouth { opacity: 0; } .mdm.sip .mdm-mouthO { opacity: 1; transform: scale(.45); transform-box: fill-box; transform-origin: 50% 50%; }
  .mdm.puff .mdm-head { animation: mdm-puff .5s ease-in-out infinite alternate; } .mdm.puff .mdm-mouth { opacity: 0; }
  @keyframes mdm-puff { from { transform: scale(1); } to { transform: scale(1.07, 1.03); } }
  .mdm.sick .mdm-head { filter: hue-rotate(55deg) saturate(.8) brightness(.95); transition: filter .8s; animation: mdm-dizzy .7s ease-in-out infinite; }
  .mdm.blush .mdm-head ellipse[fill="#ff7a7a"] { opacity: 1 !important; }
  .mdm.hic .mdm-body { animation: mdm-hic .9s ease-in-out 4; }
  @keyframes mdm-hic { 0%, 70%, 100% { transform: translateY(0); } 80% { transform: translateY(-16px) scaleY(1.04); } }
  .mdm-mug { animation: mdm-mug 3.6s ease-in-out both; transform-origin: 20% 80%; }
  @keyframes mdm-mug { 0% { opacity: 0; transform: translate(-30px, 30px) rotate(0); } 15% { opacity: 1; transform: none; } 25%, 70% { transform: rotate(-38deg); } 85% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translate(-30px, 30px); } }
  .mdm-food { animation: mdm-food 3s ease-in-out both; }
  @keyframes mdm-food { 0% { opacity: 0; transform: translate(-30px, 30px); } 15%, 85% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(20px) scale(.4); } }
  .mdm-food i { position: absolute; inset: 0; background: inherit; }
  .mdm-crumb { position: absolute; width: 6px; height: 6px; border-radius: 2px; background: #e7c27a; animation: mdm-crumb .9s ease-in forwards; }
  @keyframes mdm-crumb { to { transform: translate(var(--x), 110px) rotate(200deg); opacity: 0; } }
  .mdm-gas { position: absolute; width: 60px; height: 40px; border-radius: 50%; background: radial-gradient(circle, rgba(200,230,150,.75), rgba(200,230,150,0) 70%); animation: mdm-gas 1.6s ease-out forwards; }
  @keyframes mdm-gas { from { transform: scale(.3); opacity: 1; } to { transform: translate(40px, -60px) scale(2.2); opacity: 0; } }
  .mdm-puke { position: absolute; left: 50%; top: 40%; width: 16px; height: 0; border-radius: 0 0 10px 10px; transform-origin: 50% 0; transform: rotate(-35deg);
    background: linear-gradient(180deg, #b7d84b, #8fbf3a 60%, #c9e27a); animation: mdm-puke 1.4s ease-in-out forwards; }
  @keyframes mdm-puke { 0% { height: 0; } 30%, 70% { height: 170px; } 100% { height: 170px; opacity: 0; } }
  .mdm-puddle { position: absolute; bottom: 0; width: 120px; height: 20px; border-radius: 50%; background: radial-gradient(ellipse, #a7cc45, #8fbf3a 60%, rgba(143,191,58,0) 72%); animation: mdm-puddle 3.2s ease-out forwards; }
  @keyframes mdm-puddle { 0% { transform: scale(0); } 25% { transform: scale(1); } 80% { opacity: 1; } 100% { transform: scale(1.1); opacity: 0; } }
  .mdm-spit { position: absolute; width: 14px; height: 22px; margin: -11px 0 0 -7px; border-radius: 50% 50% 46% 46%; background: linear-gradient(90deg, #2a1708 0 30%, #f1e6cf 30% 40%, #2a1708 40% 60%, #f1e6cf 60% 70%, #2a1708 70%);
    animation: mdm-spitx 1.1s linear forwards; }
  .mdm-spit i { position: absolute; inset: 0; }
  @keyframes mdm-spitx { 0% { transform: translate(0, 0) rotate(0); } 50% { transform: translate(calc(var(--dx) * .5), -90px) rotate(360deg); } 100% { transform: translate(var(--dx), var(--dy)) rotate(720deg); } }
  .mdm-phone { animation: mdm-food 3.4s ease-in-out both; }
  .mdm-flashw { position: fixed; inset: 0; background: #fff; pointer-events: none; z-index: 99; animation: mdm-flash .5s ease-out forwards; }
  @keyframes mdm-flash { from { opacity: .85; } to { opacity: 0; } }
  .mdm.whistle .mdm-mouth { opacity: 0; } .mdm.whistle .mdm-mouthO { opacity: 1; transform: scale(.35); transform-box: fill-box; transform-origin: 50% 50%; }
  /* 😍 закоханий: очі-сердечка, пелюстки дибки, щелепа відвисла */
  .mdm-love { opacity: 0; transition: opacity .2s; transform-box: fill-box; transform-origin: 50% 50%; }
  .mdm.love .mdm-eye { opacity: 0; } .mdm.love .mdm-love { opacity: 1; animation: mdm-lovebeat .45s ease-in-out infinite alternate; }
  .mdm.love .mdm-petals { transform: scale(1.12); transition: transform .3s cubic-bezier(.3,1.8,.5,1); animation-duration: 3s; }
  .mdm.jaw .mdm-mouth { opacity: 0; } .mdm.jaw .mdm-mouthO { opacity: 1; transform: scale(1.3, 1.9); transform-box: fill-box; transform-origin: 50% 0; }
  .mdm.swoon .mdm-body { animation: mdm-swoon 1.6s ease-in-out; }
  @keyframes mdm-lovebeat { from { transform: scale(.9); } to { transform: scale(1.2); } }
  @keyframes mdm-swoon { 0%,100% { transform: rotate(0); } 40%,60% { transform: rotate(-14deg) translateY(4px); } }
  /* 🌻 дівчинка-соняшник */
  .mdm-girl { position: absolute; bottom: 0; width: 78%; z-index: 3; transition: transform var(--gt, 2.4s) linear; }
  .mdm.bl .mdm-girl { left: 100%; } .mdm.br .mdm-girl { right: 100%; }
  .mdm-girl svg { display: block; width: 100%; height: auto; overflow: visible; filter: drop-shadow(0 8px 14px rgba(0,0,0,.4)); }
  .mdm-girl.walking .gb { animation: mdm-hop .45s ease-in-out infinite; transform-origin: 50% 100%; }
  .mdm-girl .gb { transform-origin: 50% 100%; }
  .mdm-girl .lash, .mdm-girl .wink { transition: opacity .15s; } .mdm-girl .wink { opacity: 0; }
  .mdm-girl.winking .eyeR { opacity: 0; } .mdm-girl.winking .wink { opacity: 1; }
  .mdm-girl .garm { transform-box: fill-box; transform-origin: 100% 60%; }
  .mdm-girl.waving .garm { animation: mdm-gwave .3s ease-in-out 8 alternate; }
  .mdm-girl.blush .gch { opacity: .9; }
  .mdm-girl .gch { opacity: .45; transition: opacity .3s; }
  .mdm.bl .mdm-girl .gflip { transform: scaleX(-1); transform-origin: 100px 135px; }
  @keyframes mdm-gwave { from { transform: rotate(10deg); } to { transform: rotate(-35deg); } }
  .mdm-kiss { position: absolute; font-size: 34px; animation: mdm-kiss 1s ease-in-out forwards; }
  @keyframes mdm-kiss { 0% { opacity: 0; transform: translate(0, 0) scale(.4); } 20% { opacity: 1; transform: translate(calc(var(--kx) * .2), -40px) scale(1.2); } 100% { opacity: .9; transform: translate(var(--kx), -10px) scale(.9); } }
  /* 🎧 навушники, 🫧 бульбашки, 🐞 сонечко, 🪁 повітряний змій */
  .mdm.vibe .mdm-head { animation: mdm-vibe .42s ease-in-out infinite alternate; } .mdm.vibe .mdm-body { animation: mdm-dance .84s ease-in-out infinite; }
  @keyframes mdm-vibe { from { transform: rotate(-7deg); } to { transform: rotate(7deg); } }
  .mdm-bub { position: absolute; width: var(--z); height: var(--z); border-radius: 50%; border: 2px solid rgba(255,255,255,.85); background: radial-gradient(circle at 30% 30%, rgba(255,255,255,.9), rgba(180,220,255,.25) 40%, rgba(255,180,240,.2) 70%, transparent);
    animation: mdm-bub var(--t) ease-out forwards; }
  @keyframes mdm-bub { 0% { opacity: 0; transform: translate(0,0) scale(.2); } 15% { opacity: 1; } 85% { opacity: 1; transform: translate(var(--bx), var(--by)) scale(1); } 100% { opacity: 0; transform: translate(var(--bx), var(--by)) scale(1.5); } }
  .mdm-lady { position: absolute; width: 26px; height: 22px; animation: mdm-lady 4.2s ease-in-out forwards; }
  @keyframes mdm-lady { 0% { left: 92%; top: 66%; transform: rotate(-20deg); } 45% { left: 60%; top: 72%; transform: rotate(-30deg); } 55% { left: 60%; top: 72%; transform: rotate(10deg); } 100% { left: 30%; top: 70%; transform: rotate(-10deg); opacity: 1; } }
  .mdm-kite { position: absolute; left: 70%; top: -120%; width: 34%; animation: mdm-kite 6s ease-in-out forwards; transform-origin: 50% 100%; }
  @keyframes mdm-kite { 0% { opacity: 0; transform: translate(-40px, 200px) rotate(-20deg); } 15% { opacity: 1; } 30% { transform: translate(20px, 0) rotate(8deg); } 50% { transform: translate(-10px, -20px) rotate(-6deg); } 70% { transform: translate(30px, 10px) rotate(10deg); } 90% { opacity: 1; } 100% { opacity: 0; transform: translate(80px, -60px) rotate(20deg); } }
  @keyframes mdm-hop { 0%,100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-14px) rotate(3deg); } }
  @keyframes mdm-stretch { 0%,100% { transform: scaleY(1); } 40%,60% { transform: scaleY(1.09) scaleX(.96); } }
  @keyframes mdm-dance { 0%,100% { transform: rotate(-9deg) translateY(0); } 25% { transform: rotate(0) translateY(-18px); } 50% { transform: rotate(9deg) translateY(0); } 75% { transform: rotate(0) translateY(-10px); } }
  @keyframes mdm-yawn { 0%,100% { transform: scale(.4); } 30%,70% { transform: scale(1.6, 1.9); } }
  @keyframes mdm-dizzy { 0%,100% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } }
  @keyframes mdm-flap { from { transform: scaleX(1); } to { transform: scaleX(.25); } }
  @keyframes mdm-heart { 0% { opacity: 0; transform: translate(-50%, 0) scale(.3); } 25% { opacity: 1; transform: translate(-50%, -20px) scale(1.15); } 100% { opacity: 0; transform: translate(-50%, -110px) scale(.9); } }
  @keyframes mdm-sway { 0%,100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
  @keyframes mdm-nod { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(4deg); } }
  @keyframes mdm-spin { to { transform: rotate(360deg); } }
  @keyframes mdm-blink { 0%,92%,100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
  @keyframes mdm-armL { 0%,100% { transform: rotate(6deg); } 50% { transform: rotate(-6deg); } }
  @keyframes mdm-armR { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(8deg); } }
  @keyframes mdm-wave { from { transform: rotate(-10deg); } to { transform: rotate(-55deg); } }
  @keyframes mdm-cheerL { from { transform: rotate(10deg); } to { transform: rotate(45deg); } }
  @keyframes mdm-cheerR { from { transform: rotate(-10deg); } to { transform: rotate(-50deg); } }
  @keyframes mdm-jump { 0% { transform: translateY(0) scaleY(1); } 15% { transform: translateY(0) scaleY(.88); } 45% { transform: translateY(-46px) scaleY(1.05); } 75% { transform: translateY(0) scaleY(.94); } 100% { transform: none; } }
  @keyframes mdm-talk { from { transform: scaleY(.45); } to { transform: scaleY(1); } }
  @keyframes mdm-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(.97); } }
  @keyframes mdm-z { 0% { opacity: 0; transform: translate(0,0); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(22px,-40px); } }`;

  // власний малюнок соняшника: пелюстки, усміхнене личко, стебло з руками-листочками
  function svg() {
    let petals = '';
    for (let i = 0; i < 18; i++) {
      const a = i * 20;
      petals += `<ellipse cx="100" cy="44" rx="13" ry="30" fill="${i % 2 ? '#ffb81c' : '#ffd23f'}" stroke="#e59a00" stroke-width="2" transform="rotate(${a} 100 92)"/>`;
    }
    // 🌸 віночок: квіточки дугою над головою
    let vinok = '';
    const VC = ['#e1262f', '#ffd23f', '#3d8bff', '#fff6f0', '#ff7aa2', '#e1262f', '#8e44ad', '#ffd23f', '#3d8bff'];
    for (let i = 0; i < 9; i++) {
      const a = (-160 + i * 17.5) * Math.PI / 180, cx = 100 + 64 * Math.cos(a), cy = 92 + 64 * Math.sin(a);
      vinok += `<ellipse cx="${(100 + 60 * Math.cos(a)).toFixed(1)}" cy="${(92 + 60 * Math.sin(a)).toFixed(1)}" rx="9" ry="4" fill="#2e9e4f" transform="rotate(${(a * 57.3 + 90).toFixed(0)} ${(100 + 60 * Math.cos(a)).toFixed(1)} ${(92 + 60 * Math.sin(a)).toFixed(1)})"/>`;
      for (let j = 0; j < 5; j++) { const b = j * 72 * Math.PI / 180; vinok += `<circle cx="${(cx + 6 * Math.cos(b)).toFixed(1)}" cy="${(cy + 6 * Math.sin(b)).toFixed(1)}" r="5.2" fill="${VC[i]}" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`; }
      vinok += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.6" fill="${VC[i] === '#ffd23f' ? '#8a4b1c' : '#ffd23f'}"/>`;
    }
    let seeds = '';
    for (let i = 0; i < 26; i++) { const r = 30 * Math.sqrt(i / 26), t = i * 2.4; seeds += `<circle cx="${(100 + r * Math.cos(t)).toFixed(1)}" cy="${(92 + r * Math.sin(t)).toFixed(1)}" r="2.2" fill="#5a3110" opacity=".55"/>`; }
    return `<svg viewBox="0 0 200 270" xmlns="http://www.w3.org/2000/svg"><g class="mdm-flip" style="transform-origin:100px 135px"><g class="mdm-body">
      <path d="M100 128 C 96 170, 104 210, 99 262" stroke="#3f9c3a" stroke-width="12" fill="none" stroke-linecap="round"/>
      <g class="mdm-armL"><path d="M96 206 C 70 200, 46 210, 26 192 C 50 178, 78 182, 97 198 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M95 201 C 75 194, 55 194, 36 192" stroke="#2f7d2b" stroke-width="1.6" fill="none"/><g class="mdm-acc acc-egg"><ellipse cx="30" cy="182" rx="11" ry="14" fill="#e1262f" stroke="#7d0d18" stroke-width="2"/><path d="M20 178 h20 M20 186 h20" stroke="#ffd23f" stroke-width="3"/><path d="M22 182 l4 -3 4 3 4 -3 4 3" stroke="#fff" stroke-width="1.6" fill="none"/></g></g>
      <g class="mdm-armR"><path d="M103 196 C 128 188, 152 196, 174 178 C 150 166, 122 170, 102 188 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M104 191 C 124 184, 145 182, 164 179" stroke="#2f7d2b" stroke-width="1.6" fill="none"/></g>
      <ellipse cx="86" cy="262" rx="20" ry="8" fill="#2f7d2b"/><ellipse cx="114" cy="262" rx="20" ry="8" fill="#2f7d2b"/>
      <g class="mdm-head">
        <g class="mdm-petals">${petals}</g>
        <circle cx="100" cy="92" r="40" fill="#8a4b1c" stroke="#5a3110" stroke-width="3"/>${seeds}
        <ellipse cx="80" cy="102" rx="8" ry="5" fill="#ff7a7a" opacity=".55"/><ellipse cx="120" cy="102" rx="8" ry="5" fill="#ff7a7a" opacity=".55"/>
        <g class="mdm-eyes"><g class="mdm-eye"><ellipse cx="86" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="88.5" cy="83" r="2.4" fill="#fff"/></g>
        <g class="mdm-eye"><ellipse cx="114" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="116.5" cy="83" r="2.4" fill="#fff"/></g></g>
        <g class="mdm-love"><path d="M86 94 C 72 84, 76 72, 86 80 C 96 72, 100 84, 86 94 Z" fill="#ff3d6e" stroke="#b0123f" stroke-width="1.5"/><path d="M114 94 C 100 84, 104 72, 114 80 C 124 72, 128 84, 114 94 Z" fill="#ff3d6e" stroke="#b0123f" stroke-width="1.5"/></g>
        <path class="mdm-happy" d="M79 89 Q86 81 93 89 M107 89 Q114 81 121 89" stroke="#1b0f05" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path class="mdm-closed" d="M79 88 Q86 93 93 88 M107 88 Q114 93 121 88" stroke="#1b0f05" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path class="mdm-mouth" d="M88 104 Q100 116 112 104" stroke="#1b0f05" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <ellipse class="mdm-mouthO" cx="100" cy="108" rx="9" ry="8" fill="#3a1606"/>
        <g class="mdm-cap"><path d="M58 70 C 62 36, 96 22, 128 34 C 150 42, 160 30, 166 14 C 168 40, 150 58, 142 66 C 120 58, 84 58, 58 70 Z" fill="#2f5fb3" stroke="#1d3f7a" stroke-width="2.5"/>
          <path d="M56 72 C 84 58, 120 58, 146 68" stroke="#fff6d6" stroke-width="9" stroke-linecap="round" fill="none"/>
          <circle cx="90" cy="46" r="2.6" fill="#ffe27a"/><circle cx="114" cy="40" r="2.2" fill="#ffe27a"/><circle cx="134" cy="52" r="2" fill="#ffe27a"/><circle cx="166" cy="12" r="9" fill="#fff6d6"/></g>
        <g class="mdm-acc acc-santa"><path d="M60 46 C 64 6, 112 -8, 140 8 C 156 16, 162 30, 168 44 C 156 34, 146 30, 140 34 C 132 40, 120 40, 60 46 Z" fill="#d32030" stroke="#8e1019" stroke-width="2.5"/>
          <circle cx="168" cy="46" r="11" fill="#fffaf0" stroke="#d9d2c0" stroke-width="2"/><rect x="54" y="38" width="94" height="17" rx="8.5" fill="#fffaf0" stroke="#d9d2c0" stroke-width="2"/>
          <circle cx="70" cy="46" r="2" fill="#e8e0cc"/><circle cx="86" cy="44" r="2" fill="#e8e0cc"/><circle cx="104" cy="45" r="2" fill="#e8e0cc"/><circle cx="122" cy="44" r="2" fill="#e8e0cc"/><circle cx="138" cy="47" r="2" fill="#e8e0cc"/></g>
        <g class="mdm-acc acc-knit"><path d="M62 46 C 60 10, 140 10, 138 46 Z" fill="#2f6fd0" stroke="#1b4a99" stroke-width="2.5"/>
          <path d="M66 32 l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6" stroke="#fff6d6" stroke-width="4" fill="none" stroke-linejoin="round"/><circle cx="84" cy="20" r="2.6" fill="#ffd23f"/><circle cx="116" cy="20" r="2.6" fill="#ffd23f"/>
          <rect x="56" y="40" width="88" height="17" rx="7" fill="#fff6d6" stroke="#c9bf9f" stroke-width="2"/><path d="M66 42 v12 M76 42 v12 M86 42 v12 M96 42 v12 M106 42 v12 M116 42 v12 M126 42 v12 M136 42 v12" stroke="#d9cfae" stroke-width="2"/>
          <circle cx="100" cy="8" r="12" fill="#fff6d6" stroke="#c9bf9f" stroke-width="2"/><path d="M93 4 l14 8 M93 12 l14 -8 M100 -3 v22" stroke="#e3d9b8" stroke-width="2"/></g>
        <g class="mdm-acc acc-witch"><ellipse cx="100" cy="44" rx="58" ry="11" fill="#2b1640" stroke="#160a24" stroke-width="2.5"/>
          <path d="M70 42 C 80 20, 92 0, 108 -26 C 112 -34, 124 -36, 128 -28 C 118 -26, 116 -14, 118 0 C 122 18, 128 30, 132 42 Z" fill="#3b1d5c" stroke="#160a24" stroke-width="2.5"/>
          <path d="M72 38 C 92 30, 112 30, 131 38 L 129 30 C 112 23, 92 23, 75 31 Z" fill="#ff7b1c"/><rect x="96" y="27" width="12" height="10" rx="2" fill="none" stroke="#ffd23f" stroke-width="2.5"/></g>
        <g class="mdm-acc acc-party"><path d="M76 48 L104 -30 L126 48 Z" fill="#3d8bff" stroke="#1d4f9a" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M84 26 L118 26 M91 8 L112 8 M97 -10 L108 -10" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"/><path d="M80 40 L123 40" stroke="#ff5a8a" stroke-width="6" stroke-linecap="round"/>
          <circle cx="104" cy="-32" r="10" fill="#ff5a8a" stroke="#b0123f" stroke-width="2"/></g>
        <g class="mdm-acc acc-vinok">${vinok}</g>
        <g class="mdm-acc acc-rib rib-ind"><path d="M150 56 C 170 80, 156 110, 174 140" stroke="#0057b7" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M160 54 C 180 80, 168 112, 186 138" stroke="#ffd500" stroke-width="8" fill="none" stroke-linecap="round"/></g>
        <g class="mdm-acc acc-rib rib-multi"><path d="M148 56 C 168 80, 152 112, 168 146" stroke="#c8172b" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M156 54 C 176 82, 164 112, 180 142" stroke="#ffd23f" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M164 52 C 184 80, 174 108, 190 134" stroke="#2e9e4f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M171 50 C 190 76, 182 102, 196 124" stroke="#3d8bff" stroke-width="6" fill="none" stroke-linecap="round"/></g>
        <g class="mdm-acc acc-shades"><path d="M72 80 h28 v8 a10 10 0 0 1 -10 10 h-8 a10 10 0 0 1 -10 -10 Z M100 80 h28 v8 a10 10 0 0 1 -10 10 h-8 a10 10 0 0 1 -10 -10 Z" fill="#1b1b24" stroke="#000" stroke-width="2"/>
          <path d="M96 82 h8" stroke="#000" stroke-width="3"/><path d="M76 84 l8 -2 M104 84 l8 -2" stroke="#7fd0ff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><path d="M72 82 L58 76 M128 82 L142 76" stroke="#1b1b24" stroke-width="3" stroke-linecap="round"/></g>
        <g class="mdm-acc acc-leafpin"><path d="M58 52 C 50 34, 60 20, 78 18 C 80 34, 74 48, 58 52 Z" fill="#e8742a" stroke="#a8541c" stroke-width="2"/><path d="M60 50 C 64 40, 70 30, 76 21" stroke="#a8541c" stroke-width="1.8" fill="none"/>
          <path d="M70 50 C 70 38, 80 30, 92 32 C 90 44, 82 50, 70 50 Z" fill="#c8462b" stroke="#7d2a16" stroke-width="2"/></g>
        <g class="mdm-acc acc-bow" transform="translate(-60 -16) scale(1.45)"><path d="M138 38 C 124 24, 128 12, 140 22 C 152 12, 156 24, 142 38 Z" fill="#ff3d6e" stroke="#b0123f" stroke-width="2"/><path d="M140 38 C 128 30, 122 44, 132 48 Z M142 38 C 154 30, 160 44, 150 48 Z" fill="#ff7aa2" stroke="#b0123f" stroke-width="1.5"/></g>
      </g>
      <g class="mdm-acc acc-scarf" transform="translate(0 40)"><path d="M80 126 C 92 134, 110 134, 122 126 L 124 140 C 110 148, 92 148, 78 140 Z" fill="#c8172b" stroke="#7d0d18" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M86 131 v13 M96 134 v13 M106 134 v13 M116 131 v13" stroke="#fff6d6" stroke-width="4"/>
        <path d="M110 140 C 116 156, 112 168, 120 182 L 132 176 C 124 164, 128 152, 122 138 Z" fill="#c8172b" stroke="#7d0d18" stroke-width="2.5" stroke-linejoin="round"/><path d="M118 172 l14 -6" stroke="#fff6d6" stroke-width="4"/>
        <path d="M120 182 l-2 7 M124 180 l0 8 M128 178 l2 7" stroke="#7d0d18" stroke-width="2" stroke-linecap="round"/></g>
      <g class="mdm-lamp"><path d="M170 176 L172 196" stroke="#5a3a10" stroke-width="2"/><circle class="mdm-glow" cx="172" cy="212" r="26" fill="#ffd66b" opacity=".35"/>
        <rect x="162" y="196" width="20" height="26" rx="5" fill="#ffe9a8" stroke="#7a4f10" stroke-width="3"/><path d="M160 196 h24 M160 222 h24" stroke="#7a4f10" stroke-width="4" stroke-linecap="round"/><circle cx="172" cy="209" r="5" fill="#ffb21c"/></g>
      <g class="mdm-zzz" font-family="Manrope, sans-serif" font-weight="800" fill="#cfe7ff"><text x="140" y="50" font-size="22">z</text><text x="152" y="34" font-size="28">z</text><text x="166" y="16" font-size="34">Z</text></g>
    </g></g></svg>`;
  }

  // 🌻 дівчинка-соняшник: вії, бантик, рум'янець, рука-листочок махає
  let gp = ''; for (let i = 0; i < 18; i++) gp += `<ellipse cx="100" cy="46" rx="12" ry="28" fill="${i % 2 ? '#ffc24a' : '#ffdc6e'}" stroke="#e8a020" stroke-width="2" transform="rotate(${i * 20} 100 92)"/>`;
  const GIRL = `<svg viewBox="0 0 200 270" xmlns="http://www.w3.org/2000/svg"><g class="gflip"><g class="gb">
    <path d="M100 128 C 104 170, 96 210, 101 262" stroke="#3f9c3a" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="M100 206 C 74 200, 52 212, 30 196 C 54 182, 80 186, 99 198 Z" fill="#5cc24f" stroke="#2f7d2b" stroke-width="2.5"/>
    <g class="garm"><path d="M102 194 C 126 186, 150 194, 172 176 C 148 164, 120 168, 101 186 Z" fill="#5cc24f" stroke="#2f7d2b" stroke-width="2.5"/></g>
    <ellipse cx="88" cy="262" rx="18" ry="7" fill="#2f7d2b"/><ellipse cx="114" cy="262" rx="18" ry="7" fill="#2f7d2b"/>
    <g>${gp}<circle cx="100" cy="92" r="38" fill="#9a5826" stroke="#5a3110" stroke-width="3"/>
      <path d="M124 52 C 116 38, 134 32, 138 46 C 144 32, 162 40, 152 54 C 146 62, 132 60, 124 52 Z" fill="#e1262f" stroke="#a5141b" stroke-width="2"/><circle cx="138" cy="50" r="5" fill="#ff5a6e"/>
      <ellipse class="gch" cx="80" cy="104" rx="9" ry="6" fill="#ff6f8f"/><ellipse class="gch" cx="120" cy="104" rx="9" ry="6" fill="#ff6f8f"/>
      <g><ellipse cx="86" cy="88" rx="6" ry="8" fill="#1b0f05"/><circle cx="88" cy="85" r="2.3" fill="#fff"/><path class="lash" d="M78 80 l-5 -4 M82 78 l-3 -6 M87 77 l-1 -6" stroke="#1b0f05" stroke-width="2.2" stroke-linecap="round"/></g>
      <g class="eyeR"><ellipse cx="114" cy="88" rx="6" ry="8" fill="#1b0f05"/><circle cx="116" cy="85" r="2.3" fill="#fff"/><path class="lash" d="M122 80 l5 -4 M118 78 l3 -6 M113 77 l1 -6" stroke="#1b0f05" stroke-width="2.2" stroke-linecap="round"/></g>
      <path class="wink" d="M107 89 Q114 84 121 89" stroke="#1b0f05" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M92 106 Q100 113 108 106 Q100 110 92 106 Z" fill="#e8436b" stroke="#b0123f" stroke-width="2"/></g>
  </g></g></svg>`;

  function injectCss() {
    if (document.getElementById('mdm-css')) return;
    const st = document.createElement('style'); st.id = 'mdm-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function create(parent, opts = {}) {
    injectCss();
    const el = document.createElement('div');
    el.className = 'mdm off';
    el.innerHTML = '<div class="mdm-walk">' + svg() + '<div class="mdm-fx"></div><div class="mdm-bubble"></div></div>';
    parent.appendChild(el);
    const bubble = el.querySelector('.mdm-bubble');
    let bubbleT = null, reactT = null, talkAudio = null, sleeping = false;
    const walk = el.querySelector('.mdm-walk'), fx = el.querySelector('.mdm-fx');
    let mx = 0, busy = 0, idleT = null, alive = true;
    const W = () => (parent.clientWidth || 1920);
    const tmp = (cls, ms) => { el.classList.add(...cls); setTimeout(() => el.classList.remove(...cls), ms); };
    const isBusy = () => sleeping || el.classList.contains('talk') || bubble.classList.contains('on') || Date.now() < busy;
    // 🚶 ходить уздовж низу екрана, у своїй третині (щоб не заступати середину)
    function walkTo(x) {
      const max = Math.max(0, Math.min(640, W() * .33)), nx = Math.max(0, Math.min(max, x));
      const d = Math.abs(nx - mx); if (d < 30) return 0;
      const goingOut = nx > mx, ms = Math.round(d / 130 * 1000);
      // обличчям у бік руху: від свого кута — «назовні», назад — «додому»
      el.classList.toggle('face-other', !goingOut);
      walk.style.setProperty('--wt', ms + 'ms'); el.classList.add('walking');
      mx = nx; el.style.setProperty('--mx', (opts.corner === 'br' ? -mx : mx) + 'px');
      walk.style.transform = `translateX(${opts.corner === 'br' ? -mx : mx}px)`;
      setTimeout(() => { el.classList.remove('walking'); el.classList.remove('face-other'); }, ms);
      return ms;
    }
    // 🦋 метелик чи бджілка прилітають до голови
    function bug(kind) {
      const b = document.createElement('div'); b.className = 'mdm-bug';
      b.innerHTML = kind === 'bee'
        ? '<svg viewBox="0 0 40 40"><ellipse class="wing" cx="14" cy="12" rx="8" ry="6" fill="#e9f6ff" opacity=".85"/><ellipse class="wing r" cx="26" cy="12" rx="8" ry="6" fill="#e9f6ff" opacity=".85"/><ellipse cx="20" cy="22" rx="11" ry="8" fill="#ffc531"/><path d="M15 15v14M21 14v16M27 16v12" stroke="#2a1708" stroke-width="3"/><circle cx="30" cy="20" r="1.6" fill="#2a1708"/></svg>'
        : '<svg viewBox="0 0 40 40"><path class="wing" d="M20 20 C 8 4, 0 10, 4 20 C 0 30, 10 34, 20 22Z" fill="#3d8bff" stroke="#1d4f9a" stroke-width="1.2"/><path class="wing r" d="M20 20 C 32 4, 40 10, 36 20 C 40 30, 30 34, 20 22Z" fill="#ffc531" stroke="#c98a00" stroke-width="1.2"/><path d="M20 12v18" stroke="#2a1708" stroke-width="2.5" stroke-linecap="round"/></svg>';
      fx.appendChild(b);
      const t0 = performance.now(), dur = kind === 'bee' ? 4200 : 6200;
      el.classList.add('look-u');
      const step = now => {
        const t = (now - t0) / dur; if (t >= 1 || !b.isConnected) { b.remove(); el.classList.remove('look-u', 'dizzy'); return; }
        let x, y;
        if (kind === 'bee') { const a = t * Math.PI * 8; x = Math.cos(a) * 70; y = -40 + Math.sin(a) * 24; if (t > .3) el.classList.add('dizzy'); }
        else if (t < .35) { const k = t / .35; x = (1 - k) * 260 * Math.cos(k * 5); y = -160 * (1 - k) + Math.sin(k * 9) * 26 - 18; }
        else if (t < .7) { x = 0; y = -18 + Math.sin(t * 40) * 2; }   // сів на голову
        else { const k = (t - .7) / .3; x = k * -280; y = -18 - k * 220 + Math.sin(k * 10) * 20; }
        b.style.transform = `translate(${x}px, ${y}px)`;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      return dur;
    }
    // ⏳ сам собою щось робить кожні 7–16 с
    const ACTS = {
      walk: () => walkTo(Math.random() * W() * .33) + 400,
      home: () => walkTo(0) + 400,
      look: () => { const s = Math.random() < .5 ? 'look-l' : 'look-r'; tmp([s], 1600); setTimeout(() => tmp([s === 'look-l' ? 'look-r' : 'look-l'], 1500), 1700); return 3300; },
      stretch: () => { tmp(['stretch'], 2100); return 2200; },
      dance: () => { tmp(['dance', 'happy'], 4000); return 4100; },
      spin: () => { tmp(['spin', 'happy'], 2600); return 2700; },
      yawn: () => { tmp(['yawn'], 2300); return 2400; },
      bask: () => { tmp(['bask', 'happy'], 4500); return 4600; },
      peek: () => { tmp(['peek'], 1400); setTimeout(() => react('drop'), 1450); return 3200; },
      butterfly: () => bug('butterfly'),
      bee: () => bug('bee'),
      // 🎶 грає на сопілці — летять нотки
      sopilka: () => {
        prop('<svg viewBox="0 0 120 20" style="width:100%"><rect x="0" y="4" width="120" height="12" rx="6" fill="#c8924d" stroke="#7a4f1c" stroke-width="2"/><circle cx="40" cy="10" r="2.5" fill="#3a2410"/><circle cx="58" cy="10" r="2.5" fill="#3a2410"/><circle cx="76" cy="10" r="2.5" fill="#3a2410"/><circle cx="94" cy="10" r="2.5" fill="#3a2410"/></svg>', '', 4200, 'left:48%;top:39%;width:58%;transform:rotate(18deg);transform-origin:0 50%');
        el.classList.add('happy');
        for (let i = 0; i < 7; i++) setTimeout(() => { const n = prop(['♪', '♫', '♩'][i % 3], 'mdm-note', 1900, `left:${78 + Math.random() * 10}%;top:${28 + Math.random() * 8}%`); n.className = 'mdm-note'; }, 300 + i * 500);
        setTimeout(() => el.classList.remove('happy'), 4100); return 4300;
      },
      // 🚿 поливає себе з лійки, потім обтрушується
      water: () => {
        prop('<svg viewBox="0 0 100 70" style="width:100%;overflow:visible"><path d="M20 30 h46 v34 h-46z" fill="#4c9be8" stroke="#2b6cb0" stroke-width="3"/><path d="M66 38 L96 18" stroke="#2b6cb0" stroke-width="7" stroke-linecap="round"/><path d="M22 30 C 22 8, 64 8, 64 30" stroke="#2b6cb0" stroke-width="5" fill="none"/></svg>', 'mdm-can', 3100);
        for (let i = 0; i < 14; i++) setTimeout(() => prop('', 'mdm-wdrop', 800, `left:${60 + Math.random() * 14}%;top:${2 + Math.random() * 6}%`), 900 + i * 110);
        setTimeout(() => tmp(['spin', 'happy'], 1500), 2700); return 4300;
      },
      // 🤧 чхає — пелюстка відлітає
      sneeze: () => { tmp(['sneeze'], 800); setTimeout(() => prop('', 'mdm-petal', 2500), 380); setTimeout(() => tmp(['happy'], 900), 900); return 2600; },
      // 🍵 п'є з горнятка: ковток, ще ковток, «ах!»
      drink: () => {
        prop('<svg viewBox="0 0 60 60" style="width:100%"><path d="M8 14 h36 v30 a10 10 0 0 1 -10 10 h-16 a10 10 0 0 1 -10 -10z" fill="#fff6e0" stroke="#7a4f1c" stroke-width="3"/><path d="M44 22 c12 0 12 18 0 18" stroke="#7a4f1c" stroke-width="4" fill="none"/><path d="M10 26 h32" stroke="#c8172b" stroke-width="4" stroke-dasharray="4 3"/><path d="M14 8 q4 -6 0 -10 M26 8 q4 -6 0 -10" stroke="#ccc" stroke-width="2" fill="none" opacity=".8"/></svg>', 'mdm-mug', 3700, 'left:22%;top:36%;width:28%');
        setTimeout(() => el.classList.add('sip'), 800); setTimeout(() => el.classList.remove('sip'), 2600);
        setTimeout(() => { tmp(['happy'], 1500); say1('Ах!', 70, 18); }, 2700); return 4300;
      },
      // 🥟 їсть вареник: жує, крихти сиплються
      eat: () => {
        const f = prop('<svg viewBox="0 0 70 44" style="width:100%"><path d="M4 38 C 4 6, 66 6, 66 38 Z" fill="#f6e3b4" stroke="#c99a52" stroke-width="3"/><path d="M8 36 q6 -6 12 0 q6 -6 12 0 q6 -6 12 0 q6 -6 12 0 q4 -4 8 0" stroke="#c99a52" stroke-width="2.5" fill="none"/></svg>', 'mdm-food', 3100, 'left:28%;top:44%;width:30%');
        setTimeout(() => el.classList.add('chew'), 700);
        for (let i = 0; i < 9; i++) setTimeout(() => { const c = prop('', 'mdm-crumb', 1000, `left:${48 + Math.random() * 8}%;top:46%`); c.style.setProperty('--x', (Math.random() * 60 - 30) + 'px'); f.style.clipPath = `inset(0 ${Math.min(80, i * 10)}% 0 0)`; }, 800 + i * 220);
        setTimeout(() => { el.classList.remove('chew'); tmp(['happy'], 1200); say1('Смачно!', 68, 20); }, 2900); return 4200;
      },
      // 😮‍💨 відригує
      burp: () => {
        tmp(['puff'], 1300);
        setTimeout(() => { el.classList.add('talk'); prop('', 'mdm-gas', 1700, 'left:55%;top:36%'); say1('БУЕ-Е-ЕРП!', 66, 14, 'big'); tmp(['spin'], 1200); }, 1300);
        setTimeout(() => { el.classList.remove('talk'); tmp(['blush', 'happy'], 1800); say1('ой, вибачте', 66, 22); }, 2400); return 4400;
      },
      // 🤢 ригає (мультяшно): зеленіє, хитається — і бульк
      puke: () => {
        el.classList.add('sick'); say1('ой-ой…', 66, 16);
        setTimeout(() => { tmp(['puff'], 900); }, 1300);
        setTimeout(() => { el.classList.add('talk'); prop('', 'mdm-puke', 1500, ''); setTimeout(() => prop('', 'mdm-puddle', 3300, `left:${opts.corner === 'br' ? 0 : 58}%`), 450); }, 2200);
        setTimeout(() => { el.classList.remove('talk', 'sick'); tmp(['blush'], 1600); say1('фух… вже краще', 66, 20); }, 3700); return 5600;
      },
      // 💦 плює насінину далеко
      spit: () => {
        tmp(['puff'], 1000);
        setTimeout(() => {
          const dir = opts.corner === 'br' ? -1 : 1, s1 = prop('', 'mdm-spit', 1200, 'left:58%;top:38%');
          s1.style.setProperty('--dx', dir * (360 + Math.random() * 220) + 'px'); s1.style.setProperty('--dy', '210px');
          el.classList.add('talk'); setTimeout(() => el.classList.remove('talk'), 300); say1('Тьфу!', 70, 18);
          setTimeout(() => say1('дзинь!', dir > 0 ? 260 : -160, 86), 1100);
        }, 1000); return 2900;
      },
      // 😵 гикає
      hiccup: () => { tmp(['hic'], 3700); for (let i = 0; i < 4; i++) setTimeout(() => say1('ік!', 64 + Math.random() * 10, 18 + Math.random() * 8), 650 + i * 900); return 4000; },
      // 🤳 селфі зі спалахом
      selfie: () => {
        prop('<svg viewBox="0 0 30 52" style="width:100%"><rect x="1.5" y="1.5" width="27" height="49" rx="5" fill="#1d1d24" stroke="#555" stroke-width="2"/><circle cx="15" cy="8" r="3" fill="#6af"/></svg>', 'mdm-phone', 3500, 'left:86%;top:10%;width:14%');
        tmp(['happy', 'look-r'], 3200);
        setTimeout(() => { const f = document.createElement('div'); f.className = 'mdm-flashw'; parent.appendChild(f); setTimeout(() => f.remove(), 600); say1('чііз!', 40, 4); }, 1500);
        return 3700;
      },
      // 😗 насвистує
      whistle: () => { el.classList.add('whistle'); for (let i = 0; i < 6; i++) setTimeout(() => { const n = prop(['♪', '♫'][i % 2], 'mdm-note', 1900, `left:${60 + Math.random() * 10}%;top:${32 + Math.random() * 6}%`); n.className = 'mdm-note'; }, 200 + i * 450); setTimeout(() => el.classList.remove('whistle'), 3000); return 3300; },
      // 😍 як у мультиках: проходить дівчинка-соняшник, він свистить, вона підморгує й шле поцілунок
      girl: () => {
        const g = document.createElement('div'); g.className = 'mdm-girl walking';
        g.innerHTML = GIRL; walk.appendChild(g);
        const side = opts.corner === 'br' ? -1 : 1, far = Math.min(900, W() * .5), near = 30;
        g.style.transform = `translateX(${side * far}px)`; g.style.setProperty('--gt', '0s');
        requestAnimationFrame(() => requestAnimationFrame(() => { g.style.setProperty('--gt', '2.6s'); g.style.transform = `translateX(${side * near}px)`; }));
        setTimeout(() => { el.classList.add('look-' + (side > 0 ? 'r' : 'l')); }, 500);
        setTimeout(() => { el.classList.add('love', 'jaw'); }, 1100);
        setTimeout(() => { el.classList.remove('jaw'); el.classList.add('whistle'); say1('Фіу-фіть! 😍', 58, 4, 'big'); wolfWhistle(); }, 1700);
        setTimeout(() => { el.classList.remove('whistle'); g.classList.remove('walking'); g.classList.add('blush'); }, 2700);
        setTimeout(() => { g.classList.add('winking'); const t = document.createElement('div'); t.className = 'mdm-say'; t.textContent = 'Привіт 😉'; t.style.cssText = 'left:20%;top:-6%'; g.appendChild(t); setTimeout(() => t.remove(), 1500); }, 3000);
        setTimeout(() => { g.classList.remove('winking'); const k = prop('💋', 'mdm-kiss', 1100, `left:${side > 0 ? 120 : -40}%;top:30%`); k.className = 'mdm-kiss'; k.style.setProperty('--kx', (side > 0 ? -1 : 1) * 160 + 'px'); }, 3700);
        setTimeout(() => { el.classList.remove('look-l', 'look-r'); el.classList.add('swoon'); heart('💛'); say1('ех…', 66, 16); }, 4700);
        setTimeout(() => { el.classList.remove('swoon'); g.classList.add('waving', 'walking'); g.style.setProperty('--gt', '2.8s'); g.style.transform = `translateX(${side * (far + 200)}px)`; react('wave', 2600); }, 6100);
        setTimeout(() => { el.classList.remove('love'); }, 8200);
        setTimeout(() => g.remove(), 9200);
        return 9400;
      },
      // 🎧 слухає музику й кайфує
      headphones: () => {
        prop('<svg viewBox="0 0 120 70" style="width:100%;overflow:visible"><path d="M14 56 C 14 6, 106 6, 106 56" stroke="#2a2a33" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="2" y="44" width="22" height="30" rx="9" fill="#ff5fa2" stroke="#2a2a33" stroke-width="3"/><rect x="96" y="44" width="22" height="30" rx="9" fill="#ff5fa2" stroke="#2a2a33" stroke-width="3"/></svg>', '', 5200, 'left:16%;top:6%;width:68%');
        el.classList.add('vibe', 'happy');
        for (let i = 0; i < 8; i++) setTimeout(() => { const n = prop(['♪', '♫', '♬'][i % 3], 'mdm-note', 1900, `left:${(i % 2 ? 8 : 80) + Math.random() * 8}%;top:${20 + Math.random() * 10}%`); n.className = 'mdm-note'; }, 300 + i * 550);
        setTimeout(() => el.classList.remove('vibe', 'happy'), 5000); return 5300;
      },
      // 🫧 пускає мильні бульбашки
      bubbles: () => {
        el.classList.add('sip');
        for (let i = 0; i < 12; i++) setTimeout(() => { const b = prop('', 'mdm-bub', 3200, 'left:56%;top:38%'); b.className = 'mdm-bub'; b.style.setProperty('--z', 14 + Math.random() * 26 + 'px'); b.style.setProperty('--t', 2 + Math.random() * 1.2 + 's'); b.style.setProperty('--bx', (opts.corner === 'br' ? -1 : 1) * (40 + Math.random() * 160) + 'px'); b.style.setProperty('--by', -(60 + Math.random() * 160) + 'px'); }, 200 + i * 230);
        setTimeout(() => { el.classList.remove('sip'); tmp(['happy'], 1200); }, 3000); return 3600;
      },
      // 🐞 сонечко повзе по листочку, він хихоче
      ladybug: () => {
        prop('<svg viewBox="0 0 26 22"><ellipse cx="13" cy="13" rx="11" ry="9" fill="#e1262f" stroke="#2a1708" stroke-width="1.5"/><path d="M13 4 v18" stroke="#2a1708" stroke-width="1.5"/><circle cx="8" cy="11" r="2" fill="#2a1708"/><circle cx="18" cy="11" r="2" fill="#2a1708"/><circle cx="9" cy="17" r="1.6" fill="#2a1708"/><circle cx="17" cy="17" r="1.6" fill="#2a1708"/><circle cx="13" cy="4" r="3.5" fill="#2a1708"/></svg>', 'mdm-lady', 4300);
        setTimeout(() => { el.classList.add('look-r'); }, 300); setTimeout(() => { el.classList.remove('look-r'); el.classList.add('look-l'); }, 2100);
        setTimeout(() => { el.classList.remove('look-l'); tmp(['happy', 'spin'], 1400); say1('хі-хі, лоскотно!', 64, 18); }, 2600); return 4500;
      },
      // 🪁 запускає повітряного змія
      kite: () => {
        prop('<svg viewBox="0 0 60 120" style="width:100%;overflow:visible"><path d="M30 2 L56 34 L30 76 L4 34 Z" fill="#3d8bff" stroke="#1d4f9a" stroke-width="2.5"/><path d="M30 2 L30 76 M4 34 L56 34" stroke="#ffd23f" stroke-width="3"/><path d="M30 76 q-10 10 0 18 q10 8 0 18" stroke="#c8172b" stroke-width="2.5" fill="none"/><path d="M30 76 L -30 260" stroke="#fff" stroke-width="1.2" opacity=".8"/></svg>', 'mdm-kite', 6100);
        el.classList.add('cheer', 'look-u', 'happy'); setTimeout(() => el.classList.remove('cheer', 'look-u', 'happy'), 5800); return 6200;
      },
      // 👋 махає чату
      hello: () => { react('wave', 2200); tmp(['happy'], 2200); say1(['Привіт, чат!', 'Як ви там?', 'Я тут 🌻', 'Пийте водичку!'][Math.floor(Math.random() * 4)], 64, 14); return 2600; },
      // 🤹 жонглює насінинками
      juggle: () => { el.classList.add('cheer'); const d = prop('<div class="mdm-jug"><i></i></div><div class="mdm-jug" style="animation-delay:-.37s"><i style="animation-delay:-.18s"></i></div><div class="mdm-jug" style="animation-delay:-.74s"><i style="animation-delay:-.36s"></i></div>', '', 4000, 'left:0;top:0;width:100%;height:100%'); setTimeout(() => el.classList.remove('cheer'), 3900); return 4200; },
      // ═════ 🍂 сезонні витівки ═════
      // ❄️ ліпить сніжку й кидає
      snowball: () => {
        el.classList.add('cheer'); say1('хе-хе…', 64, 16);
        setTimeout(() => {
          el.classList.remove('cheer'); el.classList.add('point');
          const dir = opts.corner === 'br' ? -1 : 1, b = prop('', 'mdm-ball', 1200, 'left:60%;top:30%');
          b.style.setProperty('--dx', dir * (320 + Math.random() * 200) + 'px'); b.style.setProperty('--dy', '200px');
          setTimeout(() => { const p = prop('', 'mdm-poof', 900, `left:${60 + dir * 230}%;top:84%`); say1('БАХ! ❄️', 60 + dir * 200, 70, 'big'); }, 1050);
        }, 1400);
        setTimeout(() => { el.classList.remove('point'); tmp(['happy'], 1200); }, 2900); return 3600;
      },
      // ❄️ ловить сніжинку язиком
      snowflake: () => {
        prop('❄', 'mdm-flake', 2500); el.classList.add('look-u');
        setTimeout(() => { el.classList.remove('look-u'); el.classList.add('talk'); }, 1500);
        setTimeout(() => { el.classList.remove('talk'); tmp(['happy', 'spin'], 1400); say1('ммм, холодненько!', 60, 16); }, 2300); return 3900;
      },
      // ⭐ колядує з різдвяною зіркою
      koliada: () => {
        prop('<svg viewBox="0 0 60 120" style="width:100%;overflow:visible"><path d="M30 46 L30 120" stroke="#7a4f1c" stroke-width="5" stroke-linecap="round"/><g class="st"><path d="M30 2 L37 20 L56 20 L41 31 L47 50 L30 39 L13 50 L19 31 L4 20 L23 20 Z" fill="#ffd23f" stroke="#c98a00" stroke-width="2.5" stroke-linejoin="round"/><circle cx="30" cy="27" r="7" fill="#e1262f"/></g></svg>', 'mdm-star', 4500, 'left:62%;top:-36%;width:30%');
        el.classList.add('happy', 'vibe'); say1('Колядую! ✨', 58, 2, 'big');
        for (let i = 0; i < 6; i++) setTimeout(() => { const n = prop(['♪', '♫', '✨'][i % 3], 'mdm-note', 1900, `left:${30 + Math.random() * 30}%;top:${24 + Math.random() * 8}%`); n.className = 'mdm-note'; }, 500 + i * 550);
        setTimeout(() => el.classList.remove('happy', 'vibe'), 4300); return 4700;
      },
      // 🎁 знаходить подарунок
      gift: () => {
        prop('<svg viewBox="0 0 60 56" style="width:100%;overflow:visible"><rect x="6" y="22" width="48" height="32" rx="3" fill="#e1262f" stroke="#7d0d18" stroke-width="2.5"/><rect x="26" y="22" width="8" height="32" fill="#ffd23f"/><g class="lid"><rect x="2" y="12" width="56" height="12" rx="3" fill="#ff4d5a" stroke="#7d0d18" stroke-width="2.5"/><rect x="26" y="12" width="8" height="12" fill="#ffd23f"/><path d="M30 12 C 18 -2, 10 8, 30 12 C 50 8, 42 -2, 30 12" fill="#ffd23f" stroke="#c98a00" stroke-width="2"/></g></svg>', 'mdm-gift', 3900, 'left:64%;top:62%;width:34%');
        el.classList.add('look-r');
        setTimeout(() => { el.classList.remove('look-r'); el.classList.add('love'); for (let i = 0; i < 6; i++) setTimeout(() => { const k = prop('✨', 'mdm-spk', 1500, `left:${74 + Math.random() * 20}%;top:${50 + Math.random() * 10}%`); k.className = 'mdm-spk'; }, i * 150); say1('Подаруночок!', 52, 10, 'big'); }, 1700);
        setTimeout(() => { el.classList.remove('love'); react('cheer', 1400); }, 3300); return 4300;
      },
      // 🐦 пташка сідає на голову й цвірінькає
      birdie: () => {
        prop('<svg viewBox="0 0 50 40" style="width:100%;overflow:visible"><ellipse cx="24" cy="24" rx="16" ry="12" fill="#5a8fd6" stroke="#2b5c9e" stroke-width="2"/><circle cx="36" cy="16" r="9" fill="#5a8fd6" stroke="#2b5c9e" stroke-width="2"/><circle cx="39" cy="14" r="2" fill="#111"/><path d="M44 16 L52 18 L44 20 Z" fill="#ffb21c"/><path class="bw" d="M18 20 C 8 4, 28 6, 26 20 Z" fill="#8bb7f0" stroke="#2b5c9e" stroke-width="1.5"/><ellipse cx="22" cy="28" rx="9" ry="5" fill="#ffd8a8"/><path d="M8 24 L0 20 L2 28 Z" fill="#2b5c9e"/></svg>', 'mdm-bird', 5100, 'left:38%;top:-8%');
        el.classList.add('look-u');
        setTimeout(() => { el.classList.remove('look-u'); tmp(['happy'], 1600); say1('цвірінь!', 70, -2); for (let i = 0; i < 3; i++) setTimeout(() => { const n = prop('♪', 'mdm-note', 1900, `left:${60 + i * 6}%;top:0%`); n.className = 'mdm-note'; }, i * 300); }, 1700);
        setTimeout(() => say1('хі-хі', 30, 18), 3300); return 5300;
      },
      // 🌈 веселка після дощику
      rainbow: () => {
        prop('<svg viewBox="0 0 200 100" style="width:100%;overflow:visible">' + ['#e1262f', '#ff8a1c', '#ffd23f', '#38b36a', '#3d8bff', '#5b3cc4'].map((c, i) => `<path d="M${10 + i * 7} 100 A ${90 - i * 7} ${90 - i * 7} 0 0 1 ${190 - i * 7} 100" stroke="${c}" stroke-width="7" fill="none"/>`).join('') + '</svg>', 'mdm-rainbow', 5100);
        setTimeout(() => { el.classList.add('bask', 'happy'); say1('Яка краса!', 60, 12); }, 1200);
        setTimeout(() => el.classList.remove('bask', 'happy'), 4600); return 5200;
      },
      // 🍦 їсть морозиво
      icecream: () => {
        const f = prop('<svg viewBox="0 0 40 70" style="width:100%;overflow:visible"><path d="M6 30 L20 68 L34 30 Z" fill="#e0a85a" stroke="#9a6a2a" stroke-width="2.5" stroke-linejoin="round"/><path d="M10 38 L28 50 M30 38 L14 54" stroke="#9a6a2a" stroke-width="1.5"/><circle cx="20" cy="22" r="15" fill="#ffc2d6" stroke="#d97a9a" stroke-width="2.5"/><circle cx="20" cy="8" r="5" fill="#e1262f"/></svg>', 'mdm-food', 3500, 'left:30%;top:34%;width:20%');
        setTimeout(() => el.classList.add('chew'), 800);
        setTimeout(() => { el.classList.remove('chew'); tmp(['happy'], 1300); say1('Літо! 🍦', 62, 16); }, 2900); return 4000;
      },
      // 🪭 обмахується віялом — спекотно
      fan: () => {
        prop('<svg viewBox="0 0 60 60" style="width:100%;overflow:visible"><path d="M30 58 L4 16 A 34 34 0 0 1 56 16 Z" fill="#ffd23f" stroke="#c98a00" stroke-width="2.5"/><path d="M30 58 L17 10 M30 58 L30 6 M30 58 L43 10" stroke="#c8172b" stroke-width="2"/></svg>', 'mdm-fan', 3700, 'left:66%;top:20%;width:30%');
        el.classList.add('puff'); say1('спекотно…', 60, 10);
        for (let i = 0; i < 3; i++) setTimeout(() => prop('', 'mdm-sweat', 1100, `left:${32 + i * 4}%;top:${28 + i * 2}%`), 400 + i * 900);
        setTimeout(() => el.classList.remove('puff'), 3500); return 3900;
      },
      // 🍂 листочок падає на обличчя — він його здуває
      leafcatch: () => {
        prop('', 'mdm-leaf', 3700); el.classList.add('look-u');
        setTimeout(() => { el.classList.remove('look-u'); el.classList.add('puff'); }, 1500);
        setTimeout(() => { el.classList.remove('puff'); el.classList.add('whistle'); say1('пфф!', 66, 16, 'big'); }, 2100);
        setTimeout(() => { el.classList.remove('whistle'); tmp(['happy'], 1200); }, 2700); return 3900;
      },
      // ☂️ парасолька від осіннього дощику
      umbrella: () => {
        prop('<svg viewBox="0 0 100 100" style="width:100%;overflow:visible"><path d="M4 44 C 10 6, 90 6, 96 44 C 88 36, 78 36, 72 44 C 64 36, 56 36, 50 44 C 44 36, 36 36, 28 44 C 22 36, 12 36, 4 44 Z" fill="#c8172b" stroke="#7d0d18" stroke-width="2.5"/><path d="M50 44 L50 92 C 50 100, 40 100, 40 92" stroke="#3a2410" stroke-width="4" fill="none" stroke-linecap="round"/></svg>', 'mdm-umb', 4700, 'left:10%;top:-46%;width:80%');
        for (let i = 0; i < 16; i++) setTimeout(() => prop('', 'mdm-wdrop', 800, `left:${Math.random() < .5 ? 4 + Math.random() * 10 : 84 + Math.random() * 10}%;top:${-10 + Math.random() * 10}%`), 600 + i * 200);
        el.classList.add('happy'); setTimeout(() => el.classList.remove('happy'), 4500); return 4900;
      },
      // 🎃 гарбуз-ліхтар вискакує — соняшник лякається, потім сміється
      boo: () => {
        const g = document.createElement('div'); g.className = 'mdm-pumpkin';
        g.innerHTML = '<svg viewBox="0 0 80 70" style="width:100%;overflow:visible"><path d="M40 14 C 40 6, 44 2, 50 2" stroke="#3a7a2a" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="42" rx="18" ry="26" fill="#ff8a1c" stroke="#b2560a" stroke-width="2.5"/><ellipse cx="58" cy="42" rx="18" ry="26" fill="#ff8a1c" stroke="#b2560a" stroke-width="2.5"/><ellipse cx="40" cy="42" rx="20" ry="28" fill="#ff9a2e" stroke="#b2560a" stroke-width="2.5"/><path d="M24 34 l8 -8 8 8 Z M48 34 l8 -8 8 8 Z" fill="#3a1a02"/><path d="M22 48 Q40 62 58 48 l-6 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 Z" fill="#3a1a02"/><path d="M28 34 l4 -4 4 4 Z M52 34 l4 -4 4 4 Z" fill="#ffd23f" opacity=".8"/></svg>';
        walk.appendChild(g); setTimeout(() => g.remove(), 4100);
        setTimeout(() => { const t = document.createElement('div'); t.className = 'mdm-say big'; t.textContent = 'БУ! 🎃'; t.style.cssText = 'left:10%;top:-30%'; g.appendChild(t); setTimeout(() => t.remove(), 1500); }, 300);
        setTimeout(() => { el.classList.add('scared', 'jaw'); say1('А-А-А!', 56, 8, 'big'); }, 700);
        setTimeout(() => { el.classList.remove('scared', 'jaw'); tmp(['happy', 'spin'], 1600); say1('ха-ха, впіймав!', 60, 18); }, 2300); return 4300;
      },
      // 💘 листівка-валентинка для чату
      valentine: () => {
        prop('<svg viewBox="0 0 60 46" style="width:100%;overflow:visible"><rect x="2" y="2" width="56" height="42" rx="5" fill="#fff4f7" stroke="#d97a9a" stroke-width="2.5"/><path d="M30 38 C 14 26, 12 14, 22 12 C 26 11, 29 14, 30 17 C 31 14, 34 11, 38 12 C 48 14, 46 26, 30 38 Z" fill="#ff3d6e" stroke="#b0123f" stroke-width="2"/></svg>', 'mdm-card2', 4100, 'left:62%;top:30%;width:34%');
        el.classList.add('love', 'blush'); heart('💗'); setTimeout(() => heart('💘'), 900);
        setTimeout(() => say1('Люблю вас, чат!', 46, 6, 'big'), 900);
        setTimeout(() => el.classList.remove('love', 'blush'), 3900); return 4300;
      },
      // 🥚 навбитки: крашанкою об крашанку
      pysanka: () => {
        el.classList.add('cheer');
        for (let i = 0; i < 3; i++) setTimeout(() => say1('стук!', 10 + i * 4, 46 - i * 6), 600 + i * 500);
        setTimeout(() => { el.classList.remove('cheer'); tmp(['happy', 'spin'], 1600); say1('Моя ціла — перемога! 🥚', 40, 8, 'big'); }, 2300); return 4000;
      },
      // 💙💛 махає прапором
      flag: () => {
        prop('<svg viewBox="0 0 80 100" style="width:100%;overflow:visible"><path d="M6 4 L6 100" stroke="#7a4f1c" stroke-width="5" stroke-linecap="round"/><g class="cloth"><rect x="6" y="4" width="70" height="24" fill="#0057b7"/><rect x="6" y="28" width="70" height="24" fill="#ffd500"/></g></svg>', 'mdm-flag', 5100, 'left:66%;top:-30%;width:42%');
        el.classList.add('happy', 'dance'); setTimeout(() => say1('Слава Україні! 💙💛', 30, 4, 'big'), 700);
        setTimeout(() => el.classList.remove('happy', 'dance'), 4800); return 5300;
      },
      // 🪡 хизується вишиванкою
      vyshyvanka: () => {
        tmp(['spin', 'happy', 'glow'], 2600);
        for (let i = 0; i < 8; i++) setTimeout(() => { const k = prop('✕', 'mdm-spk', 1500, `left:${20 + Math.random() * 60}%;top:${30 + Math.random() * 30}%;color:${i % 2 ? '#c8172b' : '#1b1b1b'};font-weight:900`); k.className = 'mdm-spk'; }, i * 180);
        setTimeout(() => say1('З Днем вишиванки! 🪡', 40, 6, 'big'), 600); return 3200;
      },
      // 🎂 торт і свічки на день народження каналу
      cake: () => {
        const c = prop('<svg viewBox="0 0 80 70" style="width:100%;overflow:visible"><rect x="6" y="34" width="68" height="32" rx="5" fill="#fff0d6" stroke="#b78a4a" stroke-width="2.5"/><path d="M6 42 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0" stroke="#ff7aa2" stroke-width="6" fill="none"/>' + [20, 40, 60].map(x => `<rect x="${x - 3}" y="16" width="6" height="18" fill="#3d8bff"/><path class="fl" d="M${x} 4 C ${x + 6} 12, ${x + 4} 16, ${x} 16 C ${x - 4} 16, ${x - 6} 12, ${x} 4 Z" fill="#ffb21c"/>`).join('') + '</svg>', 'mdm-cake', 5100, 'left:62%;top:44%;width:40%');
        el.classList.add('happy'); say1('З днем народження, канале!', 30, 4, 'big');
        setTimeout(() => { el.classList.remove('happy'); el.classList.add('blow'); }, 2000);
        setTimeout(() => { el.classList.remove('blow'); c.classList.add('out'); react('cheer', 1600); const C = ['#ffc531', '#3d8bff', '#ff5a8a', '#38d39f']; for (let i = 0; i < 14; i++) { const k = prop('', 'mdm-conf', 1500, `left:${50 + Math.random() * 40}%;top:${30 + Math.random() * 10}%;background:${C[i % 4]}`); k.className = 'mdm-conf'; k.style.setProperty('--x', (Math.random() * 120 - 60) + 'px'); } }, 2700);
        return 5200;
      },
    };
    // 🌿 природний розклад: здебільшого дрібниці, рідше — цікаве, зовсім рідко — сміховинки, і ніколи двічі поспіль
    //   [дія, вага, мінімальна пауза до повтору (с)]
    const SMALL = [['look', 5, 20], ['walk', 6, 25], ['home', 2, 60], ['stretch', 2, 90], ['yawn', 1.5, 150], ['bask', 2, 120], ['hello', 1, 240]];
    const MID = [['dance', 2, 240], ['spin', 2, 120], ['sopilka', 2, 300], ['whistle', 2, 240], ['butterfly', 2.5, 240], ['bee', 1.5, 300], ['juggle', 1.5, 300], ['drink', 2, 300],
      ['eat', 1.5, 400], ['selfie', 1, 420], ['headphones', 2, 300], ['bubbles', 2, 300], ['ladybug', 2, 300], ['kite', 1.5, 400], ['peek', 1, 300], ['water', 1, 400]];
    const RARE = [['burp', 2, 600], ['sneeze', 2, 400], ['hiccup', 2, 600], ['spit', 1.5, 600], ['puke', .6, 1500], ['girl', 1.2, 900]];
    // 🍂 сезонні витівки: [дія, вага, пауза до повтору (с)]
    const SEASONAL = { winter: [['snowball', 2, 300], ['snowflake', 2, 300]], xmas: [['koliada', 2, 300], ['gift', 2, 360], ['snowball', 1, 400], ['snowflake', 1, 400]],
      spring: [['birdie', 2, 300], ['rainbow', 1.5, 400]], summer: [['icecream', 2, 300], ['fan', 2, 300]], autumn: [['leafcatch', 2, 300], ['umbrella', 1.5, 400]],
      halloween: [['boo', 2, 240], ['leafcatch', 1, 400]], valentine: [['valentine', 2, 240]], easter: [['pysanka', 2, 300], ['birdie', 1, 400]],
      ind: [['flag', 2, 240]], vysh: [['vyshyvanka', 2, 240], ['birdie', 1, 400]], bday: [['cake', 2, 300]] };
    let lastSeasonal = Date.now();
    const lastAct = {}, started = Date.now();
    let lastKey = '', lastMid = Date.now(), lastRare = Date.now();
    function pick(list) {
      const now = Date.now(), ok = list.filter(([k, , cd]) => k !== lastKey && (!lastAct[k] || now - lastAct[k] > cd * 1000));
      const tot = ok.reduce((a, x) => a + x[1], 0); if (!tot) return null;
      let r = Math.random() * tot; for (const x of ok) { r -= x[1]; if (r <= 0) return x[0]; } return ok[ok.length - 1][0];
    }
    function choose() {
      const now = Date.now(), quiet = opts.quiet;   // коли на екрані дроп — тільки дрібниці, щоб не відволікати
      if (!quiet && now - started > 120000 && now - lastRare > 180000 && Math.random() < .22) { const k = pick(RARE); if (k) { lastRare = now; return k; } }
      const sl = SEASONAL[opts.season];
      if (!quiet && sl && now - lastSeasonal > 90000 && Math.random() < .4) { const k = pick(sl); if (k) { lastSeasonal = now; lastMid = now; return k; } }
      if (!quiet && now - lastMid > 45000 && Math.random() < .45) { const k = pick(MID); if (k) { lastMid = now; return k; } }
      return pick(SMALL.filter(x => !quiet || x[0] !== 'walk'));
    }
    function idle() {
      clearTimeout(idleT);
      if (!alive) return;
      if (opts.enabled && opts.idle !== false && !isBusy()) {
        const k = choose();
        if (k && ACTS[k]) { lastKey = k; lastAct[k] = Date.now(); busy = Date.now() + ACTS[k](); }
      }
      idleT = setTimeout(idle, 12000 + Math.random() * 18000);
    }
    idleT = setTimeout(idle, 9000);

    function set(o) {
      opts = { ...opts, ...o };
      el.classList.remove('bl', 'br'); el.classList.add(opts.corner === 'br' ? 'br' : 'bl');
      el.style.width = (SIZES[opts.size] || SIZES.m) + 'px';
      el.className = el.className.replace(/\bss-\w+/g, '').trim(); if (opts.season) el.classList.add('ss-' + opts.season);
      el.classList.toggle('off', !opts.enabled);
      if (!opts.enabled && talkAudio) { try { talkAudio.pause(); } catch {} talkAudio = null; }
      nightTick(); drawWeather();
    }
    // 🌙 ніч: з години «from» до «to» (за годинником ПК, де відкритий OBS)
    const isNight = () => { const n = opts.night; if (!n || !n.enabled) return false; const h = new Date().getHours(), f = +n.from, t = +n.to; return f > t ? (h >= f || h < t) : (h >= f && h < t); };
    const nightTick = () => { const v = isNight(); el.classList.toggle('night', v); if (opts.onNight) opts.onNight(v); };
    const nightT = setInterval(nightTick, 60000);
    // 🌦 погода над головою
    let wxKey = '';
    function drawWeather() {
      const w = opts.weather || {}, k = w.enabled === false ? '' : (w.kind || '') + (w.isDay ? 'd' : 'n');
      if (k === wxKey) return; wxKey = k;
      const old = walk.querySelector('.mdm-wx'); if (old) old.remove();
      if (!w.kind || w.enabled === false) return;
      const x = document.createElement('div'); x.className = 'mdm-wx ' + w.kind;
      const cloud = c => `<div class="mdm-cloud"><svg viewBox="0 0 200 80"><path d="M40 70 C 10 70, 8 36, 36 34 C 40 10, 80 4, 96 26 C 110 8, 150 12, 152 40 C 186 38, 190 70, 160 70 Z" fill="${c}" stroke="rgba(0,0,0,.12)" stroke-width="2"/></svg></div>`;
      if (w.kind === 'clear') { if (w.isDay) x.innerHTML = '<div class="mdm-sunr"></div>'; else return; }
      else if (w.kind === 'fog') x.innerHTML = '<div class="mdm-fog"></div>';
      else if (w.kind === 'clouds') x.innerHTML = cloud('#e6ecf5');
      else {
        const n = w.kind === 'snow' ? 18 : 26;
        let d = ''; for (let i = 0; i < n; i++) d += `<i style="--l:${Math.random() * 100}%;--d:${(w.kind === 'snow' ? 3.5 : .8) + Math.random() * (w.kind === 'snow' ? 2.5 : .5)}s;--dl:${-Math.random() * 4}s"></i>`;
        x.innerHTML = cloud(w.kind === 'storm' ? '#7b8499' : w.kind === 'snow' ? '#eef3fa' : '#c9d3e2') + `<div class="mdm-drops">${d}</div>` + (w.kind === 'storm' ? '<div class="mdm-flash"></div>' : '');
      }
      walk.insertBefore(x, walk.firstChild);
    }
    // 🌺 друг-квіточка модера проростає поруч, махає й ховається
    function buddy(kind, name) {
      if (!opts.enabled || !window.MDBuddies) return;
      const old = walk.querySelector('.mdm-buddy'); if (old) old.remove();
      const b = document.createElement('div'); b.className = 'mdm-buddy';
      b.innerHTML = MDBuddies.svg(kind);
      if (name) { const t = document.createElement('div'); t.className = 'mdm-tag'; t.textContent = name; b.appendChild(t); }
      walk.appendChild(b);
      setTimeout(() => { el.classList.add('look-' + (opts.corner === 'br' ? 'l' : 'r')); setTimeout(() => el.classList.remove('look-l', 'look-r'), 1600); }, 500);
      setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 650); }, 4600);
    }
    // 🎶 мультяшний «фіу-фіть» (тихо, синтезом)
    function wolfWhistle() {
      if (opts.sounds === false || !opts.enabled || !alive) return;   // вимкнений маскот мовчить, навіть якщо трюк уже почався
      try {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        const c = wolfWhistle.c || (wolfWhistle.c = new C()); if (c.state === 'suspended') c.resume();
        const g = c.createGain(); g.gain.value = 0; g.connect(c.destination);
        const o = c.createOscillator(); o.type = 'sine'; o.connect(g); const t = c.currentTime;
        o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2400, t + .22);
        o.frequency.setValueAtTime(1300, t + .38); o.frequency.exponentialRampToValueAtTime(2300, t + .55); o.frequency.exponentialRampToValueAtTime(900, t + .95);
        g.gain.linearRampToValueAtTime(.12, t + .03); g.gain.setValueAtTime(.12, t + .22); g.gain.linearRampToValueAtTime(0, t + .3);
        g.gain.linearRampToValueAtTime(.12, t + .4); g.gain.setValueAtTime(.12, t + .85); g.gain.linearRampToValueAtTime(0, t + 1);
        o.start(t); o.stop(t + 1.05);
      } catch {}
    }
    // коротка репліка-бульбашка біля маскота (x, y — у % від маскота)
    function say1(text, x, y, cls) { const d = document.createElement('div'); d.className = 'mdm-say' + (cls ? ' ' + cls : ''); d.textContent = text; d.style.left = x + '%'; d.style.top = y + '%'; fx.appendChild(d); setTimeout(() => d.remove(), 1500); return d; }
    function prop(html, cls, ms, style) { const d = document.createElement('div'); d.className = 'mdm-prop ' + (cls || ''); d.innerHTML = html; if (style) d.style.cssText = style; fx.appendChild(d); setTimeout(() => d.remove(), ms); return d; }
    function heart(ch) {
      for (let i = 0; i < 3; i++) setTimeout(() => {
        const h = document.createElement('div'); h.className = 'mdm-heart'; h.textContent = ch;
        h.style.marginLeft = (i - 1) * 34 + 'px'; fx.appendChild(h); setTimeout(() => h.remove(), 1700);
      }, i * 220);
    }
    function react(kind, ms = 1900) {
      if (sleeping && kind !== 'wake') return;
      clearTimeout(reactT);
      el.classList.remove('jump', 'wave', 'cheer', 'point', 'happy', 'hug', 'glow', 'dance', 'spin');
      void el.offsetWidth;   // перезапуск анімації
      const map = { drop: ['jump', 'wave'], cheer: ['jump', 'cheer'], wave: ['wave'], point: ['point'],
        follow: ['wave', 'happy'], sub: ['jump', 'hug', 'glow', 'happy'], gift: ['jump', 'cheer', 'glow', 'happy', 'spin'], raid: ['dance', 'happy', 'glow', 'spin'], bits: ['cheer', 'jump', 'happy'] };
      if (kind === 'follow' || kind === 'sub' || kind === 'gift') heart(kind === 'follow' ? '💛' : kind === 'gift' ? '🎁' : '💙');
      if (kind === 'raid') { walkTo(Math.random() * 200); ms = Math.max(ms, 4200); }
      busy = Date.now() + ms;
      (map[kind] || ['wave']).forEach(c => el.classList.add(c));
      reactT = setTimeout(() => el.classList.remove('jump', 'wave', 'cheer', 'point', 'happy', 'hug', 'glow', 'dance', 'spin'), ms);
    }
    // сказати: бульбашка (і голос, якщо є аудіо). Рот рухається, поки триває мова
    function say(text, { from = '', audio = '', ms = 0, sink = '' } = {}) {
      if (!opts.enabled) return;
      clearTimeout(bubbleT);
      if (talkAudio) { try { talkAudio.pause(); } catch {} talkAudio = null; }
      bubble.innerHTML = '';
      if (from) { const s = document.createElement('small'); s.textContent = from; bubble.appendChild(s); }
      bubble.appendChild(document.createTextNode(String(text || '').slice(0, 220)));
      bubble.classList.add('on');
      const wasSleep = sleeping; if (wasSleep) el.classList.remove('sleep');
      react('wave', 2200);
      const dur = ms || Math.min(12000, 2500 + String(text || '').length * 70);
      const done = () => { el.classList.remove('talk'); bubbleT = setTimeout(() => { bubble.classList.remove('on'); if (sleeping) el.classList.add('sleep'); }, 900); };
      if (audio) {
        talkAudio = new Audio(audio);
        if (sink && talkAudio.setSinkId) talkAudio.setSinkId(sink).catch(() => {});
        talkAudio.onplay = () => el.classList.add('talk');
        talkAudio.onended = talkAudio.onerror = done;
        talkAudio.play().catch(() => { el.classList.add('talk'); bubbleT = setTimeout(done, dur); });
        bubbleT = setTimeout(done, 30000);
      } else {
        el.classList.add('talk');
        setTimeout(() => el.classList.remove('talk'), Math.min(dur - 600, 4000));
        bubbleT = setTimeout(() => { bubble.classList.remove('on'); if (sleeping) el.classList.add('sleep'); }, dur);
      }
    }
    function sleep(on) {
      sleeping = !!on;
      if (!bubble.classList.contains('on')) el.classList.toggle('sleep', sleeping);
    }
    set(opts);
    const act = k => { if (ACTS[k] && opts.enabled && !sleeping) busy = Date.now() + ACTS[k](); };
    return { el, set, say, react, sleep, walkTo, act, buddy, isNight, SEASONAL, destroy: () => { alive = false; clearInterval(nightT); clearTimeout(idleT); clearTimeout(bubbleT); clearTimeout(reactT); el.remove(); } };
  }

  window.MDMascot = { create };
})();
