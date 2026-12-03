import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import * as maplibregl from 'maplibre-gl'
import { AnimatePresence } from 'motion/react'
import { Search, Layers, BarChart3, Moon, Sun, Clapperboard, Navigation, Images, Users, Sparkles, Download, ScanSearch, ArrowLeft } from 'lucide-react'
import { CampusEngine } from './map/engine'
import { DEFAULT_BASEMAP, isBasemap, type BasemapId } from './map/basemaps'
import {
  YEARS, loadYear, loadProfiles, loadStats, loadAnalysis, rasterFrame, centroid, norm, ANALYSIS_OFF,
  type AnalysisIndex, type AnalysisState, type Campus, type CampusFeature, type Cat, type Profile, type Stats, type Year,
} from './data'
import { Intro, Arrival, Loader } from './components/Intro'
import { LayersPanel } from './components/LayersPanel'
import { AnalysisPanel } from './components/AnalysisPanel'
import { TimeMachine } from './components/TimeMachine'
import { BuildingDrawer } from './components/BuildingDrawer'
import { SearchPalette, type SearchHit } from './components/SearchPalette'
import { StatsPanel } from './components/StatsPanel'
import { Hud } from './components/Hud'
import { Film, type FilmCtx } from './components/Film'
import { Assistant } from './components/Assistant'
import { CompareView, CompareBar } from './components/Compare'
import { Directions, endpointFor, type Endpoint } from './components/Directions'
import { Gallery } from './components/Gallery'
import { Team } from './components/Team'
import type { Intent, RouteTarget } from './voice/intents'

/** explore: the calm look-only 2026 map at /today; ready: the full interactive map */
type Phase = 'loading' | 'intro' | 'arrive' | 'explore' | 'ready'

/** /today is a shareable link to the calm 2026 map; every other path opens the full interactive map */
const TODAY_PATH = '/today'
const isTodayPath = () => location.pathname.replace(/\/+$/, '') === TODAY_PATH

/** the campus animation made in Revit, hosted on YouTube */
const REVIT_VIDEO = 'https://youtu.be/rz2ZdWoGuWQ'
const KMZ_FOLDER = 'https://drive.google.com/drive/folders/1GFz3MIcPu88U9KdXqPIvOrJ6eZeIAZCz?usp=sharing'

const BASEMAP_KEY = 'masar.basemap'
const savedBasemap = (): BasemapId => {
  try { const v = localStorage.getItem(BASEMAP_KEY); return isBasemap(v) ? v : DEFAULT_BASEMAP } catch { return DEFAULT_BASEMAP }
}
export interface Selection { feature: CampusFeature; room?: string }
export type { Cam } from './useCam'

export default function App() {
  const mapEl = useRef<HTMLDivElement>(null)
  const engine = useRef<CampusEngine | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const [phase, setPhase] = useState<Phase>('loading')
  const [year, setYear] = useState<Year>(2026)
  const [data, setData] = useState<Partial<Record<Year, Campus>>>({})
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [night, setNight] = useState(false) // light (day) mode by default; the moon button switches to night
  const [hidden, setHidden] = useState<Cat[]>([])
  const [basemap, setBasemap] = useState<BasemapId>(savedBasemap)
  const [analysis, setAnalysis] = useState<AnalysisIndex | null>(null)
  const [ana, setAna] = useState<AnalysisState>(ANALYSIS_OFF)
  const [panel, setPanel] = useState<'layers' | 'stats' | 'analysis' | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [sel, setSel] = useState<Selection | null>(null)
  const [hover, setHover] = useState<{ f: CampusFeature; x: number; y: number } | null>(null)
  const [closeZoom, setCloseZoom] = useState(false)
  const [farZoom, setFarZoom] = useState(false)
  const [eng, setEng] = useState<CampusEngine | null>(null)
  const [touring, setTouring] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [compare, setCompare] = useState<Year | null>(null)
  const [gallery, setGallery] = useState(() => new URLSearchParams(location.search).has('gallery'))
  const [team, setTeam] = useState(() => new URLSearchParams(location.search).has('team'))
  const [narrow, setNarrow] = useState(() => window.innerWidth < 860)
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 860)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const [dir, setDir] = useState<{ from?: Endpoint; to?: Endpoint; notice?: string } | null>(null)
  const dirRef = useRef(dir)
  dirRef.current = dir
  const compareRef = useRef(compare)
  compareRef.current = compare

  // map features come back with arrays stringified, so always resolve to the source feature
  const dataRef = useRef(data)
  dataRef.current = data
  const byId = (id: string) => {
    const y = Number(String(id).split('-')[0]) as Year
    return dataRef.current[y]?.features.find((x) => x.properties.id === id)
  }

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.key, p])), [profiles])
  const profileMapRef = useRef(profileMap)
  profileMapRef.current = profileMap
  const current = data[year]

  // ---------- boot ----------
  useEffect(() => {
    const eng = new CampusEngine(mapEl.current!, {
      onSelect: (f) => {
        if (compareRef.current) return
        const full = f ? byId(f.properties.id) ?? f : null
        if (dirRef.current) {
          if (full) setDir((d) => d && (!d.from ? { ...d, from: endpointFor(full, profileMapRef.current) } : { ...d, to: endpointFor(full, profileMapRef.current) }))
          return
        }
        setSel(full ? { feature: full } : null)
      },
      onHover: (f, x, y) => setHover(f ? { f, x, y } : null),
      onMove: (s) => { setCloseZoom(s.zoom > 15.2); setFarZoom(s.zoom < 14) },
    })
    engine.current = eng
    setEng(eng)
    let cancelled = false
    const skipIntro = new URLSearchParams(location.search).has('skip') || isTodayPath()
    Promise.all([eng.ready().then(() => eng.tilesReady()), loadYear(2026), loadProfiles(), loadStats()]).then(([, fc, pr, st]) => {
      if (cancelled) return
      setProfiles(pr); setStats(st)
      setData((d) => ({ ...d, 2026: fc }))
      eng.setData(fc)
      if (skipIntro) {
        eng.skipIntro(); eng.setNight(false); setPhase(isTodayPath() ? 'explore' : 'ready')
      } else {
        setPhase('intro')
        eng.intro(() => setPhase((p) => (p === 'intro' ? 'arrive' : p))).then(() => {
          window.setTimeout(() => setPhase((p) => (p === 'arrive' ? 'ready' : p)), 2600)
        })
      }
      YEARS.forEach((y) => loadYear(y).then((c) => setData((d) => ({ ...d, [y]: c }))))
      loadAnalysis().then(setAnalysis).catch(() => undefined)
    })
    ;(window as unknown as { masar: CampusEngine }).masar = eng
    return () => { cancelled = true; eng.destroy() }
  }, [])

  const skip = useCallback(() => {
    engine.current?.skipIntro()
    setPhase('ready')
  }, [])

  // ---------- year switching ----------
  const switchYear = useCallback(async (y: Year, slow = false) => {
    setYear(y)
    // swap the imagery first so it loads while the buildings shrink
    engine.current?.setImageryYear(y)
    const fc = await loadYear(y)
    setData((d) => ({ ...d, [y]: fc }))
    await engine.current?.showYear(fc, true, slow)
  }, [])

  useEffect(() => {
    if (!playing) return
    let i = 0
    let stop = false
    engine.current?.overview()
    const run = async () => {
      while (!stop && i < YEARS.length) {
        await switchYear(YEARS[i], true)
        // hold each year on screen before moving to the next one
        await new Promise((r) => setTimeout(r, 3500))
        i++
      }
      if (!stop) setPlaying(false)
    }
    run()
    return () => { stop = true }
  }, [playing, switchYear])

  // ---------- engine sync ----------
  useEffect(() => { engine.current?.setHidden(hidden) }, [hidden])
  useEffect(() => {
    engine.current?.setBasemap(basemap)
    try { localStorage.setItem(BASEMAP_KEY, basemap) } catch { /* private mode: the choice just isn't remembered */ }
  }, [basemap])
  useEffect(() => { if (phase === 'ready' || phase === 'arrive' || phase === 'explore') engine.current?.setNight(night) }, [night, phase])
  // buildings only respond to hover and click on the interactive map
  useEffect(() => { eng?.setBuildingsInteractive(phase === 'ready') }, [eng, phase])
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  useEffect(() => { engine.current?.select(sel?.feature.properties.id ?? null) }, [sel])

  // analysis overlays: off during the intro, the film and the before/after view
  const anaLive = phase === 'ready' && !touring && !compare
  useEffect(() => {
    const l = anaLive ? analysis?.rasters.find((r) => r.id === ana.raster) : undefined
    engine.current?.setRaster(l ? rasterFrame(l, year, ana.season) ?? null : null, ana.opacity)
  }, [analysis, ana.raster, ana.season, ana.opacity, year, anaLive])
  // a governorate-wide raster (aspect) is only readable from far out, so switching it on pulls back to it
  useEffect(() => {
    const l = anaLive ? analysis?.rasters.find((r) => r.id === ana.raster) : undefined
    if (!l?.wide) return
    const [[w, n], , [e, s]] = l.frames[0].coords
    engine.current?.frame([[w, s], [e, n]])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis, ana.raster, anaLive])
  useEffect(() => {
    if (analysis) engine.current?.setVectors(analysis.vectors, anaLive ? ana.vectors : [])
  }, [analysis, ana.vectors, anaLive])

  // ---------- floating labels ----------
  useEffect(() => {
    const eng = engine.current
    markers.current.forEach((m) => m.remove())
    markers.current = []
    if (!eng || !current || phase === 'intro' || phase === 'loading') return
    const seen = new Set<string>()
    for (const f of current.features) {
      const key = f.properties.p
      if (!key || seen.has(key)) continue
      seen.add(key)
      const el = document.createElement('button')
      el.className = 'lbl'
      // explore labels are look-only, so keep them out of the Tab order too
      el.tabIndex = phase === 'ready' ? 0 : -1
      el.textContent = profileMap.get(key)?.name ?? key
      el.onclick = (e) => { e.stopPropagation(); if (phaseRef.current === 'ready') focusFeature(f) }
      markers.current.push(new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat(centroid(f.geometry)).addTo(eng.map))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, phase, profileMap])

  const labelsOn = phase === 'explore'
    ? !farZoom && !hidden.includes('faculty')
    : phase === 'ready' && !touring && !compare && closeZoom && !hidden.includes('faculty')

  // ---------- actions ----------
  const focusFeature = useCallback((f: CampusFeature, room?: string) => {
    setSel({ feature: f, room })
    const c = centroid(f.geometry)
    const mobile = window.innerWidth < 860
    engine.current?.flyTo(c, { zoom: 17.6, pitch: 62, duration: 2000 }).then(() => {
      if (mobile) engine.current?.map.panBy([0, window.innerHeight * 0.22], { duration: 500 })
    })
  }, [])

  const findFeatureFor = useCallback((test: (f: CampusFeature) => boolean): CampusFeature | undefined => {
    for (const y of [year, 2026, 2021, 2016, 2011] as Year[]) {
      const f = data[y]?.features.find(test)
      if (f) return f
    }
  }, [data, year])

  const onSearch = useCallback(async (hit: SearchHit) => {
    setSearchOpen(false)
    if (hit.kind === 'cat') {
      setHidden([]); setPanel('layers')
      return
    }
    const test = (f: CampusFeature) =>
      hit.profile ? f.properties.p === hit.profile || !!f.properties.px?.includes(hit.profile) : norm(f.properties.n) === norm(hit.name)
    let f = data[year]?.features.find(test)
    if (!f) {
      const other = findFeatureFor(test)
      if (other) {
        const y = (Number(other.properties.id.split('-')[0]) as Year)
        await switchYear(y)
        f = other
      }
    }
    if (f) focusFeature(f, hit.room)
  }, [data, year, findFeatureFor, focusFeature, switchYear])

  const endTour = useCallback(() => setTouring(false), [])

  const fc2026 = data[2026]
  const filmCtx = useMemo<FilmCtx | null>(() => (eng && fc2026 && stats ? { engine: eng, fc: fc2026, profiles: profileMap, stats, switchYear, setNight } : null),
    [eng, fc2026, profileMap, stats, switchYear])

  const enterCompare = useCallback(async () => {
    setSel(null); setPanel(null); setPlaying(false); setSearchOpen(false)
    let right = yearRefC.current
    if (right === 2006) { right = 2026; await switchYear(2026) }
    setCompare(right === 2011 ? 2006 : 2011)
    engine.current?.overview()
  }, [switchYear])
  const yearRefC = useRef(year)
  yearRefC.current = year

  const gateEndpoint = useCallback((n = 1) => {
    const g = dataRef.current[2026]?.features.find((f) => f.properties.n === `البوابة ${n}`)
    return g ? endpointFor(g, profileMapRef.current) : undefined
  }, [])
  const openDirections = useCallback(async (to?: Endpoint, from?: Endpoint) => {
    setSel(null); setPanel(null); setCompare(null); setPlaying(false); setSearchOpen(false)
    const notice = yearRefC.current !== 2026 ? 'المسارات تُحسب على خريطة 2026، فانتقلنا إليها.' : undefined
    if (yearRefC.current !== 2026) await switchYear(2026)
    setDir({ from: from ?? gateEndpoint(1), to, notice })
  }, [switchYear, gateEndpoint])

  const startFilm = useCallback(() => {
    setDir(null)
    setCompare(null)
    setSel(null); setPanel(null); setPlaying(false); setSearchOpen(false)
    setTouring(true)
  }, [])

  const openGallery = useCallback(() => {
    setSel(null); setPanel(null); setPlaying(false); setSearchOpen(false); setTouring(false)
    setGallery(true)
  }, [])

  // ---------- /today: the calm 2026 map, switched in place so the address can be copied ----------
  const showToday = useCallback(() => {
    setSel(null); setPanel(null); setPlaying(false); setSearchOpen(false); setTouring(false)
    setCompare(null); setGallery(false); setTeam(false); setHover(null); setNight(false)
    if (engine.current?.isPicking) engine.current.cancelPick()
    setDir(null)
    if (yearRefC.current !== 2026) switchYear(2026)
    setPhase('explore')
  }, [switchYear])

  const openToday = useCallback((e: MouseEvent) => {
    // let ctrl/cmd/middle click open the link in a new tab as usual
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    history.pushState(null, '', TODAY_PATH)
    showToday()
  }, [showToday])

  const leaveToday = useCallback((e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    history.pushState(null, '', '/')
    setPhase('ready')
  }, [])

  // browser back and forward move between the two views without reloading
  useEffect(() => {
    const h = () => {
      const p = phaseRef.current
      if (p !== 'explore' && p !== 'ready') return
      if (isTodayPath()) showToday()
      else setPhase('ready')
    }
    addEventListener('popstate', h)
    return () => removeEventListener('popstate', h)
  }, [showToday])

  const openTeam = useCallback(() => {
    setSel(null); setPanel(null); setPlaying(false); setSearchOpen(false); setTouring(false)
    setTeam(true)
  }, [])

  const onIntent = useCallback((i: Intent) => {
    switch (i.kind) {
      case 'goto':
        if (i.profile) onSearch({ kind: i.room ? 'room' : 'profile', name: i.room ?? i.profile, profile: i.profile, room: i.room })
        else if (i.place) onSearch({ kind: 'place', name: i.place })
        break
      case 'year': setSel(null); engine.current?.overview(); switchYear(i.year); break
      case 'night': setNight(true); break
      case 'day': setNight(false); break
      case 'overview': setSel(null); engine.current?.overview(); break
      case 'tour': window.setTimeout(startFilm, 1600); break
      case 'route': {
        const fc = dataRef.current[2026]
        if (!fc) break
        const resolve = (t?: RouteTarget) => {
          if (!t) return undefined
          const f = fc.features.find((x) => (t.profile ? x.properties.p === t.profile || !!x.properties.px?.includes(t.profile) : x.properties.n === t.place))
          if (!f) return undefined
          const pr = t.profile ? profileMapRef.current.get(t.profile) : undefined
          const fl = t.room ? pr?.floors.find((x) => x.rooms.includes(t.room!)) : undefined
          const ep = endpointFor(f, profileMapRef.current, t.room && fl ? { name: t.room, floor: fl.floor } : undefined)
          return t.profile && pr && f.properties.p !== t.profile && !t.room ? { ...ep, label: pr.name } : ep
        }
        openDirections(resolve(i.to), resolve(i.from))
        break
      }
    }
  }, [onSearch, switchYear, startFilm, openDirections])

  // keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'ready') return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen((o) => !o) }
      if (e.key === '/' && !searchOpen && (e.target as HTMLElement).tagName !== 'INPUT') { e.preventDefault(); setSearchOpen(true) }
      if (e.key === 'Escape') { setSearchOpen(false); setSel(null); setTouring(false); setCompare(null); if (!engine.current?.isPicking) setDir(null); else engine.current.cancelPick() }
      if (e.key.toLowerCase() === 'm' && (e.target as HTMLElement).tagName !== 'INPUT' && !touring) {
        document.querySelector<HTMLButtonElement>('.orb')?.click()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [searchOpen, touring])

  const ready = phase === 'ready' && !touring && !gallery && !team
  const hoverName = hover && (hover.f.properties.p ? profileMap.get(hover.f.properties.p as string)?.name : (hover.f.properties.n as string | undefined))

  return (
    <div className={`app ${phase === 'explore' ? 'explore' : ''}`}>
      <div className="stars" />
      <div className={`map-wrap ${labelsOn ? '' : 'lbls-off'}`}><div id="map" ref={mapEl} /></div>
      <div className="vignette" />

      {phase === 'loading' && <Loader />}
      {phase === 'intro' && <Intro engine={eng} onSkip={skip} />}
      {phase === 'arrive' && <Arrival stats={stats} onSkip={skip} />}

      <header className={`topbar chrome ${ready || phase === 'explore' ? '' : 'hidden'}`}>
        {/* on /today the brand leads back to the full map */}
        <a className="brand glass" href="/" onClick={leaveToday} title={phase === 'explore' ? 'الرجوع إلى الخريطة الكاملة' : undefined}
          tabIndex={phase === 'explore' ? 0 : -1}>
          <img src="/logo.png" alt="" />
          <div>
            <div className="t1">MASAR</div>
            <div className="t2">التوأم الرقمي لجامعة سوهاج الجديدة</div>
          </div>
        </a>
        {/* its own pill, apart from the tools: opens /today, and on /today leads back to the main app */}
        {phase === 'explore' ? (
          // /today may be the first page a visitor sees, so say what the full app holds rather than "back"
          <a key="full" className="map-switch full" href="/" onClick={leaveToday} title="افتح التطبيق الكامل لمسار">
            <span className="ms-txt">
              <span className="ms-t">افتح التطبيق الكامل</span>
              <span className="ms-s">بحث، اتجاهات، آلة الزمن، معرض وتحليلات</span>
            </span>
            <ArrowLeft size={18} />
          </a>
        ) : (
          <a key="today" className="map-switch" href={TODAY_PATH} onClick={openToday} title="الخريطة التفاعلية: خريطة 2026 الهادئة على رابط خاص يمكن نسخه">
            <Sparkles size={18} /><span className="lbl-t">الخريطة التفاعلية</span>
          </a>
        )}
        <div className="spacer" />
        <button className="search-btn glass" onClick={() => setSearchOpen(true)} inert={phase === 'explore'}>
          <Search size={18} />
          <span className="lbl-t">ابحث عن كلية، معمل، قاعة…</span>
          <span className="kbd">⌘K</span>
        </button>
        <div className="tools glass" inert={phase === 'explore'}>
          <button className={`tool ${dir ? 'on' : ''}`} onClick={() => (dir ? setDir(null) : openDirections())} title="أقصر طريق بين نقطتين">
            <Navigation size={17} /><span className="lbl-t">اتجاهات</span>
          </button>
          <button className="tool gallery-btn" onClick={openGallery} title="معرض الخرائط: أطلس سينمائي لخرائط الحرم">
            <Images size={17} /><span className="lbl-t">المعرض</span>
          </button>
          <button className="tool team-btn" onClick={openTeam} title="فريق العمل: صُنّاع مسار">
            <Users size={17} /><span className="lbl-t">فريق العمل</span>
          </button>
          <button className="tool film-btn" onClick={startFilm} title="الفيلم: جولة سينمائية بالموسيقى والترجمة">
            <Clapperboard size={17} /><span className="lbl-t">شاهد الفيلم</span>
          </button>
          <a className="tool yt-btn" href={REVIT_VIDEO} target="_blank" rel="noopener noreferrer" title="فيديو الأنيميشن المصمم على Revit (يفتح في يوتيوب)">
            <svg className="yt-logo" viewBox="0 0 28 20" width={22} height={16} aria-hidden="true">
              <rect width="28" height="20" rx="5" fill="#ff0033" />
              <path d="M11.2 5.6v8.8l7.6-4.4z" fill="#fff" />
            </svg>
            <span className="lbl-t">فيديو Revit</span>
          </a>
          <a className="tool" href={KMZ_FOLDER} target="_blank" rel="noopener noreferrer" title="تحميل ملفات KMZ المصدرية (Google Drive)" aria-label="تحميل ملفات KMZ المصدرية">
            <Download size={17} />
          </a>
          <button className={`tool ${panel === 'stats' ? 'on' : ''}`} onClick={() => { setPanel((p) => (p === 'stats' ? null : 'stats')); setSel(null) }} title="الأرقام">
            <BarChart3 size={17} /><span className="lbl-t">الأرقام</span>
          </button>
          <button className={`tool ${panel === 'layers' ? 'on' : ''}`} onClick={() => setPanel((p) => (p === 'layers' ? null : 'layers'))} title="الطبقات">
            <Layers size={17} /><span className="lbl-t">الطبقات</span>
          </button>
          <button className={`tool ${panel === 'analysis' ? 'on' : ''}`} onClick={() => setPanel((p) => (p === 'analysis' ? null : 'analysis'))} title="التحليلات المكانية: NDVI و SAVI والحرارة والشبكات حسب السنة">
            <ScanSearch size={17} /><span className="lbl-t">التحليلات</span>
          </button>
          <button className="tool" onClick={() => setNight((n) => !n)} title={night ? 'وضع النهار' : 'وضع الليل'}>
            {night ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      {ready && panel === 'layers' && current && (
        <LayersPanel fc={current} hidden={hidden} setHidden={setHidden} onClose={() => setPanel(null)} basemap={basemap} setBasemap={setBasemap} />
      )}
      {ready && panel === 'analysis' && analysis && (
        <AnalysisPanel index={analysis} state={ana} setState={setAna} year={year} onClose={() => setPanel(null)}
          onYear={(y) => { setPlaying(false); if (y !== year) switchYear(y) }} />
      )}
      {ready && panel === 'stats' && stats && !sel && <StatsPanel stats={stats} year={year} onClose={() => setPanel(null)} />}

      {ready && dir && eng && data[2026] && (
        <Directions engine={eng} fc={data[2026]!} profiles={profileMap} from={dir.from} to={dir.to} notice={dir.notice}
          setFrom={(e) => setDir((d) => d && { ...d, from: e, notice: undefined })}
          setTo={(e) => setDir((d) => d && { ...d, to: e, notice: undefined })}
          onClose={() => setDir(null)} />
      )}

      {ready && sel && !dir && (
        <BuildingDrawer
          key={sel.feature.properties.id}
          sel={sel}
          year={year}
          data={data}
          profiles={profileMap}
          onClose={() => setSel(null)}
          onOrbit={() => {
            const e = engine.current!
            if (e.orbiting) e.stopOrbit()
            else e.orbit(centroid(sel.feature.geometry), 10)
          }}
          onProfile={(key) => onSearch({ kind: 'profile', name: key, profile: key })}
          onDirections={() => {
            const f = sel.feature
            const pr = f.properties.p ? profileMap.get(f.properties.p) : undefined
            const fl = sel.room ? pr?.floors.find((x) => x.rooms.includes(sel.room!)) : undefined
            openDirections(endpointFor(f, profileMap, sel.room && fl ? { name: sel.room, floor: fl.floor } : undefined))
          }}
        />
      )}

      {ready && !compare && hover && hoverName && hover.f.properties.id !== sel?.feature.properties.id && (
        <div className="tooltip" style={{ left: hover.x, top: hover.y }}>{hoverName}</div>
      )}

      {ready && compare && eng && (
        <>
          <CompareView main={eng} left={compare} right={year} night={night} hidden={hidden} basemap={basemap} />
          <CompareBar left={compare} right={year} stats={stats} onLeft={setCompare}
            onRight={(y) => switchYear(y)} onExit={() => setCompare(null)} />
        </>
      )}

      <TimeMachine
        onCompare={enterCompare}
        className={`chrome ${ready && !compare ? '' : 'hidden'}`}
        inert={!(ready && !compare)}
        year={year}
        stats={stats}
        playing={playing}
        onPlay={() => setPlaying((p) => !p)}
        onYear={(y) => { setPlaying(false); switchYear(y) }}
        showImageryDate={basemap === 'sat' || basemap === 'hybrid'}
      />

      {(ready || phase === 'explore') && <Hud engine={eng} compact={phase === 'explore'} />}

      {phase === 'ready' && touring && filmCtx && <Film ctx={filmCtx} onEnd={endTour} />}

      {ready && (
        <Assistant hidden={!!compare || (narrow && (!!panel || !!sel || !!dir))} onIntent={onIntent} ctx={{ profiles, data, stats, year }} />
      )}

      <AnimatePresence>
        {phase === 'ready' && gallery && <Gallery onClose={() => setGallery(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {phase === 'ready' && team && <Team onClose={() => setTeam(false)} />}
      </AnimatePresence>

      {phase === 'ready' && searchOpen && (
        <SearchPalette profiles={profiles} data={data} year={year} onPick={onSearch} onClose={() => setSearchOpen(false)} />
      )}
    </div>
  )
}
