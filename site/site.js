/* ==================== COPY BUTTONS ==================== */
const copyStatus = document.querySelector('[data-copy-status]')
for (const block of document.querySelectorAll('[data-copy-block]')) {
  const button = block.querySelector('[data-copy]')
  const label = button?.querySelector('span:last-child')
  const command = block.querySelector('code')
  if (!button || !label || !command) continue
  const defaultLabel = label.textContent
  let reset
  button.addEventListener('click', async () => {
    clearTimeout(reset)
    const clone = command.cloneNode(true)
    clone.querySelectorAll('.cmd-prefix').forEach(el => el.remove())
    const text = (command.dataset.copyText || clone.textContent || '').trim()
    try {
      await navigator.clipboard.writeText(text)
      label.textContent = document.body.dataset.copied || 'Copied'
      if (copyStatus) copyStatus.textContent = label.textContent
      reset = setTimeout(() => {
        label.textContent = defaultLabel
        if (copyStatus) copyStatus.textContent = ''
      }, 1700)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(command)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
      if (copyStatus) copyStatus.textContent = document.body.dataset.copyError || ''
    }
  })
}

/* ==================== HERO INSTALL TABS ==================== */
const heroInstall = document.querySelector('[data-hero-install]')
if (heroInstall) {
  const tabs = heroInstall.querySelectorAll('[data-install-tab]')
  const codeEl = heroInstall.querySelector('[data-install-code]')
  const prefixEl = heroInstall.querySelector('[data-install-prefix]')
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)))
      if (codeEl && tab.dataset.cmd) {
        codeEl.textContent = tab.dataset.cmd
      }
      if (prefixEl) {
        prefixEl.textContent = tab.dataset.prefix || '$'
      }
    })
  })
}

/* ==================== AI-FIRST INSTALL SECTION SWITCHER ==================== */
const installSection = document.querySelector('[data-install-section]')
if (installSection) {
  const modeBtns = installSection.querySelectorAll('[data-install-mode-btn]')
  const modePanels = installSection.querySelectorAll('[data-install-panel]')
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.installModeBtn
      modeBtns.forEach(b => b.setAttribute('aria-selected', String(b === btn)))
      modePanels.forEach(p => {
        p.hidden = p.dataset.installPanel !== target
      })
    })
  })

  const hostBtns = installSection.querySelectorAll('[data-ai-host]')
  const hostNote = installSection.querySelector('[data-ai-host-note]')
  const hostPrompt = installSection.querySelector('[data-ai-host-prompt]')
  hostBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      hostBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      if (hostNote && btn.dataset.note) hostNote.innerHTML = btn.dataset.note
      if (hostPrompt && btn.dataset.prompt) hostPrompt.textContent = btn.dataset.prompt
    })
  })
}

/* ==================== INTERACTIVE PRODUCT THEATER ==================== */
const theater = document.querySelector('[data-theater]')
if (theater) {
  const scenes = Array.from(theater.querySelectorAll('[data-scene]'))
  const tabs = Array.from(theater.querySelectorAll('[data-theater-tab]'))
  const cmdEl = theater.querySelector('[data-theater-cmd]')
  const jsonEl = theater.querySelector('[data-theater-json]')
  const titleEl = theater.querySelector('[data-theater-title]')
  const promptEl = theater.querySelector('[data-theater-prompt]')
  const playBtn = theater.querySelector('[data-theater-play]')
  let idx = 0
  let paused = false
  let timer = null

  function activateScene(nextIdx) {
    idx = (nextIdx + scenes.length) % scenes.length
    scenes.forEach((s, i) => s.classList.toggle('is-active', i === idx))
    tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === idx))
      // Restart progress bar transition cleanly
      if (i === idx) {
        t.classList.remove('restart')
        void t.offsetWidth
      }
    })
    const active = scenes[idx]
    if (cmdEl) cmdEl.textContent = active.dataset.cmd || ''
    if (jsonEl) jsonEl.innerHTML = active.dataset.json || ''
    if (titleEl) titleEl.textContent = active.dataset.title || ''
    if (promptEl) promptEl.textContent = active.dataset.prompt || ''
  }

  function schedule() {
    clearInterval(timer)
    if (!paused && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => activateScene(idx + 1), 6000)
    }
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      activateScene(i)
      schedule()
    })
  })

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      paused = !paused
      theater.classList.toggle('is-paused', paused)
      playBtn.textContent = paused
        ? playBtn.dataset.playLabel || 'Play'
        : playBtn.dataset.pauseLabel || 'Pause'
      schedule()
    })
  }

  activateScene(0)
  schedule()
}

/* ==================== BEFORE / AFTER DRAG COMPARE ==================== */
const compareShell = document.querySelector('[data-compare]')
if (compareShell) {
  const stage = compareShell.querySelector('[data-ba-stage]')
  const range = compareShell.querySelector('[data-ba-range]')
  const modeBtns = compareShell.querySelectorAll('[data-compare-mode]')
  const views = compareShell.querySelectorAll('[data-ba-view]')
  const leftTag = compareShell.querySelector('[data-ba-left]')
  const rightTag = compareShell.querySelector('[data-ba-right]')
  const m1k = compareShell.querySelector('[data-m1-k]')
  const m1v = compareShell.querySelector('[data-m1-v]')
  const m2k = compareShell.querySelector('[data-m2-k]')
  const m2v = compareShell.querySelector('[data-m2-v]')

  function setSplit(pct) {
    const clamped = Math.max(4, Math.min(96, pct))
    if (stage) stage.style.setProperty('--split', `${clamped}%`)
    if (range) range.value = String(Math.round(clamped))
  }

  range?.addEventListener('input', e => setSplit(Number(e.target.value)))

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      const mode = btn.dataset.compareMode
      views.forEach(v => {
        v.hidden = v.dataset.baView !== mode
      })
      if (leftTag) leftTag.textContent = btn.dataset.left || ''
      if (rightTag) rightTag.textContent = btn.dataset.right || ''
      if (m1k) m1k.textContent = btn.dataset.m1k || ''
      if (m1v) m1v.textContent = btn.dataset.m1v || ''
      if (m2k) m2k.textContent = btn.dataset.m2k || ''
      if (m2v) m2v.textContent = btn.dataset.m2v || ''
      setSplit(52)
    })
  })
  setSplit(52)
}

/* ==================== CURSOR SPOTLIGHT ON BENTO CARDS ==================== */
for (const card of document.querySelectorAll('.bento-card')) {
  card.addEventListener('pointermove', e => {
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    card.style.setProperty('--my', `${e.clientY - rect.top}px`)
  })
}

/* ==================== LIVE BROWSER CRS & CHINA OFFSET TOOL ==================== */
const pg = document.querySelector('[data-crs-playground]')
if (pg) {
  const PI = Math.PI
  const X_PI = (PI * 3000.0) / 180.0
  const A = 6378245.0
  const EE = 0.00669342162296594

  const outOfChina = (lon, lat) => lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271
  function tLat(x, y) {
    let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
    r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
    r += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3
    r += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3
    return r
  }
  function tLon(x, y) {
    let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
    r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
    r += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3
    r += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3
    return r
  }
  function wgs2gcj(lon, lat) {
    if (outOfChina(lon, lat)) return [lon, lat]
    let dLat = tLat(lon - 105, lat - 35)
    let dLon = tLon(lon - 105, lat - 35)
    const radLat = (lat / 180) * PI
    let magic = Math.sin(radLat)
    magic = 1 - EE * magic * magic
    const sm = Math.sqrt(magic)
    dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sm)) * PI)
    dLon = (dLon * 180) / ((A / sm) * Math.cos(radLat) * PI)
    return [lon + dLon, lat + dLat]
  }
  function gcj2wgs(lon, lat) {
    if (outOfChina(lon, lat)) return [lon, lat]
    let wLon = lon
    let wLat = lat
    for (let i = 0; i < 15; i++) {
      const [gLon, gLat] = wgs2gcj(wLon, wLat)
      const dLon = gLon - lon
      const dLat = gLat - lat
      wLon -= dLon
      wLat -= dLat
      if (Math.abs(dLon) < 1e-8 && Math.abs(dLat) < 1e-8) break
    }
    return [wLon, wLat]
  }
  function gcj2bd(lon, lat) {
    const z = Math.sqrt(lon * lon + lat * lat) + 0.00002 * Math.sin(lat * X_PI)
    const theta = Math.atan2(lat, lon) + 0.000003 * Math.cos(lon * X_PI)
    return [z * Math.cos(theta) + 0.0065, z * Math.sin(theta) + 0.006]
  }
  function bd2gcj(lon, lat) {
    const x = lon - 0.0065
    const y = lat - 0.006
    const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI)
    const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI)
    return [z * Math.cos(theta), z * Math.sin(theta)]
  }

  function utmEpsg(lon, lat) {
    if (lat > 84) return { code: 'EPSG:3413', label: 'Polar Stereographic North' }
    if (lat < -80) return { code: 'EPSG:3031', label: 'Antarctic Polar Stereographic' }
    let zone = Math.min(60, Math.max(1, Math.floor((lon + 180) / 6) + 1))
    if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) zone = 32
    const north = lat >= 0
    return {
      code: `EPSG:${(north ? 32600 : 32700) + zone}`,
      label: `WGS 84 / UTM ${zone}${north ? 'N' : 'S'}`,
    }
  }

  function recommendRegionalCrs(lon, lat, isZh) {
    // United States (contiguous)
    if (lon >= -125 && lon <= -66.5 && lat >= 24.5 && lat <= 49.5) {
      return {
        code: 'EPSG:5070',
        sub: isZh ? '美国 NAD83 / Conus Albers 等积投影' : 'US NAD83 / Conus Albers (Equal Area)',
      }
    }
    // United Kingdom
    if (lon >= -8.2 && lon <= 1.8 && lat >= 49.8 && lat <= 60.9) {
      return {
        code: 'EPSG:27700',
        sub: isZh ? '英国 OSGB36 / British National Grid' : 'UK OSGB36 / British National Grid',
      }
    }
    // France (metropolitan)
    if (lon >= -5.2 && lon <= 9.6 && lat >= 41.3 && lat <= 51.2) {
      return {
        code: 'EPSG:2154',
        sub: isZh ? '法国 RGF93 / Lambert-93 国家投影' : 'France RGF93 / Lambert-93',
      }
    }
    // Europe (ETRS89 fallback)
    if (lon >= -10 && lon <= 32 && lat >= 35 && lat <= 71) {
      const z = Math.min(36, Math.max(28, Math.floor((lon + 180) / 6) + 1))
      return {
        code: `EPSG:${25800 + z}`,
        sub: isZh ? `欧洲 ETRS89 / UTM ${z}N（等积推荐 EPSG:3035）` : `Europe ETRS89 / UTM ${z}N (Equal Area: EPSG:3035)`,
      }
    }
    // Japan
    if (lon >= 128 && lon <= 146 && lat >= 30 && lat <= 45.8) {
      return {
        code: 'EPSG:6677',
        sub: isZh ? '日本 JGD2011 平面直角坐标系（东京 IX 带）' : 'Japan JGD2011 / Plane Rectangular CS (Tokyo IX)',
      }
    }
    // Australia
    if (lon >= 112 && lon <= 154 && lat >= -44 && lat <= -10) {
      const z = Math.min(56, Math.max(49, Math.floor((lon + 180) / 6) + 1))
      return {
        code: `EPSG:${7800 + z}`,
        sub: isZh ? `澳大利亚 GDA2020 / MGA Zone ${z}` : `Australia GDA2020 / MGA Zone ${z}`,
      }
    }
    // China
    if (lon >= 73.5 && lon <= 136.5 && lat >= 3 && lat <= 54) {
      const z = Math.min(45, Math.max(25, Math.round(lon / 3)))
      const noZ = `EPSG:${4534 + (z - 25)}`
      const withZ = `EPSG:${4513 + (z - 25)}`
      return {
        code: `${noZ} / ${withZ}`,
        sub: isZh
          ? `中国 CGCS2000 3度带 · 中央经线 ${z * 3}°E（无带号 / ${z}带）`
          : `China CGCS2000 3° CM ${z * 3}°E (unzoned / zone ${z})`,
      }
    }
    return {
      code: 'EPSG:6933',
      sub: isZh ? '全球 WGS 84 / EASE-Grid 2.0 等积投影' : 'Global WGS 84 / NSIDC EASE-Grid 2.0 Equal Area',
    }
  }

  function lonLatTo3857(lon, lat) {
    const x = (lon * 20037508.34) / 180
    const clampedLat = Math.max(-85.051129, Math.min(85.051129, lat))
    const y = (Math.log(Math.tan(((90 + clampedLat) * PI) / 360)) / (PI / 180)) * (20037508.34 / 180)
    return [x, y]
  }

  const lonIn = pg.querySelector('[data-pg-lon]')
  const latIn = pg.querySelector('[data-pg-lat]')
  const crsIn = pg.querySelector('[data-pg-crs]')
  const alertEl = pg.querySelector('[data-pg-alert]')
  const utmVal = pg.querySelector('[data-pg-utm]')
  const utmSub = pg.querySelector('[data-pg-utm-sub]')
  const cnVal = pg.querySelector('[data-pg-cn]')
  const cnSub = pg.querySelector('[data-pg-cn-sub]')
  const convKey = pg.querySelector('[data-pg-conv-k]')
  const convVal = pg.querySelector('[data-pg-conv]')
  const convSub = pg.querySelector('[data-pg-conv-sub]')
  const cliEl = pg.querySelector('[data-pg-cli]')
  const presets = pg.querySelectorAll('[data-preset]')
  const isZh = document.documentElement.lang.startsWith('zh')

  function compute() {
    const lon = parseFloat(lonIn.value)
    const lat = parseFloat(latIn.value)
    const srcCrs = crsIn.value
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      return
    }

    let wgs = [lon, lat]
    if (srcCrs === 'GCJ02') wgs = gcj2wgs(lon, lat)
    else if (srcCrs === 'BD09') wgs = gcj2wgs(...bd2gcj(lon, lat))
    const gcj = wgs2gcj(wgs[0], wgs[1])
    const [mx, my] = lonLatTo3857(wgs[0], wgs[1])

    const utm = utmEpsg(wgs[0], wgs[1])
    utmVal.textContent = utm.code
    utmSub.textContent = utm.label

    const regional = recommendRegionalCrs(wgs[0], wgs[1], isZh)
    cnVal.textContent = regional.code
    cnSub.textContent = regional.sub

    if (srcCrs === 'GCJ02' || srcCrs === 'BD09') {
      if (convKey) convKey.textContent = isZh ? '反算 WGS84 坐标' : 'De-Offset WGS84'
      convVal.textContent = `${wgs[0].toFixed(6)}, ${wgs[1].toFixed(6)}`
      convSub.textContent = isZh ? '已消除 ~500m 国内加密偏移（< 1mm 精度）' : 'Removed ~500m China GCJ-02 offset (< 1 mm)'
    } else {
      if (convKey) convKey.textContent = isZh ? 'Web 墨卡托 (EPSG:3857 米)' : 'Web Mercator (EPSG:3857 m)'
      convVal.textContent = `${Math.round(mx).toLocaleString()}, ${Math.round(my).toLocaleString()}`
      convSub.textContent = isZh
        ? `WGS84: ${wgs[0].toFixed(5)}°, ${wgs[1].toFixed(5)}°`
        : `WGS84: ${wgs[0].toFixed(5)}°, ${wgs[1].toFixed(5)}°`
    }

    if (srcCrs === 'EPSG:3857') {
      alertEl.className = 'pg-alert pg-alert-info'
      alertEl.textContent = isZh
        ? `ℹ Web 墨卡托（EPSG:3857）适合地图瓦片展示；需要精准计算面积或距离时，请切换为上方推荐的 ${utm.code} 或 ${regional.code.split(' / ')[0]}。`
        : `ℹ Web Mercator (EPSG:3857) is for map tiles only; use ${utm.code} or ${regional.code.split(' / ')[0]} above for accurate area and distance math.`
    } else if (srcCrs === 'GCJ02' || srcCrs === 'BD09') {
      alertEl.className = 'pg-alert pg-alert-ok'
      alertEl.textContent = isZh
        ? `✓ 已自动完成 ${srcCrs} → WGS84 纠偏。如需面积/缓冲量算，推荐继续投影到 ${utm.code} 或 ${regional.code.split(' / ')[0]}。`
        : `✓ Converted ${srcCrs} → WGS84 cleanly. For metric area or buffer calculations, project to ${utm.code} or ${regional.code.split(' / ')[0]}.`
    } else {
      alertEl.className = 'pg-alert pg-alert-ok'
      alertEl.textContent = isZh
        ? `✓ 坐标有效（${srcCrs}）。需要计算面积、距离或缓冲区时，直接投影到上方推荐的 ${utm.code} 或 ${regional.code.split(' / ')[0]} 即可。`
        : `✓ Valid ${srcCrs} coordinates. Reproject to ${utm.code} or ${regional.code.split(' / ')[0]} above before measuring areas, distances, or buffers.`
    }

    const cliCmd =
      srcCrs === 'GCJ02' || srcCrs === 'BD09'
        ? `gisknife crs convert "${lon.toFixed(5)},${lat.toFixed(5)}" --from ${srcCrs} --to WGS84`
        : `gisknife crs recommend "${lon.toFixed(5)},${lat.toFixed(5)}" --check ${srcCrs}`
    cliEl.textContent = cliCmd
  }

  presets.forEach(btn => {
    btn.addEventListener('click', () => {
      presets.forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      lonIn.value = btn.dataset.lon
      latIn.value = btn.dataset.lat
      crsIn.value = btn.dataset.crs || 'EPSG:4326'
      compute()
    })
  })
  ;[lonIn, latIn, crsIn].forEach(el => el.addEventListener('input', compute))
  compute()
}

/* ==================== CAPABILITIES CATEGORY FILTER ==================== */
const cmdFilter = document.querySelector('[data-cmd-filter]')
if (cmdFilter) {
  const pills = cmdFilter.querySelectorAll('[data-cat-btn]')
  const rows = cmdFilter.querySelectorAll('[data-cat]')
  const countEl = cmdFilter.querySelector('[data-ledger-count]')
  const isZh = document.documentElement.lang.startsWith('zh')
  function applyCat(cat) {
    let shown = 0
    pills.forEach(p => p.setAttribute('aria-pressed', String(p.dataset.catBtn === cat)))
    rows.forEach(row => {
      const visible = cat === 'all' || row.dataset.cat === cat
      row.hidden = !visible
      if (visible) shown += 1
    })
    if (countEl) {
      countEl.textContent = isZh ? `显示 ${shown} / ${rows.length} 项` : `Showing ${shown} of ${rows.length}`
    }
  }
  pills.forEach(pill => {
    pill.addEventListener('click', () => applyCat(pill.dataset.catBtn))
  })
  const initial = cmdFilter.querySelector('[data-cat-btn][aria-pressed="true"]')?.dataset.catBtn
  if (initial) applyCat(initial)
}

/* ==================== SCROLL REVEAL ==================== */
const revealEls = document.querySelectorAll('.reveal')
if ('IntersectionObserver' in window && revealEls.length) {
  const io = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in')
          io.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.08 },
  )
  revealEls.forEach(el => io.observe(el))
} else {
  revealEls.forEach(el => el.classList.add('is-in'))
}
