import { useEffect, useRef, useState } from 'react';
import { useGame, doAction, doBeastToggle, doGlass, doMeal, doNewBeto, connectStrava, syncStrava, setToken } from '../game/store.js';
import { stageNow, shirtNow, playeraName, nivelOf, avgOf, shirtOf, dayKey, hourOf, mondayKey, shiftKey, MEAL_TYPES, PORTIONS, MEAL_BASE, PORTION_SCALE, VASO, DEATH_DAYS } from '../game/logic.js';
import { drawGuy, sprite, guyMap, STAGES, IPX, GROUND, STARS } from '../game/sprites.js';
import { graveSprite } from '../game/grave.js';
import { Px, Guy, Win } from './bits.jsx';

const NAMES = { muerto: 'RIP', enfermo: 'Enfermo', flaco: 'Flaco', gordo: 'Gordito', bien: 'Bien', mamado: 'Mamado', ultra: 'Ultra mamado', bestia: 'Modo Bestia' };
const BUBBLE = { muerto: '...', enfermo: 'achú... me siento mal', flaco: 'tengo hambre...', gordo: 'una más y ya', bien: 'todo tranqui', mamado: '¡mira mis brazos!', ultra: '¿me ves o no me ves?', bestia: '¡¡RAAAAH!!' };
const COACH = {
  muerto: 'Beto murió tras un mes en mal estado. Dale a "Nuevo Beto" y esta vez cuídalo desde el día uno.',
  enfermo: 'Se te enfermó por falta de agua y sueño. Hoy nada de pesas: duerme y tómale.',
  flaco: 'Está en los huesos. Dale de comer bien antes de pensar en entrenar.',
  gordo: 'Mucha chatarra y poco gym. Cambia la hamburguesa por una ensalada y a moverse.',
  bien: 'Va bien. Si entrenas y comes bien unos días, empieza a marcarse.',
  mamado: 'Ya se le ven los músculos y la playera no aguanta. Cuidado: si lo descuidas, la pierde.',
  ultra: 'Ultra mamado. Mantén la racha y quién sabe qué pase...',
  bestia: 'Desbloqueaste el Modo Bestia. Nadie lo puede detener.'
};
const ORDER = ['enfermo', 'flaco', 'gordo', 'bien', 'mamado', 'ultra', 'bestia'];
const EV_COLOR = { wey_durmio: '#3550D8', wey_entreno: '#B83A00', wey_comio_sano: '#2F7A1F', wey_comio_chatarra: '#8A5A00', wey_tomo_agua: '#1F6FAE', wey_cambio_etapa: '#7A3FD0', wey_perdio_playera: '#D62F2F', wey_modo_bestia: '#D62F2F', wey_comio: '#2F7A1F', wey_actividad_strava: '#FC4C02', wey_ritmo_bajo: '#D62F2F', wey_murio: '#151515', wey_nuevo_beto: '#7A3FD0' };
const TYPE_LABEL = { fit: 'Fit', normal: 'Normal', grasosa: 'Grasosa', azucarada: 'Azucarada', entrenamiento: 'Entrenamiento', procesada: 'Procesada' };
const PORTION_LABEL = { colacion: 'Colación', desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', extra: 'Extra' };
const defaultPortion = (h) => (h < 11 ? 'desayuno' : h < 16 ? 'comida' : h < 21 ? 'cena' : 'colacion');
const STATDEFS = [['descanso', 'Descanso', '#4A6CF7'], ['fuerza', 'Fuerza', '#F54E00'], ['dieta', 'Dieta', '#5BBF62'], ['agua', 'Agua', '#4FA8E8']];
const SHIRT_SPRITE = (s) => shirtNow(s);
const DESK = [['wey', 'Mi wey', '#F54E00', 'tuwey'], ['stats', 'Stats', '#151515', 'stats'], ['log', 'Eventos', '#151515', 'eventos'], ['coach', 'Coach', '#151515', 'coach'], ['shop', 'Tienda', 'transparent', null]];
const DEV = import.meta.env.DEV;

const fmtTime = (ts, now) => {
  const m = Math.floor((now - ts) / 60000), hm = new Date(ts).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: false });
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  if (m < 360) return `hace ${Math.floor(m / 60)} h`;
  const d = Math.round((new Date(dayKey(now)) - new Date(dayKey(ts))) / 86400000);
  return d === 0 ? `hoy ${hm}` : d === 1 ? `ayer ${hm}` : `${new Date(ts).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} ${hm}`;
};

function useFit() {
  const [k, setK] = useState(1);
  useEffect(() => {
    const f = () => setK(Math.min(window.innerWidth / 1440, window.innerHeight / 960, 1.5));
    f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, []);
  return k;
}

function AccessGate() {
  const [v, setV] = useState('');
  return (
    <div className="gate">
      <span className="px" style={{ fontSize: 18 }}>MamadOS</span>
      <p>Escribe tu código de acceso (el mismo APP_TOKEN del servidor).</p>
      <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) setToken(v); }} style={{ display: 'flex', gap: 8 }}>
        <input type="password" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" className="mono" />
        <button className="chip on" type="submit">Entrar</button>
      </form>
    </div>
  );
}

export default function App() {
  const { state: s, status, config } = useGame();
  const k = useFit();
  const [suns, setSuns] = useState(0);
  const [toast, setToast] = useState(null);
  const [mealType, setMealType] = useState('fit');
  const [portion, setPortion] = useState(null);
  const [pops, setPops] = useState([]);
  const toastT = useRef();
  const now = Date.now();
  if (status === 'auth') return <AccessGate />;
  if (!s) return <div className="gate"><span className="px">cargando a Beto...</span>{status === 'offline' && <p>Sin conexión y sin datos guardados todavía.</p>}{status === 'error' && <p>El servidor no respondió. Intenta de nuevo en un momento.</p>}</div>;

  const stage = stageNow(s), shirt = SHIRT_SPRITE(s), dead = stage === 'muerto';
  const r = Object.fromEntries(STATDEFS.map(([key]) => [key, Math.round(s.stats[key])]));
  const avg = avgOf(s.stats), level = nivelOf(s);
  const guy = dead ? graveSprite() : drawGuy(stage, shirt);
  const night = stage === 'bestia';

  const say = (msg) => { setToast(msg); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), 2600); };
  const go = async (kind) => { const b = await doAction(kind); if (b === 'enfermo') say('enfermo no puede entrenar, primero duerme y tómale'); };
  const sip = () => { const id = Math.random(); setPops((p) => [...p, id]); setTimeout(() => setPops((p) => p.filter((x) => x !== id)), 900); doGlass(); };
  const por = portion || defaultPortion(hourOf(now));
  const eat = () => { doMeal(mealType, por); say(`${TYPE_LABEL[mealType]} · ${PORTION_LABEL[por]} registrada`); };
  const preview = Object.entries(MEAL_BASE[mealType]).map(([k2, d]) => { const v = Math.round(d * PORTION_SCALE[por] * 10) / 10; return `${k2} ${v > 0 ? '+' : ''}${v}`; }).join(' · ');
  const wkNow = mondayKey(now), wkPrev = shiftKey(wkNow, -7), minNow = Math.round(s.strava.weeks[wkNow] || 0), minPrev = Math.round(s.strava.weeks[wkPrev] || 0), minMax = Math.max(minNow, minPrev, 60);
  const phOn = Boolean(config?.posthog), sv = config?.strava || {};
  const tapSun = () => {
    if (!DEV || dead) return; // easter egg: solo en modo dev
    const n = suns + 1;
    if (n >= 3) { setSuns(0); doBeastToggle(); } else setSuns(n);
  };

  // gráfica: últimos 7 días terminando hoy
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(now - (6 - i) * 86400000); return { day: ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()], n: s.days[dayKey(d.getTime())] || 0 }; });
  const wmax = Math.max(...week.map((d) => d.n), 4), wtotal = week.reduce((a, d) => a + d.n, 0);

  const actions = [
    ['dormir', 'Dormir', '+30 descanso', '#C9D3FF', 'moon'], ['entrenar', 'Entrenar', '+20 fuerza', '#FFC4A8', 'barbell'],
    ['comer', 'Comer sano', '+20 dieta', '#C8EFC0', 'apple'], ['chatarra', 'Chatarra', 'rico pero...', '#FFE8A3', 'burger'], ['agua', 'Agua', '+25 agua', '#C4E6FF', 'drop']
  ];
  const secret = s.beast ? drawGuy('bestia', 'torn3') : sprite(guyMap(STAGES.bestia, 'torn3').map((row) => row.replace(/[^.Aa]/g, 'E').replace(/[Aa]/g, '.')), { E: '#3A3A3A' });
  const clock = new Date(now).toLocaleString('es-MX', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', '').replace(',', '');
  const jump = (id) => id && document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="viewport" style={{ '--k': k }}>
      <div className="scaler"><div className="desk">
        <header className="menubar">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}><Px px={IPX.wey} size={20} />MamadOS</span>
          <span className="menu-items"><span>Archivo</span><span>Editar</span><span>Wey</span><span>Ayuda</span></span>
          <span style={{ flexGrow: 1 }} />
          <span className="mono ph-dot"><span style={{ width: 8, height: 8, background: phOn ? '#1E9E4A' : '#9A9A9A', border: '1.5px solid #151515' }} />PostHog</span>
          <span className="px racha">Racha {s.streak} días</span>
          <span className="clock">{clock}</span>
        </header>

        <nav className="icons">
          {DESK.map(([key, label]) => (
            <div key={key} className="icon"><Px px={IPX[key]} size={44} /><span className="icon-label">{label}</span></div>
          ))}
        </nav>

        <Win id="tuwey" title="tu_wey.exe" color="#FFC8DD" className="w-wey">
          <div className="scene" style={{ background: stage === 'bestia' ? '#3B2350' : stage === 'enfermo' || dead ? '#AEB9C4' : '#9FD4F5' }}>
            {night && <svg className="fill" viewBox="0 0 154 80" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true">{STARS.map((p, i) => <rect key={i} x={p.x} y={p.y} width="1" height="1" fill="#FFF3B0" />)}</svg>}
            <svg style={{ position: 'absolute', left: '6.5%', top: 30 }} width="96" height="32" viewBox="0 0 12 4" shapeRendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="5" height="1" fill={stage === 'enfermo' ? '#8C97A3' : '#FFF'} /><rect x="0" y="1" width="12" height="2" fill={stage === 'enfermo' ? '#8C97A3' : '#FFF'} /></svg>
            <svg className="cloud2" width="72" height="24" viewBox="0 0 9 3" shapeRendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="4" height="1" fill={stage === 'enfermo' ? '#8C97A3' : '#FFF'} /><rect x="0" y="1" width="9" height="2" fill={stage === 'enfermo' ? '#8C97A3' : '#FFF'} /></svg>
            <button onClick={tapSun} aria-label="Sol" className="sun" style={{ background: night ? '#FFF3B0' : '#FFD84A' }} />
            <div className="guy-wrap">
              <span className="bubble">{toast || BUBBLE[stage]}</span>
              <Guy px={guy} size={224} label={`Tu wey, etapa ${NAMES[stage]}`} />
            </div>
            <svg className="ground" viewBox="0 0 154 14" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="0" y="0" width="154" height="14" fill="#9A6535" /><rect x="0" y="0" width="154" height="4" fill={stage === 'enfermo' ? '#8FA36A' : '#5DA93C'} />
              {GROUND.map((p, i) => <rect key={i} x={p.x} y={p.y} width="1" height="1" fill={p.f} />)}
            </svg>
          </div>
          <div className="wey-body">
            <div className="wey-head"><span className="wey-name">Beto · {NAMES[stage]}</span><span className="mono wey-sub">{dead ? `Murió tras ${DEATH_DAYS} días mal` : `Nivel ${level} · Playera: ${playeraName(s)}`}</span></div>
            <div className="xp" aria-label="Progreso de nivel">{Array.from({ length: 20 }, (_, i) => <div key={i} style={{ height: 10, background: i < (avg % 10) * 2 ? '#5BBF62' : '#FFFDF7', border: '1.5px solid #151515' }} />)}</div>
            {dead ? <button className="act newbeto" onClick={doNewBeto}><span className="act-label" style={{ fontSize: 18 }}>Nuevo Beto</span><span className="mono act-hint">empezar de cero</span></button> : <div className="actions">
              {actions.map(([kind, label, hint, bg, ic]) => (
                <button key={kind} className="act" onClick={() => go(kind)} style={{ background: bg, opacity: kind === 'entrenar' && stage === 'enfermo' ? 0.55 : 1 }}>
                  <Px px={IPX[ic]} size={28} /><span className="act-label">{label}</span><span className="mono act-hint">{hint}</span>
                </button>
              ))}
            </div>}
          </div>
        </Win>

        <Win title="comida.exe" color="#C8EFC0" className="w-meal">
          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="chips">{MEAL_TYPES.map((t) => <button key={t} className={`chip ${mealType === t ? 'on' : ''}`} onClick={() => setMealType(t)}>{TYPE_LABEL[t]}</button>)}</div>
            <div className="chips five">{PORTIONS.map((p) => <button key={p} className={`chip ${por === p ? 'on' : ''}`} onClick={() => setPortion(p)}>{PORTION_LABEL[p]}</button>)}</div>
            <div>
              <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span>peso de la comida · {PORTION_SCALE[por]}×</span><span>{preview}</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 3, marginTop: 4 }}>
                {Array.from({ length: 10 }, (_, i) => <div key={i} style={{ height: 10, background: i < Math.round(PORTION_SCALE[por] * 10) ? '#5BBF62' : '#FFFDF7', border: '1.5px solid #151515' }} />)}
              </div>
            </div>
            <button className="act" style={{ background: '#C8EFC0', minHeight: 44, padding: 8 }} disabled={dead} onClick={eat}><span className="act-label" style={{ fontSize: 16 }}>Registrar comida</span></button>
          </div>
        </Win>

        <Win title="strava.exe" color="#FFD2BD" className="w-strava">
          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {!sv.configured ? <span style={{ fontSize: 14 }}>El servidor aún no tiene las claves de Strava.</span> : !sv.linked ? (
              <button className="act" style={{ background: '#FFD2BD', minHeight: 44, padding: 8 }} onClick={connectStrava}><span className="act-label" style={{ fontSize: 16 }}>Conectar Strava</span></button>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ fontWeight: 700 }}>Conectado</span><button className="chip" onClick={syncStrava}>Sincronizar</button></div>
                {[['Esta semana', minNow, '#FC4C02'], ['Semana pasada', minPrev, '#FFC93C']].map(([label, v, c]) => (
                  <div key={label}>
                    <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span>{label}</span><span>{v} min</span></div>
                    <div style={{ height: 10, background: '#FFFDF7', border: '1.5px solid #151515' }}><div style={{ width: `${Math.min(100, (v / minMax) * 100)}%`, height: '100%', background: c }} /></div>
                  </div>
                ))}
                <span className="mono" style={{ fontSize: 11 }}>Cada actividad suma fuerza. Si bajas más de 20% vs la semana pasada, el lunes baja.</span>
              </>
            )}
          </div>
        </Win>

        <Win title="evolucion.exe" color="#D9C8FF" className="w-evo">
          <div className="evo">
            {ORDER.map((key) => (
              <div key={key} className="evo-cell" style={{ border: key === stage ? '2px solid #151515' : '2px solid transparent', background: key === stage ? '#FFE8A3' : 'transparent' }}>
                <Guy px={drawGuy(key, shirtOf(key, key === 'mamado' ? 1 : 0))} size={64} style={{ opacity: key === 'bestia' && stage !== 'bestia' ? 0.25 : 1 }} />
                <span className="evo-name">{NAMES[key]}</span>
              </div>
            ))}
          </div>
        </Win>

        <Win id="stats" title="stats.dat" color="#BDEBD3" className="w-stats">
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {STATDEFS.map(([key, label, col]) => (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16 }}>
                  <span style={{ fontWeight: 600 }}>{label}</span>
                  {key === 'agua' && !dead && <span className="glass-wrap"><button className="glass" onClick={sip} aria-label="Un vaso de agua">+1 vaso</button>{pops.map((id) => <span key={id} className="pop">+1</span>)}</span>}
                  <span className="mono" style={{ fontSize: 13 }}>{r[key]}%</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 3 }}>
                  {Array.from({ length: 10 }, (_, i) => <div key={i} style={{ height: 12, background: i < Math.round(r[key] / 10) ? (r[key] < 20 ? '#D62F2F' : col) : '#FFFDF7', border: '1.5px solid #151515' }} />)}
                </div>
              </div>
            ))}
            <div className="mono" style={{ fontSize: 12, paddingTop: 8, borderTop: '2px dashed #151515' }}>Chatarra esta semana: {s.junk}</div>
          </div>
        </Win>

        <section id="coach" className="note w-coach">
          <span className="px" style={{ fontSize: 13 }}>coach_claude.txt</span>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.35 }}>{COACH[stage]}</p>
        </section>

        <section className="secret w-secret">
          <Guy px={secret} size={56} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="px" style={{ fontSize: 13, color: '#FFC93C' }}>Logro secreto</span>
            <span style={{ fontSize: 15, lineHeight: 1.3 }}>{s.beast ? 'Modo Bestia activado. Brutal.' : '??? Se desbloquea con 14 días de racha perfecta.'}</span>
          </div>
        </section>

        <Win title="posthog.chart" color="#BDE0FE" className="w-chart">
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 24 }}>
              <div><div style={{ fontSize: 30, fontWeight: 700 }}>{wtotal}</div><div style={{ fontSize: 14 }}>eventos esta semana</div></div>
              <div><div style={{ fontSize: 30, fontWeight: 700 }}>{s.streak}</div><div style={{ fontSize: 14 }}>días de racha</div></div>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 96, borderBottom: '2px solid #151515' }}>
              {week.map((d, i) => <div key={i} style={{ flex: 1, height: d.n ? Math.max(6, Math.round((d.n / wmax) * 86)) : 0, background: i === 6 ? '#F54E00' : '#FFC93C', border: d.n ? '2px solid #151515' : 'none', borderBottom: 'none' }} />)}
            </div>
            <div className="mono" style={{ display: 'flex', gap: 8, fontSize: 12 }}>{week.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center' }}>{d.day}</span>)}</div>
          </div>
        </Win>

        <Win id="eventos" title="eventos.log" color="#FFE8A3" className="w-log">
          <div className="mono" style={{ display: 'flex', flexDirection: 'column', fontSize: 12 }}>
            {s.log.slice(0, 6).map((e, i) => (
              <div key={e.ts + e.name + i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 14px', borderBottom: '1px dashed #C9B89C' }}>
                <span style={{ fontWeight: 600, color: EV_COLOR[e.name] || '#151515' }}>{e.name}</span><span>{fmtTime(e.ts, now)}</span>
              </div>
            ))}
            {!s.log.length && <div style={{ padding: '8px 14px' }}>sin eventos todavía. ¡Haz algo, wey!</div>}
          </div>
        </Win>

        <div className="trash"><Px px={IPX.trash} size={48} /><span className="icon-label">Papelera</span></div>
        {s.lost && !dead && <div className="lostnote">Aquí quedó tu playera rota. Ya no hay vuelta atrás.</div>}

        <div className="dock">
          {DESK.map(([key, , dot, target]) => (
            <button key={key} className="dock-i" onClick={() => jump(target)} aria-label={key}><Px px={IPX[key]} size={34} /><span style={{ width: 5, height: 5, background: dot }} /></button>
          ))}
        </div>
      </div></div>
    </div>
  );
}
