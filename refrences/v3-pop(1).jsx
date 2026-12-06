// v3-pop.jsx — V3 "Pop" — playful, chunky, candy colors

const V3 = {
  bg: '#f4f1ea', card: '#ffffff', ink: '#1a1f2e', mute: '#6b7088',
  // rebalanced palette — teal is primary, orange/yellow support, pink retired to small accent
  pink: '#ff6b8a', yellow: '#f7c948', teal: '#14b8a6', purple: '#6366f1', orange: '#f97849',
  primary: '#14b8a6', primaryInk: '#083a35',
  sans: '"Nunito", "SF Pro Rounded", -apple-system, system-ui, sans-serif',
};

const v3Pill = { border: 'none', borderRadius: 999, padding: '14px 24px', fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: V3.sans };
const v3Ghost = { width: 40, height: 40, borderRadius: 20, border: 'none', background: '#fff', boxShadow: '0 2px 0 rgba(26,23,48,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };

function V3Shell({ children, bg = V3.bg }) {
  return <div style={{ width: '100%', height: '100%', background: bg, color: V3.ink, fontFamily: V3.sans, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{children}</div>;
}
const V3Back = () => <svg width="10" height="16" viewBox="0 0 10 16"><path d="M8 2L2 8l6 6" stroke={V3.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>;

function V3Home() {
  return <V3Shell>
    <div style={{ padding: '54px 20px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: V3.ink, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr' }}>
          <div style={{ background: V3.primary }}/><div style={{ background: V3.yellow }}/>
          <div style={{ background: V3.orange }}/><div style={{ background: V3.purple }}/>
        </div>
        <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.5 }}>Puzzly</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: V3.yellow, padding: '8px 12px', borderRadius: 999, boxShadow: '0 2px 0 rgba(26,23,48,0.15)' }}>
        <span style={{ fontSize: 14 }}>🔥</span><span style={{ fontSize: 14, fontWeight: 900 }}>12</span>
      </div>
    </div>

    {/* Hero cluster */}
    <div style={{ padding: '10px 20px 0' }}>
      <div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.0, letterSpacing: -1 }}>
        Solve. Smile.<br/><span style={{ color: V3.primary }}>Repeat.</span>
      </div>
      <div style={{ fontSize: 14, color: V3.mute, marginTop: 8, fontWeight: 600 }}>3 puzzles a day keeps the rust away</div>
    </div>

    {/* Daily card — chunky, rotated */}
    <div style={{ padding: '18px 20px 10px' }}>
      <div style={{ background: V3.primary, borderRadius: 22, padding: 16, color: '#fff', boxShadow: '0 4px 0 rgba(26,23,48,0.25)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }}/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, position: 'relative' }}>
          <div style={{ transform: 'rotate(-4deg)', filter: 'drop-shadow(0 4px 0 rgba(26,23,48,0.25))' }}>
            <ChessBoard fen="r2q1rk1/pp2bppp/2n1pn2/2ppN3/3P4/2P1P3/PP1NBPPP/R1BQ1RK1 w - - 0 1" theme="candy" size={110} showCoords={false} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 10, letterSpacing: 2, fontWeight: 800, opacity: 0.75 }}>★ DAILY</div>
            <div style={{ fontSize: 22, fontWeight: 900, marginTop: 3, lineHeight: 1.05 }}>Today's mate-in-3</div>
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6, fontWeight: 600 }}>+50 XP bonus</div>
            <button style={{ ...v3Pill, background: V3.yellow, color: V3.ink, padding: '10px 18px', fontSize: 13, marginTop: 10, boxShadow: '0 3px 0 rgba(26,23,48,0.25)' }}>Play →</button>
          </div>
        </div>
      </div>
    </div>

    {/* Bucket grid */}
    <div style={{ padding: '16px 20px 6px', fontSize: 17, fontWeight: 900 }}>Pick your level</div>
    <div style={{ padding: '0 20px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {[{n:'Beginner',e:'🐣',r:'800–1200',c:V3.yellow},{n:'Intermediate',e:'🚀',r:'1200–1600',c:V3.primary,sel:true},
        {n:'Advanced',e:'🔥',r:'1600–2000',c:V3.orange},{n:'Expert',e:'💎',r:'2000+',c:V3.purple}].map((b,i)=>(
        <div key={i} style={{ background: b.sel ? b.c : V3.card, borderRadius: 18, padding: '14px 14px 16px', color: b.sel ? '#fff' : V3.ink, boxShadow: `0 3px 0 ${b.sel ? 'rgba(26,23,48,0.25)' : 'rgba(26,23,48,0.1)'}`, border: b.sel ? 'none' : `2px solid ${b.c}40` }}>
          <div style={{ fontSize: 24 }}>{b.e}</div>
          <div style={{ fontSize: 15, fontWeight: 900, marginTop: 4 }}>{b.n}</div>
          <div style={{ fontSize: 12, fontWeight: 700, opacity: b.sel ? 0.85 : 0.6, marginTop: 2 }}>{b.r}</div>
        </div>
      ))}
    </div>

    <div style={{ flex: 1 }} />

    {/* Banner ad slot, playful */}
    <div style={{ margin: '0 20px 14px', padding: 12, borderRadius: 16, background: V3.card, display: 'flex', alignItems: 'center', gap: 10, border: `2px dashed ${V3.yellow}` }}>
      <div style={{ width: 40, height: 40, borderRadius: 10, background: 'linear-gradient(135deg, #ff5b9a, #ffd23d)' }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 9, letterSpacing: 1.5, fontWeight: 800, color: V3.mute }}>✦ SPONSORED</div>
        <div style={{ fontSize: 13, fontWeight: 800 }}>Banner ad placement (320×50)</div>
      </div>
      <button style={{ background: V3.ink, color: '#fff', border: 'none', borderRadius: 999, padding: '8px 14px', fontSize: 12, fontWeight: 800 }}>GO</button>
    </div>
  </V3Shell>;
}

function V3Play() {
  return <V3Shell bg={'#fff'}>
    <div style={{ padding: '54px 16px 10px', display: 'flex', alignItems: 'center', gap: 10 }}>
      <button style={v3Ghost}><V3Back/></button>
      <div style={{ flex: 1, textAlign: 'center' }}>
        <div style={{ fontSize: 11, letterSpacing: 1.5, color: V3.mute, fontWeight: 800 }}>INTERMEDIATE</div>
        <div style={{ fontSize: 22, fontWeight: 900, marginTop: 1 }}>Puzzle 4 of 10</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: V3.yellow, padding: '7px 11px', borderRadius: 999, boxShadow: '0 2px 0 rgba(26,23,48,0.15)' }}>
        <span style={{ fontSize: 12 }}>🔥</span><span style={{ fontSize: 13, fontWeight: 900 }}>12</span>
      </div>
    </div>

    {/* Chunky progress bar */}
    <div style={{ padding: '6px 16px 12px', display: 'flex', gap: 4 }}>
      {[1,1,1,0,0,0,0,0,0,0].map((v,i)=>(
        <div key={i} style={{ height: 8, flex: 1, borderRadius: 4, background: v ? V3.teal : '#efedf4', boxShadow: v ? '0 1.5px 0 rgba(26,23,48,0.15)' : 'none' }} />
      ))}
    </div>

    {/* Timer pill + to move */}
    <div style={{ padding: '0 16px 10px', display: 'flex', justifyContent: 'center', gap: 8 }}>
      <div style={{ background: '#fff5ea', border: `2px solid ${V3.ink}10`, padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 800 }}>
        ⏱ <span style={{ fontVariantNumeric: 'tabular-nums', marginLeft: 4 }}>0:24</span>
      </div>
      <div style={{ background: V3.ink, color: '#fff', padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 800 }}>
        ♔ White to move
      </div>
    </div>

    <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 14px' }}>
      <ChessBoard fen="2r2rk1/pp2bppp/2n1pn2/q2p4/3P4/P1N1PN1P/1PQ1BPP1/R1B2RK1 w - - 0 1"
        theme="candy" size={340} selected={[5,2]} legalSquares={[[3,3],[3,1],[4,4]]} lastMove={[[4,0],[3,0]]} />
    </div>

    <div style={{ flex: 1 }} />

    {/* Chunky action pills */}
    <div style={{ padding: '8px 16px 24px', display: 'flex', gap: 10 }}>
      <button style={{ flex: 1, background: V3.yellow, border: 'none', borderRadius: 16, padding: '14px', boxShadow: '0 3px 0 rgba(26,23,48,0.2)', cursor: 'pointer', fontFamily: V3.sans, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, position: 'relative' }}>
        <div style={{ position: 'absolute', top: -6, right: -6, background: V3.ink, color: '#fff', fontSize: 9, fontWeight: 900, padding: '3px 7px', borderRadius: 999, letterSpacing: 0.5 }}>▶ AD</div>
        <span style={{ fontSize: 22 }}>💡</span>
        <span style={{ fontSize: 12, fontWeight: 900 }}>Hint</span>
      </button>
      <button style={{ flex: 1, background: V3.orange, color: '#fff', border: 'none', borderRadius: 16, padding: '14px', boxShadow: '0 3px 0 rgba(26,23,48,0.2)', cursor: 'pointer', fontFamily: V3.sans, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, position: 'relative' }}>
        <div style={{ position: 'absolute', top: -6, right: -6, background: V3.ink, color: '#fff', fontSize: 9, fontWeight: 900, padding: '3px 7px', borderRadius: 999, letterSpacing: 0.5 }}>▶ AD</div>
        <span style={{ fontSize: 22 }}>⏭</span>
        <span style={{ fontSize: 12, fontWeight: 900 }}>Skip</span>
      </button>
      <button style={{ flex: 1, background: '#fff', border: `2px solid ${V3.ink}20`, borderRadius: 16, padding: '14px', boxShadow: '0 3px 0 rgba(26,23,48,0.1)', cursor: 'pointer', fontFamily: V3.sans, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <span style={{ fontSize: 22 }}>🏳</span>
        <span style={{ fontSize: 12, fontWeight: 900 }}>Solve</span>
      </button>
    </div>
  </V3Shell>;
}

function V3Correct() {
  return <V3Shell bg={V3.primary}>
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 30px 10px', textAlign: 'center', color: '#fff' }}>
      <div style={{ fontSize: 56, marginBottom: 10 }}>🎉</div>
      <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1 }}>Nailed it!</div>
      <div style={{ fontSize: 15, fontWeight: 700, opacity: 0.9, marginTop: 8 }}>Clean mate in three</div>

      {/* confetti-ish accents */}
      <div style={{ position: 'absolute', top: 100, left: 30, width: 12, height: 12, background: V3.yellow, borderRadius: 3, transform: 'rotate(20deg)' }}/>
      <div style={{ position: 'absolute', top: 140, right: 40, width: 10, height: 10, background: V3.orange, borderRadius: '50%' }}/>
      <div style={{ position: 'absolute', top: 200, left: 50, width: 14, height: 6, background: V3.purple, borderRadius: 3, transform: 'rotate(-30deg)' }}/>
      <div style={{ position: 'absolute', top: 80, right: 60, width: 8, height: 8, background: V3.orange, borderRadius: '50%' }}/>

      {/* XP bar */}
      <div style={{ marginTop: 32, width: '100%', background: 'rgba(255,255,255,0.2)', borderRadius: 999, padding: 3, position: 'relative' }}>
        <div style={{ height: 14, width: '72%', background: V3.yellow, borderRadius: 999, boxShadow: 'inset 0 -3px 0 rgba(26,23,48,0.15)' }} />
      </div>
      <div style={{ fontSize: 12, fontWeight: 800, marginTop: 6, opacity: 0.9 }}>+12 XP · 1,480 → 1,492</div>

      <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
        {[{l:'Time',v:'0:23'},{l:'Streak',v:'13'},{l:'Best',v:'24'}].map((m,i)=>(
          <div key={i} style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 14, padding: '10px 14px', minWidth: 72 }}>
            <div style={{ fontSize: 10, letterSpacing: 1.2, fontWeight: 800, opacity: 0.8 }}>{m.l.toUpperCase()}</div>
            <div style={{ fontSize: 20, fontWeight: 900, marginTop: 2 }}>{m.v}</div>
          </div>
        ))}
      </div>
    </div>
    <div style={{ padding: '16px 20px 28px', background: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
      <button style={{ ...v3Pill, background: V3.ink, color: '#fff', width: '100%', boxShadow: '0 3px 0 rgba(26,23,48,0.2)' }}>Next puzzle →</button>
      <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, color: V3.mute, padding: '10px 0 0' }}>Review solution</div>
    </div>
  </V3Shell>;
}

function V3Rewarded() {
  return <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', inset: 0, filter: 'blur(10px) brightness(0.8)' }}><V3Play/></div>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(26,23,48,0.55)' }} />
    <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20, background: '#fff', borderRadius: 28, padding: '22px 22px 18px', fontFamily: V3.sans, boxShadow: '0 12px 0 rgba(26,23,48,0.15)' }}>
      <div style={{ width: 50, height: 5, background: '#efedf4', borderRadius: 3, margin: '0 auto 18px' }} />
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: 54 }}>💡</div>
        <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.5, marginTop: 4 }}>Stuck? Grab a hint!</div>
        <div style={{ fontSize: 13, color: V3.mute, fontWeight: 700, marginTop: 6 }}>Watch a short video to reveal the first move</div>
      </div>
      <button style={{ width: '100%', background: V3.orange, color: '#fff', border: 'none', borderRadius: 16, padding: 15, fontSize: 15, fontWeight: 900, fontFamily: V3.sans, boxShadow: '0 4px 0 rgba(26,23,48,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
        <span>▶</span> Watch 15s ad
      </button>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <button style={{ flex: 1, background: V3.yellow, color: V3.ink, border: 'none', borderRadius: 16, padding: 13, fontSize: 13, fontWeight: 900, cursor: 'pointer' }}>Use 1 gem 💎</button>
        <button style={{ flex: 1, background: '#fff', color: V3.ink, border: `2px solid ${V3.ink}15`, borderRadius: 16, padding: 13, fontSize: 13, fontWeight: 900, cursor: 'pointer' }}>No thanks</button>
      </div>
      <div style={{ textAlign: 'center', fontSize: 11, color: V3.mute, fontWeight: 700, marginTop: 14 }}>
        ⭐ Go Pro for unlimited hints →
      </div>
    </div>
  </div>;
}

Object.assign(window, { V3Home, V3Play, V3Correct, V3Rewarded });
