/* Extracted: dashboard module */
function setPeriodMode(mode) {
            appState.periodMode = mode;
            appState.selectedMonth = null;
            appState.selectedWeekRange = null;
            if (mode === 'months') appState.selectedYear = new Date().getFullYear();
            updateDashboardPeriodView();
        }

function changeSelectedYear(delta) {
            appState.selectedYear += delta;
            appState.selectedMonth = null;
            appState.selectedWeekRange = null;
            updateDashboardPeriodView();
        }

function resetDrilldown() {
            if (appState.selectedWeekRange && appState.periodMode === 'months' && appState.selectedMonth !== null) {
                appState.selectedWeekRange = null;
            } else {
                appState.selectedWeekRange = null;
                appState.selectedMonth = null;
            }
            updateDashboardPeriodView();
        }

function updatePeriodButtonsUI() {
            const modes = [
                { id: 'btnPeriodCurrentWeek', mode: 'currentWeek' },
                { id: 'btnPeriodLast4Weeks', mode: 'last4Weeks' },
                { id: 'btnPeriodMonths', mode: 'months' }
            ];

            modes.forEach(item => {
                const btn = document.getElementById(item.id);
                if (!btn) return;
                if (appState.periodMode === item.mode) {
                    btn.className = 'px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-indigo-600 text-white transition shadow';
                } else {
                    btn.className = 'px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-900 text-slate-400 hover:text-white transition';
                }
            });

            const yearGroup = document.getElementById('yearSelectorGroup');
            const yearDisplay = document.getElementById('selectedYearDisplay');
            if (appState.periodMode === 'months') {
                yearGroup.classList.remove('hidden');
                yearDisplay.textContent = appState.selectedYear;
            } else {
                yearGroup.classList.add('hidden');
            }

            const drillBanner = document.getElementById('drilldownBanner');
            const drillLabel = document.getElementById('drilldownLabel');
            const monthNamesFull = ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'];

            if (appState.selectedWeekRange) {
                drillBanner.classList.remove('hidden');
                drillLabel.textContent = appState.selectedWeekRange.label;
            } else if (appState.periodMode === 'months' && appState.selectedMonth !== null) {
                drillBanner.classList.remove('hidden');
                drillLabel.textContent = `${monthNamesFull[appState.selectedMonth]} ${appState.selectedYear}`;
            } else {
                drillBanner.classList.add('hidden');
            }
        }

function updateDashboardPeriodView() {
            updatePeriodButtonsUI();

            const now = new Date();
            let filterStart, filterEnd, periodLabel;
            let buckets = [];
            let chartTitle = '';
            let isClickable = false;

            const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
            const monthNamesFull = ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'];
            const dayNames = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];

            if (appState.selectedWeekRange) {
                filterStart = new Date(appState.selectedWeekRange.start);
                filterEnd = new Date(appState.selectedWeekRange.end);
                periodLabel = appState.selectedWeekRange.label;
                chartTitle = `Aktivitetstid per dag – ${periodLabel} (min)`;
                isClickable = false;

                for (let i = 0; i < 7; i++) {
                    const dStart = new Date(filterStart);
                    dStart.setDate(filterStart.getDate() + i);
                    dStart.setHours(0, 0, 0, 0);
                    const dEnd = new Date(dStart);
                    dEnd.setHours(23, 59, 59, 999);
                    buckets.push({ label: `${dayNames[i]} ${dStart.getDate()}/${dStart.getMonth() + 1}`, start: dStart, end: dEnd, type: 'day' });
                }
            } else if (appState.periodMode === 'currentWeek') {
                filterStart = getStartOfWeek(now);
                filterEnd = getEndOfWeek(filterStart);
                const weekNum = getISOWeekNumber(filterStart);
                periodLabel = `Innevarande vecka (v.${weekNum})`;
                chartTitle = `Aktivitetstid per dag – v.${weekNum} (min)`;
                isClickable = false;

                for (let i = 0; i < 7; i++) {
                    const dStart = new Date(filterStart);
                    dStart.setDate(filterStart.getDate() + i);
                    dStart.setHours(0, 0, 0, 0);
                    const dEnd = new Date(dStart);
                    dEnd.setHours(23, 59, 59, 999);
                    buckets.push({ label: `${dayNames[i]} ${dStart.getDate()}/${dStart.getMonth() + 1}`, start: dStart, end: dEnd, type: 'day' });
                }
            } else if (appState.periodMode === 'last4Weeks') {
                const currentWeekStart = getStartOfWeek(now);
                filterStart = new Date(currentWeekStart);
                filterStart.setDate(currentWeekStart.getDate() - 21);
                filterEnd = getEndOfWeek(currentWeekStart);
                periodLabel = 'Senaste 4 veckorna';
                chartTitle = 'Aktivitetstid per vecka – Senaste 4 veckorna (min)';
                isClickable = true;

                for (let w = 0; w < 4; w++) {
                    const wStart = new Date(filterStart);
                    wStart.setDate(filterStart.getDate() + w * 7);
                    const wEnd = getEndOfWeek(wStart);
                    const wNum = getISOWeekNumber(wStart);
                    buckets.push({
                        label: `v.${wNum} (${wStart.getDate()}/${wStart.getMonth() + 1})`,
                        start: wStart,
                        end: wEnd,
                        type: 'week',
                        detailLabel: `Vecka ${wNum} (${toLocalDateString(wStart)} – ${toLocalDateString(wEnd)})`
                    });
                }
            } else if (appState.periodMode === 'months') {
                const year = appState.selectedYear;
                if (appState.selectedMonth !== null) {
                    const m = appState.selectedMonth;
                    filterStart = new Date(year, m, 1, 0, 0, 0, 0);
                    filterEnd = new Date(year, m + 1, 0, 23, 59, 59, 999);
                    periodLabel = `${monthNamesFull[m]} ${year}`;
                    chartTitle = `Aktivitetstid per vecka – ${periodLabel} (min)`;
                    isClickable = true;

                    let cursor = getStartOfWeek(filterStart);
                    while (cursor <= filterEnd) {
                        const wStart = new Date(cursor);
                        const wEnd = getEndOfWeek(wStart);
                        const wNum = getISOWeekNumber(wStart);
                        const clampedStart = wStart < filterStart ? new Date(filterStart) : wStart;
                        const clampedEnd = wEnd > filterEnd ? new Date(filterEnd) : wEnd;

                        buckets.push({
                            label: `v.${wNum} (${clampedStart.getDate()}-${clampedEnd.getDate()}/${m + 1})`,
                            start: clampedStart,
                            end: clampedEnd,
                            type: 'week',
                            detailLabel: `Vecka ${wNum}, ${monthNamesFull[m]} ${year}`
                        });
                        cursor.setDate(cursor.getDate() + 7);
                    }
                } else {
                    filterStart = new Date(year, 0, 1, 0, 0, 0, 0);
                    filterEnd = new Date(year, 11, 31, 23, 59, 59, 999);
                    periodLabel = `Helår ${year}`;
                    chartTitle = `Aktivitetstid per månad – ${year} (min)`;
                    isClickable = true;

                    for (let m = 0; m < 12; m++) {
                        const mStart = new Date(year, m, 1, 0, 0, 0, 0);
                        const mEnd = new Date(year, m + 1, 0, 23, 59, 59, 999);
                        buckets.push({ label: monthNamesShort[m], start: mStart, end: mEnd, type: 'month', monthIndex: m });
                    }
                }
            }

            appState.currentChartBuckets = buckets;

            const filteredActivities = appState.activities.filter(act => {
                const d = new Date(act.start_date_local);
                return d >= filterStart && d <= filterEnd;
            }).sort((a, b) => new Date(b.start_date_local) - new Date(a.start_date_local));

            let periodRunKm = 0;
            let runPassesCount = 0;
            let fatmaxPassesCount = 0;
            let altCount = 0;
            let zone1Count = 0;
            let zone2Count = 0;
            let zone3Count = 0;

            filteredActivities.forEach(act => {
                const cat = classifyActivity(act);
                const distKm = act.distance ? act.distance / 1000 : 0;
                const hr = act.average_heartrate || 0;

                if (cat.key === 'run') {
                    periodRunKm += distKm;
                    runPassesCount++;
                    if (hr > 0 && hr <= 124) fatmaxPassesCount++;
                } else {
                    altCount++;
                }

                if (hr > 0) {
                    if (hr <= 124) zone1Count++;
                    else if (hr <= 142) zone2Count++;
                    else zone3Count++;
                }
            });

            document.getElementById('kpiVolLabel').textContent = `Löpvolym (${periodLabel})`;
            document.getElementById('kpiWeeklyVol').textContent = `${periodRunKm.toFixed(1)} km`;

            const fatmaxShare = runPassesCount > 0 ? Math.round((fatmaxPassesCount / runPassesCount) * 100) : 0;
            document.getElementById('kpiFatmaxShare').textContent = `${fatmaxShare}%`;
            document.getElementById('kpiAltCount').textContent = `${altCount} st`;

            document.getElementById('barChartTitle').textContent = chartTitle;
            const clickHint = document.getElementById('barChartClickHint');
            if (isClickable) clickHint.classList.remove('hidden');
            else clickHint.classList.add('hidden');

            document.getElementById('tablePeriodTitle').textContent = `Träningshistorik – ${periodLabel} (${filteredActivities.length} pass)`;
            renderTable(filteredActivities);
            renderPeriodCharts(filteredActivities, buckets, zone1Count, zone2Count, zone3Count, isClickable);

            if (window.lucide) lucide.createIcons();
        }

function renderPeriodCharts(activities, buckets, z1Count, z2Count, z3Count, isClickable) {
            const labels = buckets.map(b => b.label);
            const categoryKeys = Object.keys(ACTIVITY_CATEGORIES);
            const dataByCat = {};
            const activeCategories = new Set();

            categoryKeys.forEach(k => { dataByCat[k] = new Array(buckets.length).fill(0); });

            activities.forEach(act => {
                const actDate = new Date(act.start_date_local);
                const mins = act.moving_time ? Math.round(act.moving_time / 60) : 0;
                if (mins <= 0) return;

                const cat = classifyActivity(act);
                for (let i = 0; i < buckets.length; i++) {
                    if (actDate >= buckets[i].start && actDate <= buckets[i].end) {
                        dataByCat[cat.key][i] += mins;
                        activeCategories.add(cat.key);
                        break;
                    }
                }
            });

            const legendEl = document.getElementById('activityLegend');
            const keysToShow = activeCategories.size > 0 ? Array.from(activeCategories) : ['run', 'walk', 'strength'];
            legendEl.innerHTML = keysToShow.map(k => {
                const c = ACTIVITY_CATEGORIES[k];
                return `<span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm ${c.dotClass}"></span> ${c.label}</span>`;
            }).join('');

            const datasets = keysToShow.map(k => {
                const c = ACTIVITY_CATEGORIES[k];
                return { label: c.label, data: dataByCat[k], backgroundColor: c.hex, borderRadius: 4 };
            });

            const volCtx = document.getElementById('weeklyVolumeChart');
            if (volumeChartInstance) volumeChartInstance.destroy();
            volumeChartInstance = new Chart(volCtx.getContext('2d'), {
                type: 'bar',
                data: { labels, datasets },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    onHover: (event, elements) => {
                        if (event.native && event.native.target) {
                            event.native.target.style.cursor = (isClickable && elements.length > 0) ? 'pointer' : 'default';
                        }
                    },
                    onClick: (event, elements) => {
                        if (!isClickable || !elements.length) return;
                        const index = elements[0].index;
                        const clickedBucket = appState.currentChartBuckets[index];
                        if (!clickedBucket) return;

                        if (clickedBucket.type === 'month') {
                            appState.selectedMonth = clickedBucket.monthIndex;
                            appState.selectedWeekRange = null;
                            updateDashboardPeriodView();
                        } else if (clickedBucket.type === 'week') {
                            appState.selectedWeekRange = {
                                start: clickedBucket.start,
                                end: clickedBucket.end,
                                label: clickedBucket.detailLabel || clickedBucket.label
                            };
                            updateDashboardPeriodView();
                        }
                    },
                    plugins: {
                        legend: { display: false },
                        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y} min` } }
                    },
                    scales: {
                        x: { stacked: true, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
                        y: { stacked: true, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: '#334155' } }
                    }
                }
            });

            const zoneCtx = document.getElementById('hrZoneChart');
            if (zoneChartInstance) zoneChartInstance.destroy();
            zoneChartInstance = new Chart(zoneCtx.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: ['Lågintensiv (<=124 bpm)', 'Medelintensiv (125-142 bpm)', 'Högintensiv (>142 bpm)'],
                    datasets: [{ data: [z1Count, z2Count, z3Count], backgroundColor: ['#10b981', '#f59e0b', '#ef4444'] }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'nearest', intersect: false },
                    plugins: { legend: { align: 'start', labels: { color: '#f8fafc', font: { size: 10 } } } }
                }
            });
        }

function updateWellnessDisplay() {
            const calf = document.getElementById('inputCalf').value;
            const knee = document.getElementById('inputKnee').value;
            const hip = document.getElementById('inputHip').value;
            const foot = document.getElementById('inputFoot').value;
            const sleep = document.getElementById('inputSleep').value;
            const readiness = document.getElementById('inputReadiness').value;

            document.getElementById('valCalf').textContent = `${calf} / 10`;
            document.getElementById('valKnee').textContent = `${knee} / 10`;
            document.getElementById('valHip').textContent = `${hip} / 10`;
            document.getElementById('valFoot').textContent = `${foot} / 10`;
            document.getElementById('valSleep').textContent = `${sleep} / 5`;
            document.getElementById('valReadiness').textContent = `${readiness} / 4`;
        }

async function fetchWellnessHistory28d() {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) return;

            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const today = new Date();
            const oldest = new Date();
            oldest.setDate(today.getDate() - 28);

            const newestStr = toLocalDateString(today);
            const oldestStr = toLocalDateString(oldest);

            try {
                const wellnessCacheKey = `wellness-history:${athleteId}:${oldestStr}:${newestStr}`;
                const { data } = await fetchIntervalsJson(
                    `https://intervals.icu/api/v1/athlete/${athleteId}/wellness?oldest=${oldestStr}&newest=${newestStr}`,
                    { headers: { 'Authorization': authHeader } },
                    wellnessCacheKey
                );
                if (!Array.isArray(data) || data.length === 0) return;

                data.sort((a, b) => a.id.localeCompare(b.id));
                appState.wellnessHistory = data;
                const latest = data[data.length - 1];

                const history = data.slice(0, -1);
                const rhrValues = history.map(d => d.restingHR).filter(v => typeof v === 'number' && v > 0);
                const hrvValues = history.map(d => d.hrv).filter(v => typeof v === 'number' && v > 0);
                const sleepValues = history.map(d => d.sleepSecs).filter(v => typeof v === 'number' && v > 0);

                const avgRHR = rhrValues.length ? (rhrValues.reduce((a, b) => a + b, 0) / rhrValues.length) : null;
                const avgHRV = hrvValues.length ? (hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length) : null;
                const avgSleepHours = sleepValues.length ? ((sleepValues.reduce((a, b) => a + b, 0) / sleepValues.length) / 3600) : null;

                const ctl = typeof latest.ctl === 'number' ? latest.ctl : null;
                const atl = typeof latest.atl === 'number' ? latest.atl : null;
                const tsb = (ctl !== null && atl !== null) ? (ctl - atl) : null;

                appState.wellnessMetrics = {
                    date: latest.id,
                    rhr: latest.restingHR || null,
                    avgRHR: avgRHR ? Math.round(avgRHR * 10) / 10 : null,
                    rhrDiff: (latest.restingHR && avgRHR) ? Math.round((latest.restingHR - avgRHR) * 10) / 10 : 0,
                    hrv: latest.hrv || null,
                    avgHRV: avgHRV ? Math.round(avgHRV) : null,
                    hrvDiffPct: (latest.hrv && avgHRV) ? Math.round(((latest.hrv - avgHRV) / avgHRV) * 100) : 0,
                    sleepHours: latest.sleepSecs ? Math.round((latest.sleepSecs / 3600) * 10) / 10 : null,
                    avgSleepHours: avgSleepHours ? Math.round(avgSleepHours * 10) / 10 : null,
                    sleepScore: latest.sleepScore || null,
                    ctl: ctl ? Math.round(ctl) : null,
                    atl: atl ? Math.round(atl) : null,
                    tsb: tsb ? Math.round(tsb) : null,
                    rawHistory: data
                };

                renderWellnessCards();
                evaluateReadiness();
            } catch (e) {
                console.error('Fel vid hämtning av utökad wellness-data:', e);
            }
        }

function renderWellnessCards() {
            const container = document.getElementById('biometricDashboardGrid');
            const w = appState.wellnessMetrics;
            if (!container || !w) return;

            container.innerHTML = `
                <div class="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
                    <div class="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>Vilopuls (RHR)</span>
                        <span class="font-mono text-[10px] ${w.rhrDiff >= 3 ? 'text-amber-400' : 'text-emerald-400'}">
                            ${w.rhrDiff > 0 ? '+' + w.rhrDiff : w.rhrDiff} bpm
                        </span>
                    </div>
                    <div class="text-xl font-bold text-white mt-1">
                        ${w.rhr ? w.rhr + ' <span class="text-xs font-normal text-slate-400">bpm</span>' : '–'}
                    </div>
                    <div class="text-[10px] text-slate-500 mt-1">28d snitt: ${w.avgRHR ? w.avgRHR + ' bpm' : '–'}</div>
                </div>

                <div class="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
                    <div class="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>HRV (Återhämtning)</span>
                        <span class="font-mono text-[10px] ${w.hrvDiffPct <= -12 ? 'text-amber-400' : 'text-emerald-400'}">
                            ${w.hrvDiffPct > 0 ? '+' + w.hrvDiffPct : w.hrvDiffPct}%
                        </span>
                    </div>
                    <div class="text-xl font-bold text-white mt-1">
                        ${w.hrv ? w.hrv + ' <span class="text-xs font-normal text-slate-400">ms</span>' : '–'}
                    </div>
                    <div class="text-[10px] text-slate-500 mt-1">28d snitt: ${w.avgHRV ? w.avgHRV + ' ms' : '–'}</div>
                </div>

                <div class="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
                    <div class="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>Sömn (Inatt)</span>
                        <span class="font-mono text-[10px] text-indigo-300">
                            ${w.sleepScore ? 'Score: ' + w.sleepScore : ''}
                        </span>
                    </div>
                    <div class="text-xl font-bold text-white mt-1">
                        ${w.sleepHours ? w.sleepHours + ' <span class="text-xs font-normal text-slate-400">tim</span>' : '–'}
                    </div>
                    <div class="text-[10px] text-slate-500 mt-1">28d snitt: ${w.avgSleepHours ? w.avgSleepHours + ' tim' : '–'}</div>
                </div>

                <div class="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
                    <div class="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>Form (TSB)</span>
                        <span class="font-mono text-[10px] text-slate-400">CTL ${w.ctl ?? '–'} / ATL ${w.atl ?? '–'}</span>
                    </div>
                    <div class="text-xl font-bold ${w.tsb !== null && w.tsb < -20 ? 'text-amber-400' : 'text-white'} mt-1">
                        ${w.tsb !== null ? (w.tsb > 0 ? '+' + w.tsb : w.tsb) : '–'}
                    </div>
                    <div class="text-[10px] text-slate-500 mt-1">${w.tsb !== null && w.tsb < -20 ? 'Hög belastning' : (w.tsb !== null && w.tsb > 5 ? 'Fräsch / Formtopp' : 'Optimal träningszon')}</div>
                </div>
            `;
        }

function runCoachGenieAnalysis() {
            const d7 = daysAgo(7);
            const d14 = daysAgo(14);
            const d28 = daysAgo(28);

            let runKm7 = 0, runKm14 = 0, runKm28 = 0;
            let maxRunMin14 = 0;
            let altMin7 = 0, altMin14 = 0, altMin28 = 0;
            let latestRun = null;

            const sortedActs = [...appState.activities].sort((a, b) => new Date(b.start_date_local) - new Date(a.start_date_local));

            sortedActs.forEach(act => {
                const actDate = new Date(act.start_date_local);
                if (actDate < d28) return;

                const cat = classifyActivity(act);
                const distKm = act.distance ? act.distance / 1000 : 0;
                const durMin = act.moving_time ? act.moving_time / 60 : 0;

                if (cat.key === 'run') {
                    if (!latestRun) latestRun = act;
                    runKm28 += distKm;
                    if (actDate >= d14) {
                        runKm14 += distKm;
                        if (durMin > maxRunMin14) maxRunMin14 = durMin;
                    }
                    if (actDate >= d7) runKm7 += distKm;
                } else if (['ride', 'cardio', 'swim', 'walk'].includes(cat.key)) {
                    altMin28 += durMin;
                    if (actDate >= d14) altMin14 += durMin;
                    if (actDate >= d7) altMin7 += durMin;
                }
            });

            const rhrEntries = appState.wellnessHistory
                .filter(w => typeof w.restingHR === 'number' && w.restingHR > 30)
                .sort((a, b) => a.id.localeCompare(b.id));

            let rhrAvg28 = 0, rhrRecent = 0, rhrDelta = 0, rhrTrendText = 'Ingen vilopulsdata';
            if (rhrEntries.length >= 3) {
                rhrAvg28 = rhrEntries.reduce((sum, w) => sum + w.restingHR, 0) / rhrEntries.length;
                const recentSlice = rhrEntries.slice(-3);
                rhrRecent = recentSlice.reduce((sum, w) => sum + w.restingHR, 0) / recentSlice.length;
                rhrDelta = rhrRecent - rhrAvg28;

                if (rhrDelta >= 4) {
                    rhrTrendText = `⚠️ Stigande vilopuls (+${rhrDelta.toFixed(1)} bpm vs 28d snitt ${Math.round(rhrAvg28)})`;
                } else if (rhrDelta >= 2) {
                    rhrTrendText = `↗️ Lätt förhöjd vilopuls (+${rhrDelta.toFixed(1)} bpm vs 28d snitt ${Math.round(rhrAvg28)})`;
                } else {
                    rhrTrendText = `✅ Stabil vilopuls (${Math.round(rhrRecent)} bpm, 28d snitt ${Math.round(rhrAvg28)})`;
                }
            }

            let biomechWarning = '';
            if (latestRun) {
                const gct = latestRun.avg_stance_time || latestRun.stance_time || 0;
                const bal = latestRun.avg_stance_time_balance || latestRun.stance_time_balance || 0;
                const targets = getWorkoutTargets(latestRun);

                const issues = [];
                if (gct > 0 && targets.maxGct > 0 && gct > targets.maxGct) {
                    issues.push(`hög GCT (${Math.round(gct)} ms > ${targets.maxGct} ms)`);
                }
                if (bal > 0 && Math.abs(bal - 50) > 1.2) {
                    issues.push(`snedbelastning (${bal.toFixed(1)}% / ${(100 - bal).toFixed(1)}%)`);
                }
                if (issues.length > 0) {
                    biomechWarning = `Senaste löppasset visade ${issues.join(' och ')}.`;
                }
            }

            const daysSinceLastRun = latestRun && latestRun.start_date_local && !Number.isNaN(new Date(latestRun.start_date_local).getTime())
                ? Math.max(0, Math.floor((Date.now() - new Date(latestRun.start_date_local).getTime()) / (1000 * 60 * 60 * 24)))
                : null;

            const isReturnToRun = (runKm14 < 10 || maxRunMin14 < 15 || (daysSinceLastRun !== null && daysSinceLastRun >= 21));

            appState.coachAnalysis = {
                runKm7, runKm14, runKm28, maxRunMin14,
                altMin7: Math.round(altMin7),
                altMin14: Math.round(altMin14),
                altMin28: Math.round(altMin28),
                rhrDelta, rhrTrendText,
                biomechWarning,
                isReturnToRun,
                daysSinceLastRun
            };

            return appState.coachAnalysis;
        }

function evaluateReadiness() {
            const calf = parseInt(document.getElementById('inputCalf').value, 10);
            const knee = parseInt(document.getElementById('inputKnee').value, 10);
            const hip = parseInt(document.getElementById('inputHip').value, 10);
            const foot = parseInt(document.getElementById('inputFoot').value, 10);
            const sleep = parseInt(document.getElementById('inputSleep').value, 10);
            const readiness = parseInt(document.getElementById('inputReadiness').value, 10);

            const analysis = appState.coachAnalysis || runCoachGenieAnalysis();
            const w = appState.wellnessMetrics;
            const calfTrend = typeof getRecentCalfPainTrend === 'function'
                ? getRecentCalfPainTrend()
                : { todayVal: calf, prev24h: calf, prev48h: calf, isRising: false };

            // Särskild hantering av vad/hälsena:
            // - 0–1/10: tillåt lugn löpning (med volymbroms om ACWR är hög eller vid återkomst)
            // - 2–3/10: tillåt extra försiktig FatMax-löpning om det INTE stiger mot föregående dagar
            // - >= 4/10 eller stigande trend till >= 2: pausa löpning
            const otherPainMax = Math.max(knee, hip, foot);
            const calfForcesStop = calf >= 4 || (calfTrend.isRising && calf >= 2);
            const calfIsCautious = !calfForcesStop && calf >= 2;
            const maxPainForGeneralStop = Math.max(otherPainMax, calfForcesStop ? 4 : 0);

            const banner = document.getElementById('readinessBanner');
            const icon = document.getElementById('readinessIcon');
            const title = document.getElementById('readinessTitle');
            const desc = document.getElementById('readinessDesc');
            const action = document.getElementById('readinessAction');
            const sendBtn = document.getElementById('sendAiRecBtn');

            let biometricReasons = [];
            let isBiometricRed = false;
            let isBiometricYellow = false;

            if (w) {
                if (w.rhrDiff >= 4 || (w.hrvDiffPct <= -20) || (w.sleepHours !== null && w.sleepHours < 5.5)) {
                    isBiometricRed = true;
                    if (w.rhrDiff >= 4) biometricReasons.push(`Vilopuls +${w.rhrDiff} bpm`);
                    if (w.hrvDiffPct <= -20) biometricReasons.push(`HRV ${w.hrvDiffPct}%`);
                    if (w.sleepHours !== null && w.sleepHours < 5.5) biometricReasons.push(`Lite sömn (${w.sleepHours}h)`);
                } else if (w.rhrDiff >= 2 || (w.hrvDiffPct <= -12) || (w.sleepHours !== null && w.sleepHours < 6.5) || (w.tsb !== null && w.tsb <= -25)) {
                    isBiometricYellow = true;
                    if (w.rhrDiff >= 2) biometricReasons.push(`Vilopuls +${w.rhrDiff} bpm`);
                    if (w.hrvDiffPct <= -12) biometricReasons.push(`HRV ${w.hrvDiffPct}%`);
                    if (w.sleepHours !== null && w.sleepHours < 6.5) biometricReasons.push(`Sömn ${w.sleepHours}h`);
                    if (w.tsb !== null && w.tsb <= -25) biometricReasons.push(`TSB ${w.tsb}`);
                }
            }

            const acwrText = appState.latestAcwr > 0 ? `ACWR ${appState.latestAcwr.toFixed(2)}` : 'ACWR –';
            const contextSummary = `Löpning 7/14/28d: ${analysis.runKm7.toFixed(1)} / ${analysis.runKm14.toFixed(1)} / ${analysis.runKm28.toFixed(1)} km | ${acwrText} | ${analysis.rhrTrendText}. ${biometricReasons.length ? 'Biometri varning: ' + biometricReasons.join(', ') + '.' : ''} ${analysis.biomechWarning}`;

            const pickShortFatMaxOrAlt = () => {
                const lib = appState.libraryWorkouts || [];
                const shortRun = lib.find(w => {
                    const name = (w.name || '').toLowerCase();
                    const mins = typeof estimateWorkoutMinutes === 'function' ? estimateWorkoutMinutes(w) : 30;
                    return name.includes('[fatmax]') && detectSportType(w.name, w.description || '') === 'Run' && mins <= 35;
                });
                return shortRun || lib.find(w => (w.name || '').includes('[FatMax]')) || lib[0] || null;
            };

            // 1. RÖTT LJUS: Känning >= 4, stigande vad/hälsena till >= 2, annan skadekänning >= 3, eller röd biometri
            if (maxPainForGeneralStop >= 3 || readiness === 1 || sleep === 1 || isBiometricRed) {
                banner.className = "bg-gradient-to-r from-rose-950/80 to-slate-800 border border-rose-500/50 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between shadow-lg gap-4 transition-all";
                icon.className = "w-8 h-8 text-rose-400";
                icon.setAttribute('data-lucide', 'shield-alert');
                title.textContent = "🔴 Rött Ljus: Avlastning & Vila";
                desc.textContent = contextSummary;
                action.textContent = "Ordination: Pausa löpning – kör Crosstrainer/Cykel + Vadrehab";

                const rehabPass = appState.libraryWorkouts.find(w => (w.name || '').includes('[Rehab]'));
                if (rehabPass) {
                    appState.aiRecommendation = rehabPass;
                    sendBtn.classList.remove('hidden');
                } else {
                    appState.aiRecommendation = null;
                    sendBtn.classList.add('hidden');
                }
            }
            // 2. FÖRSIKTIG LÖPNING (2–3/10 ej stigande): Kort och lugn FatMax (max 20–25 min)
            else if (calfIsCautious) {
                banner.className = "bg-gradient-to-r from-amber-950/80 to-slate-800 border border-amber-500/50 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between shadow-lg gap-4 transition-all";
                icon.className = "w-8 h-8 text-amber-400";
                icon.setAttribute('data-lucide', 'shield');
                title.textContent = `🟡 Gult Ljus: Försiktig FatMax-löpning (Hälsena ${calf}/10, stabil)`;
                desc.textContent = contextSummary;
                action.textContent = "Ordination: Mycket lugn FatMax-löpning (20–25 min, flackt) eller Crosstrainer";
                appState.aiRecommendation = pickShortFatMaxOrAlt();
                sendBtn.classList.toggle('hidden', !appState.aiRecommendation);
            }
            // 3. ÅTERKOMST / LÅG KÄNNING (0–1/10): Tillåt kort FatMax-löpning med volymbroms vid hög ACWR/uppehåll
            else if (analysis.isReturnToRun || appState.latestAcwr > 1.35) {
                banner.className = "bg-gradient-to-r from-sky-950/80 to-slate-800 border border-sky-500/50 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between shadow-lg gap-4 transition-all";
                icon.className = "w-8 h-8 text-sky-400";
                icon.setAttribute('data-lucide', 'footprints');
                title.textContent = `🔵 Kontrollerad Återkomst (${calf}/10): Kort FatMax + Alternativträning`;
                desc.textContent = `Du har kört ${analysis.altMin14} min alternativ träning (14d). ${contextSummary}`;
                action.textContent = "Ordination: Kort FatMax-löpning (20–30 min) varvat med alternativ kondition & styrka";
                appState.aiRecommendation = pickShortFatMaxOrAlt();
                sendBtn.classList.toggle('hidden', !appState.aiRecommendation);
            }
            // 4. LÄTT BIOMETRI- / SÖMNVARNING (men 0–1/10 i känning och normal ACWR)
            else if (readiness === 2 || sleep <= 2 || isBiometricYellow || analysis.biomechWarning) {
                banner.className = "bg-gradient-to-r from-amber-950/80 to-slate-800 border border-amber-500/50 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between shadow-lg gap-4 transition-all";
                icon.className = "w-8 h-8 text-amber-400";
                icon.setAttribute('data-lucide', 'shield');
                title.textContent = "🟡 Gult Ljus: Skadeförebyggande läge";
                desc.textContent = contextSummary;
                action.textContent = "Ordination: Kort lugn FatMax-jogg (max 30 min) eller Crosstrainer";
                appState.aiRecommendation = pickShortFatMaxOrAlt();
                sendBtn.classList.toggle('hidden', !appState.aiRecommendation);
            }
            // 5. GRÖNT LJUS
            else {
                banner.className = "bg-gradient-to-r from-emerald-950/80 to-slate-800 border border-emerald-500/30 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between shadow-lg gap-4 transition-all";
                icon.className = "w-8 h-8 text-emerald-400";
                icon.setAttribute('data-lucide', 'shield-check');
                title.textContent = "🟢 Grönt Ljus: Kroppen i utmärkt balans";
                desc.textContent = contextSummary;
                action.textContent = "Ordination: Balanserad vecka med FatMax, kvalitet & styrka";
                appState.aiRecommendation = appState.libraryWorkouts.find(w => (w.name || '').includes('[FatMax]')) || appState.libraryWorkouts[0];
                sendBtn.classList.toggle('hidden', !appState.aiRecommendation);
            }

            if (window.lucide) lucide.createIcons();
        }

async function fetchIntervalsData() {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');

            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }

            appState.apiKey = apiKey;
            appState.athleteId = athleteId;
            setStatus('Hämtar data (3000 dagar)...');

            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const oldestStr = toLocalDateString(daysAgo(3000));

            try {
                const activitiesCacheKey = `activities:${athleteId}:${oldestStr}`;
                const { data } = await fetchIntervalsJson(
                    `https://intervals.icu/api/v1/athlete/${athleteId}/activities?oldest=${oldestStr}`,
                    { headers: { 'Authorization': authHeader } },
                    activitiesCacheKey
                );
                appState.activities = Array.isArray(data) ? data : [];
                document.getElementById('dataCountBadge').textContent = `${appState.activities.length} Pass Hämtade (3000d)`;
                
                computeCurrentAcwr(appState.activities);
                updateDashboardPeriodView();
                await fetchWellnessHistory28d();
                runCoachGenieAnalysis();
                fetchTodayWellness();
                updateFormCurveForecast();
                setStatus('Ansluten via API');
            } catch (error) {
                console.error(error);
                setStatus('Kommunikationsfel');
            }
        }

function computeCurrentAcwr(activities) {
            const now = new Date();
            const sevenDaysAgo = new Date(now);
            sevenDaysAgo.setDate(now.getDate() - 7);
            const twentyEightDaysAgo = new Date(now);
            twentyEightDaysAgo.setDate(now.getDate() - 28);

            let vol7d = 0, vol28d = 0;

            activities.forEach(act => {
                const actDate = new Date(act.start_date_local);
                const distKm = act.distance ? act.distance / 1000 : 0;
                const cat = classifyActivity(act);
                if (cat.key === 'run') {
                    if (actDate >= sevenDaysAgo) vol7d += distKm;
                    if (actDate >= twentyEightDaysAgo) vol28d += distKm;
                }
            });

            const chronicWeekly = vol28d / 4;
            const acwr = chronicWeekly > 0 ? vol7d / chronicWeekly : 0;
            appState.latestAcwr = acwr;

            const acwrEl = document.getElementById('kpiAcwr');
            const acwrBadge = document.getElementById('kpiAcwrBadge');
            acwrEl.textContent = acwr.toFixed(2);

            if (acwr === 0) {
                acwrBadge.textContent = 'Ingen data';
                acwrBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-semibold bg-slate-700 text-slate-300';
            } else if (acwr >= 0.8 && acwr <= 1.3) {
                acwrBadge.textContent = 'Optimal';
                acwrBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
            } else if (acwr > 1.3 && acwr <= 1.5) {
                acwrBadge.textContent = 'Hög ökning';
                acwrBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30';
            } else if (acwr > 1.5) {
                acwrBadge.textContent = 'Riskzon!';
                acwrBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30';
            } else {
                acwrBadge.textContent = 'Låg';
                acwrBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-semibold bg-blue-500/20 text-blue-400 border border-blue-500/30';
            }
        }

async function fetchTodayWellness() {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) return;

            const todayStr = toLocalDateString();
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);

            try {
                const todayWellnessCacheKey = `wellness-today:${athleteId}:${todayStr}`;
                const { data } = await fetchIntervalsJson(
                    `https://intervals.icu/api/v1/athlete/${athleteId}/wellness/${todayStr}`,
                    { headers: { 'Authorization': authHeader } },
                    todayWellnessCacheKey
                );
                if (typeof data.sleepQuality === 'number') document.getElementById('inputSleep').value = data.sleepQuality;
                if (typeof data.readiness === 'number') document.getElementById('inputReadiness').value = data.readiness;
                if (data.comments) {
                    document.getElementById('inputWellnessNotes').value = data.comments;
                    const calfMatch = data.comments.match(/Vad\/Hälsena:\s*(\d+)/);
                    if (calfMatch) document.getElementById('inputCalf').value = calfMatch[1];
                    const kneeMatch = data.comments.match(/Knä\/ITB:\s*(\d+)/);
                    if (kneeMatch) document.getElementById('inputKnee').value = kneeMatch[1];
                    const hipMatch = data.comments.match(/Höft\/Säte:\s*(\d+)/);
                    if (hipMatch) document.getElementById('inputHip').value = hipMatch[1];
                    const footMatch = data.comments.match(/Fot\/Benhinna:\s*(\d+)/);
                    if (footMatch) document.getElementById('inputFoot').value = footMatch[1];
                }

                if (!data.Acwr && appState.latestAcwr > 0) autoSaveAcwrToIntervals();

                updateWellnessDisplay();
                evaluateReadiness();
            } catch (error) {
                console.log('Kunde inte läsa dagens wellness:', error);
            }
        }

async function autoSaveAcwrToIntervals() {
            try {
                const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
                const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
                if (!apiKey || !athleteId || appState.latestAcwr === 0) return;
        
                const todayStr = toLocalDateString();
                const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
                await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/wellness/${todayStr}`, {
                    method: 'PUT',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ Acwr: parseFloat(appState.latestAcwr.toFixed(2)) })
                });
            } catch (error) {}
        }

async function saveMorningWellness() {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
        
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            const todayStr = toLocalDateString();
            const calf = parseInt(document.getElementById('inputCalf').value, 10);
            const knee = parseInt(document.getElementById('inputKnee').value, 10);
            const hip = parseInt(document.getElementById('inputHip').value, 10);
            const foot = parseInt(document.getElementById('inputFoot').value, 10);
            const sleep = parseInt(document.getElementById('inputSleep').value, 10);
            const readiness = parseInt(document.getElementById('inputReadiness').value, 10);
            const notes = document.getElementById('inputWellnessNotes').value.trim();
        
            const commentText = `[Känningar] Vad/Hälsena: ${calf}/10, Knä/ITB: ${knee}/10, Höft/Säte: ${hip}/10, Fot/Benhinna: ${foot}/10. ${notes}`.trim();
            const payload = { sleepQuality: sleep, readiness: readiness, comments: commentText };
            if (appState.latestAcwr > 0) payload.Acwr = parseFloat(appState.latestAcwr.toFixed(2));
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            try {
                const response = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/wellness/${todayStr}`, {
                    method: 'PUT',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
        
                if (response.ok) {
                    intervalsCache.clearPrefix(`wellness-`);
                    alert('✅ Morgonstatus & ACWR sparade till Intervals.icu!');
                    evaluateReadiness();
                    updateFormCurveForecast();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte spara (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod.');
            }
        }

function renderTable(activities) {
            const tbody = document.getElementById('activitiesTableBody');
            tbody.innerHTML = '';

            if (!activities.length) {
                tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-slate-500">Inga aktiviteter under vald period.</td></tr>';
                return;
            }

            tbody.innerHTML = activities.map(act => {
                const date = String(act.start_date_local || '').slice(0, 10);
                const name = act.name || 'Träningspass';
                const cat = classifyActivity(act);
                const typeLabel = act.type ? `${cat.label} (${act.type})` : cat.label;
                const distKm = act.distance ? (act.distance / 1000).toFixed(2) : '-';
                const durMin = act.moving_time ? Math.round(act.moving_time / 60) : '-';
                const hr = act.average_heartrate ? Math.round(act.average_heartrate) : '-';

                return `
                    <tr data-action="openActivityDetail" data-action-id="${act.id}" class="border-b border-slate-800 hover:bg-indigo-950/40 cursor-pointer transition group">
                        <td data-label="Datum" class="text-slate-400">${date}</td>
                        <td data-label="Aktivitet" class="font-bold text-white group-hover:text-indigo-300 transition"><span class="dashboard-table-name">${name}</span></td>
                        <td data-label="Typ">
                            <span class="inline-block px-1.5 py-0.5 rounded-full text-[9px] font-semibold leading-tight ${cat.badgeClass}">${typeLabel}</span>
                        </td>
                        <td data-label="Distans km" class="text-right">${distKm}</td>
                        <td data-label="Tid min" class="text-right">${durMin}</td>
                        <td data-label="Puls bpm" class="text-right text-rose-400">${hr}</td>
                        <td data-label="" class="text-right text-slate-500 group-hover:text-indigo-400">›</td>
                    </tr>
                `;
            }).join('');
        }

async function updateFormCurveForecast() {
            const canvas = document.getElementById('formForecastChart');
            const badge = document.getElementById('formForecastBadge');
            if (!canvas) return;
        
            let history = [...(appState.wellnessHistory || [])].sort((a, b) => a.id.localeCompare(b.id));

            if (!history.length) {
                const today = new Date();
                const activityLoads = new Map();
                (appState.activities || []).forEach(act => {
                    const date = String(act.start_date_local || '').slice(0, 10);
                    if (!date) return;
                    activityLoads.set(date, (activityLoads.get(date) || 0) + estimateWorkoutLoad(
                        act.name,
                        act.description,
                        act.icu_training_load
                    ));
                });

                history = [];
                let fallbackCtl = 20;
                let fallbackAtl = 20;
                for (let d = 27; d >= 0; d--) {
                    const date = new Date(today);
                    date.setDate(today.getDate() - d);
                    const dateStr = toLocalDateString(date);
                    const load = activityLoads.get(dateStr) || 0;
                    fallbackCtl = fallbackCtl + (load - fallbackCtl) / 42;
                    fallbackAtl = fallbackAtl + (load - fallbackAtl) / 7;
                    history.push({
                        id: dateStr,
                        ctl: Math.round(fallbackCtl * 10) / 10,
                        atl: Math.round(fallbackAtl * 10) / 10
                    });
                }
            }
        
            const labels = [];
            const histCtl = [];
            const histAtl = [];
            const histTsb = [];
        
            let lastCtl = 0;
            let lastAtl = 0;
        
            history.forEach(day => {
                const ctl = typeof day.ctl === 'number' ? day.ctl : lastCtl;
                const atl = typeof day.atl === 'number' ? day.atl : lastAtl;
                const tsb = ctl - atl;
        
                lastCtl = ctl;
                lastAtl = atl;
        
                labels.push(day.id.slice(5));
                histCtl.push(Math.round(ctl * 10) / 10);
                histAtl.push(Math.round(atl * 10) / 10);
                histTsb.push(Math.round(tsb * 10) / 10);
            });

            if (typeof Chart !== 'undefined') {
                if (formForecastChartInstance) formForecastChartInstance.destroy();
                formForecastChartInstance = new Chart(canvas.getContext('2d'), {
                    type: 'line',
                    data: {
                        labels,
                        datasets: [
                            { label: 'Fitness (CTL)', data: histCtl, borderColor: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.08)', borderWidth: 2, pointRadius: 0, tension: 0.25, fill: true },
                            { label: 'Fatigue (ATL)', data: histAtl, borderColor: '#fb7185', borderWidth: 2, pointRadius: 0, tension: 0.25 },
                            { label: 'Form (TSB)', data: histTsb, borderColor: '#34d399', borderWidth: 2.5, pointRadius: 0, tension: 0.25 }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: { legend: { align: 'start' } },
                        scales: {
                            x: { ticks: { color: '#94a3b8', font: { size: 10 }, maxTicksLimit: 12 }, grid: { color: 'rgba(51, 65, 85, 0.3)' } },
                            y: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(51, 65, 85, 0.5)' } }
                        }
                    }
                });
            }
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            let futureEvents = [];
        
            if (apiKey && athleteId) {
                const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                const endForecast = new Date();
                endForecast.setDate(endForecast.getDate() + 14);
        
                try {
                    const res = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events?oldest=${toLocalDateString(tomorrow)}&newest=${toLocalDateString(endForecast)}`, {
                        headers: { 'Authorization': authHeader }
                    });
                    if (res.ok) {
                        const data = await res.json();
                        futureEvents = Array.isArray(data) ? data : [];
                    }
                } catch (e) {
                    console.warn('Kunde inte hämta framtida events för prognos:', e);
                }
            }
        
            const calf = parseInt(document.getElementById('inputCalf')?.value || '0', 10);
            const knee = parseInt(document.getElementById('inputKnee')?.value || '0', 10);
            const hip = parseInt(document.getElementById('inputHip')?.value || '0', 10);
            const foot = parseInt(document.getElementById('inputFoot')?.value || '0', 10);
            const sleep = parseInt(document.getElementById('inputSleep')?.value || '3', 10);
            const readiness = parseInt(document.getElementById('inputReadiness')?.value || '3', 10);
            const maxPain = Math.max(calf, knee, hip, foot);
        
            const w = appState.wellnessMetrics;
            const analysis = appState.coachAnalysis || runCoachGenieAnalysis();
        
            const isRed = maxPain >= 3 || readiness === 1 || sleep === 1 ||
                (w && (w.rhrDiff >= 4 || w.hrvDiffPct <= -20 || (w.sleepHours !== null && w.sleepHours < 5.5)));
        
            const isYellow = !isRed && (
                maxPain >= 1 || readiness === 2 || sleep <= 2 || analysis.isReturnToRun || analysis.biomechWarning ||
                (w && (w.rhrDiff >= 2 || w.hrvDiffPct <= -12 || (w.sleepHours !== null && w.sleepHours < 6.5) || (w.tsb !== null && w.tsb <= -25)))
            );
        
            if (badge) {
                if (isRed) {
                    badge.textContent = '🔴 Dagsformsjusterad: 3d avlastning inlagd i prognos';
                    badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30';
                } else if (isYellow) {
                    badge.textContent = '🟡 Dagsformsjusterad: Dämpad belastning närmaste 48h';
                    badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30';
                } else {
                    badge.textContent = '🟢 Normal progression enligt plan';
                    badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
                }
            }
        
            const histLen = labels.length;
            const projCtl = new Array(histLen - 1).fill(null).concat([histCtl[histLen - 1]]);
            const projAtl = new Array(histLen - 1).fill(null).concat([histAtl[histLen - 1]]);
            const projTsb = new Array(histLen - 1).fill(null).concat([histTsb[histLen - 1]]);
        
            let simCtl = lastCtl;
            let simAtl = lastAtl;
            const simUsedTitles = new Set(futureEvents.map(ev => (ev.name || '').toLowerCase().trim()));
        
            for (let d = 1; d <= 14; d++) {
                const simDate = new Date();
                simDate.setDate(simDate.getDate() + d);
                const dateStr = toLocalDateString(simDate);
                const dayOfWeekIdx = (simDate.getDay() + 6) % 7;
        
                const dayEvents = futureEvents.filter(ev => String(ev.start_date_local || '').slice(0, 10) === dateStr);
                let plannedLoad = 0;
        
                if (dayEvents.length > 0) {
                    dayEvents.forEach(ev => {
                        plannedLoad += estimateWorkoutLoad(ev.name, ev.description, ev.icu_training_load);
                    });
                } else {
                    const simWeekNum = getISOWeekNumber(simDate);
                    const simWeekOffset = d > 7 ? 1 : 0;
                    let fallback = null;
                    if (typeof getSmartDaySuggestion === 'function') {
                        try {
                            fallback = getSmartDaySuggestion(
                                dayOfWeekIdx,
                                analysis,
                                maxPain,
                                !isRed && maxPain <= 1,
                                isRed,
                                simWeekNum,
                                simWeekOffset,
                                appState.scheduleVariationSeed || 0,
                                simUsedTitles
                            );
                        } catch (forecastError) {
                            console.warn('Kunde inte skapa dagsförslag för prognos:', forecastError);
                        }
                    }
                    if (fallback && fallback.title) {
                        simUsedTitles.add(fallback.title.toLowerCase().trim());
                        if (fallback.workoutId) simUsedTitles.add(fallback.workoutId);
                        plannedLoad = estimateWorkoutLoad(fallback.title, fallback.desc, null);
                    } else {
                        if (isRed) plannedLoad = 15;
                        else if (dayOfWeekIdx === 2 || dayOfWeekIdx === 5) plannedLoad = 45;
                        else plannedLoad = 25;
                    }
                }
        
                if (isRed && d <= 3) {
                    plannedLoad = Math.min(plannedLoad, 15);
                } else if (isYellow && d <= 2) {
                    plannedLoad = Math.min(plannedLoad, 35);
                }
        
                simCtl = simCtl + (plannedLoad - simCtl) / 42;
                simAtl = simAtl + (plannedLoad - simAtl) / 7;
                const simTsb = simCtl - simAtl;
        
                labels.push(dateStr.slice(5));
                histCtl.push(null);
                histAtl.push(null);
                histTsb.push(null);
        
                projCtl.push(Math.round(simCtl * 10) / 10);
                projAtl.push(Math.round(simAtl * 10) / 10);
                projTsb.push(Math.round(simTsb * 10) / 10);
            }
        
            if (formForecastChartInstance) formForecastChartInstance.destroy();
        
            formForecastChartInstance = new Chart(canvas.getContext('2d'), {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        { label: 'Fitness (CTL)', data: histCtl, borderColor: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.08)', borderWidth: 2, pointRadius: 0, tension: 0.25, fill: true },
                        { label: 'Fitness Prognos', data: projCtl, borderColor: '#38bdf8', borderDash: [5, 5], borderWidth: 2, pointRadius: 0, tension: 0.25 },
                        { label: 'Fatigue (ATL)', data: histAtl, borderColor: '#fb7185', borderWidth: 2, pointRadius: 0, tension: 0.25 },
                        { label: 'Fatigue Prognos', data: projAtl, borderColor: '#fb7185', borderDash: [5, 5], borderWidth: 2, pointRadius: 0, tension: 0.25 },
                        { label: 'Form (TSB)', data: histTsb, borderColor: '#34d399', borderWidth: 2.5, pointRadius: 0, tension: 0.25 },
                        { label: 'Form Prognos (TSB)', data: projTsb, borderColor: '#34d399', borderDash: [5, 5], borderWidth: 2.5, pointRadius: 0, tension: 0.25 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            filter: (item) => item.parsed.y !== null,
                            callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}` }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8', font: { size: 10 }, maxTicksLimit: 12 }, grid: { color: 'rgba(51, 65, 85, 0.3)' } },
                        y: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(51, 65, 85, 0.5)' } }
                    }
                }
            });
        }
