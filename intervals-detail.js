/* Extracted: detail module */
function computeStreamAverages(streams) {
            const getStream = (type) => {
                if (!streams) return null;
                if (Array.isArray(streams)) {
                    const found = streams.find(s => s.type === type);
                    return found ? found.data : null;
                }
                return streams[type] || null;
            };

            const gctData = getStream('stance_time');
            const balData = getStream('stance_time_balance');
            const velData = getStream('velocity_smooth');
            const cadData = getStream('cadence');

            let avgGct = null;
            if (gctData) {
                let sum = 0, count = 0;
                for (let v of gctData) { if (v > 0) { sum += v; count++; } }
                if (count > 0) avgGct = sum / count;
            }

            let avgBal = null;
            if (balData) {
                let sum = 0, count = 0;
                for (let v of balData) { if (v > 0) { sum += v; count++; } }
                if (count > 0) avgBal = sum / count;
            }

            let avgStepLen = null;
            if (velData && cadData) {
                let sum = 0, count = 0;
                const len = Math.min(velData.length, cadData.length);
                for (let i = 0; i < len; i++) {
                    const v = velData[i];
                    const c = cadData[i] * 2;
                    if (v > 1.2 && c > 100) {
                        const stepM = v / (c / 60);
                        if (stepM > 0.4 && stepM < 2.5) { sum += stepM; count++; }
                    }
                }
                if (count > 0) avgStepLen = sum / count;
            }

            return { avgGct, avgBal, avgStepLen };
        }

async function openActivityDetail(activityId) {
            appState.currentDetailActivityId = activityId;
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);

            switchTab('detail');

            const loadingBadge = document.getElementById('detailLoadingBadge');
            loadingBadge.classList.remove('hidden');

            const detailTitle = document.getElementById('detailTitle');
            detailTitle.textContent = 'Laddar pass...';
            detailTitle.removeAttribute('title');
            document.getElementById('detailSummaryBox').textContent = 'Hämtar fullständig data från Intervals.icu...';
            document.getElementById('block1Grid').innerHTML = '';
            document.getElementById('block2Grid').innerHTML = '';
            document.getElementById('kmSplitsTableBody').innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-500">Hämtar...</td></tr>';
            document.getElementById('intervalsSplitsTableBody').innerHTML = '<tr><td colspan="9" class="p-4 text-center text-slate-500">Hämtar...</td></tr>';

            try {
                const streamTypes = 'time,distance,heartrate,velocity_smooth,cadence,stance_time,stance_time_balance';
                const [actRes, streamRes] = await Promise.all([
                    fetch(`https://intervals.icu/api/v1/activity/${activityId}`, { headers: { 'Authorization': authHeader } }),
                    fetch(`https://intervals.icu/api/v1/activity/${activityId}/streams.json?types=${streamTypes}`, { headers: { 'Authorization': authHeader } })
                ]);

                const act = actRes.ok ? await actRes.json() : appState.activities.find(a => String(a.id) === String(activityId));
                const streams = streamRes.ok ? await streamRes.json() : null;
                appState.currentStreams = streams;
                const streamStats = computeStreamAverages(streams);

                if (act) {
                    renderActivityOverviewAndBlocks(act, streamStats);
                    populateActivityNotesEditor(act);

                    renderPlanVsOutcome(act);

                    let intervals = act.icu_intervals || act.laps || act.splits_metric || act.intervals || [];
                    if (!intervals.length) {
                        const ivRes = await fetch(`https://intervals.icu/api/v1/activity/${activityId}/intervals`, { headers: { 'Authorization': authHeader } });
                        if (ivRes.ok) {
                            const ivData = await ivRes.json();
                            intervals = Array.isArray(ivData) ? ivData : (ivData.icu_intervals || []);
                        }
                    }
                    renderIntervalsTable(intervals, act, streams);
                }

                if (streams) {
                    renderDetailCharts(streams, act);
                    renderKmSplits(streams, act);
                } else {
                    document.getElementById('kmSplitsTableBody').innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-500">Ingen GPS/strömningsdata tillgänglig.</td></tr>';
                }
            } catch (err) {
                console.error("Fel vid hämtning av passdetaljer:", err);
                document.getElementById('detailSummaryBox').textContent = 'Kunde inte hämta fullständig data för aktiviteten.';
            } finally {
                loadingBadge.classList.add('hidden');
                if (window.lucide) lucide.createIcons();
            }
        }

function navigateActivityDetail(direction) {
            const acts = appState.activities;
            if (!acts || !acts.length || !appState.currentDetailActivityId) return;

            const sorted = [...acts].sort((a, b) => new Date(b.start_date_local) - new Date(a.start_date_local));
            const currentIndex = sorted.findIndex(a => String(a.id) === String(appState.currentDetailActivityId));

            if (currentIndex === -1) return;

            const newIndex = currentIndex - direction;
            if (newIndex >= 0 && newIndex < sorted.length) {
                openActivityDetail(sorted[newIndex].id);
            } else {
                alert(direction > 0 ? 'Detta är det nyaste passet.' : 'Detta är det äldsta passet i listan.');
            }
        }

function renderActivityOverviewAndBlocks(act, streamStats = {}) {
    const date = String(act.start_date_local || '').slice(0, 16).replace('T', ' ');
    const detailDate = document.getElementById('detailDate');
    if (detailDate) detailDate.textContent = date;

    const cat = classifyActivity(act);
    const typeBadge = document.getElementById('detailTypeBadge');
    if (typeBadge) {
        typeBadge.textContent = act.type ? `${cat.label} (${act.type})` : cat.label;
        typeBadge.className = `px-2 py-0.5 text-[10px] font-semibold rounded-full ${cat.badgeClass}`;
    }

    const detailTitle = document.getElementById('detailTitle');
    const fullTitle = act.name || 'Träningspass';
    if (detailTitle) {
        detailTitle.textContent = fullTitle;
        detailTitle.title = fullTitle;
    }

    const targets = getWorkoutTargets(act);
    const dynamicHint = document.getElementById('dynamicTargetsHint');
    if (dynamicHint) {
        dynamicHint.textContent = targets.maxGct > 0
            ? `Mål (${targets.label}): Kadens ≥ ${targets.minCadence} spm | GCT ≤ ${targets.maxGct} ms`
            : `Aktivitetstyp: ${cat.label}`;
    }

    const categoryBadge = document.getElementById('detailWorkoutCategoryBadge');
    if (categoryBadge) categoryBadge.textContent = targets.label;

    const distStr = act.distance ? `${(act.distance / 1000).toFixed(2)} km` : '0 km';
    const durStr = typeof formatDuration === 'function' ? formatDuration(act.moving_time) : '-';
    const paceStr = typeof formatPace === 'function' ? formatPace(act.average_speed) : '-';
    const hrStr = act.average_heartrate ? `${Math.round(act.average_heartrate)} bpm (max ${act.max_heartrate || '-'})` : 'ingen pulsdata';
    const loadStr = act.icu_training_load ? `Träningsbelastning: ${Math.round(act.icu_training_load)}` : '';
    const cleanDescription = typeof stripActivityFeelingMarker === 'function' ? stripActivityFeelingMarker(act.description || '') : (act.description || '');
    const descNote = cleanDescription ? `<br><span class="text-slate-400 italic mt-1 block">"${cleanDescription}"</span>` : '';
    const summary = document.getElementById('detailSummaryBox');
    if (summary) {
        summary.innerHTML = `
            Ett pass på <strong>${distStr}</strong> under <strong>${durStr}</strong> med ett snittempo på <strong>${paceStr}</strong> och en medelpuls på <strong>${hrStr}</strong>. ${loadStr}
            ${descNote}
        `;
    }

    const cadenceVal = act.average_cadence ? Math.round(act.average_cadence * 2) : 0;
    const cadenceColor = targets.minCadence > 0 && cadenceVal > 0
        ? (cadenceVal >= targets.minCadence ? 'text-emerald-400' : 'text-rose-400')
        : 'text-white';
    const gctVal = act.avg_stance_time || act.stance_time || streamStats.avgGct || 0;
    const gctColor = gctVal > 0 ? getGctColorClass(gctVal, targets.maxGct) : 'text-slate-400';
    const balVal = act.avg_stance_time_balance || act.stance_time_balance || streamStats.avgBal || 0;
    const balInfo = typeof formatBalancePair === 'function' ? formatBalancePair(balVal) : { text: '-', color: 'text-white' };

    let stepLenVal = act.avg_step_length || act.step_length || streamStats.avgStepLen || 0;
    if (!stepLenVal && act.average_speed > 0 && cadenceVal > 0) {
        stepLenVal = act.average_speed / (cadenceVal / 60);
    }

    const block1Config = [
        { label: 'Distans', icon: 'footprints', color: 'emerald', value: act.distance ? (act.distance / 1000).toFixed(2) + ' km' : '-' },
        { label: 'Medelpuls', icon: 'heart', color: 'rose', value: act.average_heartrate ? Math.round(act.average_heartrate) + ' bpm' : '-' },
        { label: 'Snittempo', icon: 'gauge', color: 'sky', value: typeof formatPace === 'function' ? formatPace(act.average_speed) : '-' },
        { label: 'Maxtempo', icon: 'zap', color: 'amber', value: typeof formatPace === 'function' ? formatPace(act.max_speed) : '-' },
        { label: 'Maxpuls', icon: 'activity', color: 'rose', value: act.max_heartrate ? Math.round(act.max_heartrate) + ' bpm' : '-' },
        { label: 'Snittkadens', icon: 'disc', color: 'indigo', customClass: cadenceColor, value: cadenceVal > 0 ? `${cadenceVal} spm` : '-' },
        { label: 'Höjdmeter (+)', icon: 'trending-up', color: 'emerald', value: act.total_elevation_gain != null ? Math.round(act.total_elevation_gain) + ' m' : '-' },
        { label: 'Höjdmeter (-)', icon: 'trending-down', color: 'rose', value: act.total_elevation_loss != null ? Math.round(act.total_elevation_loss) + ' m' : '-' },
        { label: 'Medelstegslängd', icon: 'maximize-2', color: 'purple', value: stepLenVal > 0 ? (stepLenVal > 3 ? (stepLenVal / 1000).toFixed(2) + ' m' : stepLenVal.toFixed(2) + ' m') : '-' }
    ];

    const block2Config = [
        { label: 'Kalorier', icon: 'flame', color: 'amber', value: act.calories ? Math.round(act.calories) + ' kcal' : '-' },
        { label: 'Training Load', icon: 'bar-chart-3', color: 'indigo', value: act.icu_training_load ? Math.round(act.icu_training_load) : '-' },
        { label: 'Intensitet (IF)', icon: 'activity', color: 'sky', value: act.icu_intensity ? act.icu_intensity.toFixed(2) : '-' },
        { label: 'Fatigue (ATL)', icon: 'battery-charging', color: 'rose', value: act.icu_atl ? Math.round(act.icu_atl) : '-' },
        { label: 'Fitness (CTL)', icon: 'shield', color: 'emerald', value: act.icu_ctl ? Math.round(act.icu_ctl) : '-' },
        { label: 'Ansträngning (RPE)', icon: 'sliders', color: 'amber', value: act.icu_rpe ? act.icu_rpe + ' / 10' : '-' },
        { label: 'Känsla', icon: 'smile', color: 'emerald', value: act.feel ? act.feel + ' / 5' : '-' },
        { label: 'GCT (MS)', icon: 'clock', color: 'amber', customClass: gctColor, value: gctVal > 0 ? Math.round(gctVal) + ' ms' : '-' },
        { label: 'GCT-Balans (Vä/Hö)', icon: 'scale', color: 'emerald', customClass: balInfo.color, value: balInfo.text }
    ];

    const renderBlockCards = (config, containerId) => {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = config.map(item => {
            const textClass = item.customClass || 'text-white';
            return `
                <div class="detail-metric-card bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
                    <div class="p-2.5 bg-${item.color}-500/10 text-${item.color}-400 rounded-xl border border-${item.color}-500/20 shrink-0">
                        <i data-lucide="${item.icon}" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-[11px] font-medium text-slate-400 truncate">${item.label}</p>
                        <h4 class="text-sm font-bold ${textClass} truncate mt-0.5">${item.value}</h4>
                    </div>
                </div>
            `;
        }).join('');
    };

    renderBlockCards(block1Config, 'block1Grid');
    renderBlockCards(block2Config, 'block2Grid');
}

function populateActivityNotesEditor(act) {
    const textarea = document.getElementById('activityNotesTextarea');
    const statusEl = document.getElementById('activityNotesStatus');
    if (!textarea) return;

    const description = (act && typeof act.description === 'string') ? act.description : '';
    textarea.value = stripActivityFeelingMarker(description);
    populateActivityFeelingEditor(description, act);
    if (statusEl) {
        statusEl.textContent = '';
        statusEl.classList.add('hidden');
    }
}

function stripActivityFeelingMarker(description) {
    return String(description || '')
        .replace(/\n*\[Passkänning\][\s\S]*$/, '')
        .trim();
}

function parseActivityFeeling(description) {
    const text = String(description || '');
    const match = text.match(/\[Passkänning\]\s*Vad\/Hälsena:\s*(\d+)\/10,\s*Knä\/ITB:\s*(\d+)\/10,\s*Höft\/Säte:\s*(\d+)\/10,\s*Fot\/Benhinna:\s*(\d+)\/10,\s*RPE:\s*(\d+)\/10,\s*Känsla:\s*(\d+)\/5\.?\s*(.*)$/s);
    if (!match) return null;
    return {
        calf: Number(match[1]),
        knee: Number(match[2]),
        hip: Number(match[3]),
        foot: Number(match[4]),
        rpe: Number(match[5]),
        feel: Number(match[6]),
        notes: match[7].trim()
    };
}

function populateActivityFeelingEditor(description, act) {
    const parsed = parseActivityFeeling(description);
    document.getElementById('inputActivityCalf').value = parsed ? parsed.calf : 0;
    document.getElementById('inputActivityKnee').value = parsed ? parsed.knee : 0;
    document.getElementById('inputActivityHip').value = parsed ? parsed.hip : 0;
    document.getElementById('inputActivityFoot').value = parsed ? parsed.foot : 0;
    document.getElementById('inputActivityRpe').value = parsed ? parsed.rpe : (act?.icu_rpe || act?.perceived_exertion || 5);
    document.getElementById('inputActivityFeel').value = parsed ? parsed.feel : (act?.feel || 3);
    document.getElementById('inputActivityFeelingNotes').value = parsed ? parsed.notes : '';
    updateActivityFeelingDisplay();
}

function updateActivityFeelingDisplay() {
    document.getElementById('valActivityCalf').textContent = `${document.getElementById('inputActivityCalf').value} / 10`;
    document.getElementById('valActivityKnee').textContent = `${document.getElementById('inputActivityKnee').value} / 10`;
    document.getElementById('valActivityHip').textContent = `${document.getElementById('inputActivityHip').value} / 10`;
    document.getElementById('valActivityFoot').textContent = `${document.getElementById('inputActivityFoot').value} / 10`;
    document.getElementById('valActivityRpe').textContent = `${document.getElementById('inputActivityRpe').value} / 10`;
    document.getElementById('valActivityFeel').textContent = `${document.getElementById('inputActivityFeel').value} / 5`;
}

function buildActivityFeelingMarker() {
    const calf = document.getElementById('inputActivityCalf').value;
    const knee = document.getElementById('inputActivityKnee').value;
    const hip = document.getElementById('inputActivityHip').value;
    const foot = document.getElementById('inputActivityFoot').value;
    const rpe = document.getElementById('inputActivityRpe').value;
    const feel = document.getElementById('inputActivityFeel').value;
    const notes = document.getElementById('inputActivityFeelingNotes').value.trim();
    return `[Passkänning] Vad/Hälsena: ${calf}/10, Knä/ITB: ${knee}/10, Höft/Säte: ${hip}/10, Fot/Benhinna: ${foot}/10, RPE: ${rpe}/10, Känsla: ${feel}/5. ${notes}`.trim();
}

async function saveActivityFeelingToIntervals() {
    const activityId = appState.currentDetailActivityId;
    const statusEl = document.getElementById('activityFeelingStatus');
    const btn = document.getElementById('saveActivityFeelingBtn');
    const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
    if (!activityId) return;
    if (!apiKey) {
        openSettingsModal();
        return;
    }

    const notesTextarea = document.getElementById('activityNotesTextarea');
    const cleanDescription = stripActivityFeelingMarker(notesTextarea ? notesTextarea.value : '');
    const marker = buildActivityFeelingMarker();
    const newDescription = cleanDescription ? `${cleanDescription}\n\n${marker}` : marker;
    const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
    const feel = Number(document.getElementById('inputActivityFeel').value);
    const rpe = Number(document.getElementById('inputActivityRpe').value);

    if (btn) btn.disabled = true;
    if (statusEl) {
        statusEl.textContent = 'Sparar känning till Intervals.icu...';
        statusEl.className = 'text-[11px] text-slate-400';
    }

    try {
        const res = await fetch(`https://intervals.icu/api/v1/activity/${activityId}`, {
            method: 'PUT',
            headers: {
                'Authorization': authHeader,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                description: newDescription,
                feel: feel,
                perceived_exertion: rpe
            })
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`HTTP ${res.status}: ${errText}`);
        }

        const updatedAct = await res.json();
        intervalsCache.clearPrefix('activities:');
        const idx = (appState.activities || []).findIndex(a => String(a.id) === String(activityId));
        if (idx !== -1) {
            appState.activities[idx] = { ...appState.activities[idx], ...updatedAct, description: newDescription, feel: feel, perceived_exertion: rpe };
        }
        if (notesTextarea) notesTextarea.value = cleanDescription;
        renderActivityOverviewAndBlocks(
            idx !== -1 ? appState.activities[idx] : { ...updatedAct, description: newDescription, feel: feel, perceived_exertion: rpe },
            typeof computeStreamAverages === 'function' ? computeStreamAverages(appState.currentStreams) : {}
        );
        if (statusEl) {
            statusEl.textContent = '✅ Passkänningen har sparats!';
            statusEl.className = 'text-[11px] text-emerald-400 font-semibold';
        }
    } catch (err) {
        console.error('Fel vid sparande av passkänning:', err);
        if (statusEl) {
            statusEl.textContent = `Kunde inte spara: ${err.message}`;
            statusEl.className = 'text-[11px] text-rose-400';
        }
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function pasteClipboardToActivityNotes() {
    const textarea = document.getElementById('activityNotesTextarea');
    const statusEl = document.getElementById('activityNotesStatus');
    if (!textarea) return;

    try {
        if (!navigator.clipboard || !navigator.clipboard.readText) {
            textarea.focus();
            if (statusEl) {
                statusEl.textContent = 'Tryck Ctrl+V (eller Cmd+V) i rutan för att klistra in.';
                statusEl.className = 'text-[11px] text-amber-400';
                statusEl.classList.remove('hidden');
            }
            return;
        }

        const clipText = (await navigator.clipboard.readText() || '').trim();
        if (!clipText) {
            if (statusEl) {
                statusEl.textContent = 'Urklippet var tomt.';
                statusEl.className = 'text-[11px] text-amber-400';
                statusEl.classList.remove('hidden');
            }
            return;
        }

        const current = textarea.value.trim();
        textarea.value = current ? `${current}\n\n${clipText}` : clipText;
        textarea.focus();

        if (statusEl) {
            statusEl.textContent = 'Inklistrat från urklipp – klicka på "Spara till passet" för att lagra i Intervals.icu.';
            statusEl.className = 'text-[11px] text-indigo-300';
            statusEl.classList.remove('hidden');
        }
    } catch (_) {
        textarea.focus();
        if (statusEl) {
            statusEl.textContent = 'Webbläsaren blockerade automatisk läsning av urklipp – tryck Ctrl+V / Cmd+V direkt i rutan.';
            statusEl.className = 'text-[11px] text-amber-400';
            statusEl.classList.remove('hidden');
        }
    }
}

async function saveActivityNotesToIntervals() {
    const activityId = appState.currentDetailActivityId;
    const textarea = document.getElementById('activityNotesTextarea');
    const statusEl = document.getElementById('activityNotesStatus');
    const btn = document.getElementById('saveActivityNotesBtn');

    if (!activityId || !textarea) return;

    const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
    if (!apiKey) {
        openSettingsModal();
        return;
    }

    const idxBeforeSave = (appState.activities || []).findIndex(a => String(a.id) === String(activityId));
    const existingDescription = idxBeforeSave !== -1 ? String(appState.activities[idxBeforeSave].description || '') : '';
    const existingMarkerMatch = existingDescription.match(/\n*\[Passkänning\][\s\S]*$/);
    const cleanNewDescription = stripActivityFeelingMarker(textarea.value);
    const newDescription = existingMarkerMatch
        ? (cleanNewDescription ? `${cleanNewDescription}\n\n${existingMarkerMatch[0].trim()}` : existingMarkerMatch[0].trim())
        : cleanNewDescription;
    const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);

    if (btn) btn.disabled = true;
    if (statusEl) {
        statusEl.textContent = 'Sparar anteckning till Intervals.icu...';
        statusEl.className = 'text-[11px] text-slate-400';
        statusEl.classList.remove('hidden');
    }

    try {
        const res = await fetch(`https://intervals.icu/api/v1/activity/${activityId}`, {
            method: 'PUT',
            headers: {
                'Authorization': authHeader,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ description: newDescription })
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`HTTP ${res.status}: ${errText}`);
        }

        const updatedAct = await res.json();

        intervalsCache.clearPrefix('activities:');
        // Uppdatera lokal cache så sammanfattningen visas direkt utan omladdning
        const idx = (appState.activities || []).findIndex(a => String(a.id) === String(activityId));
        if (idx !== -1) {
            appState.activities[idx] = { ...appState.activities[idx], ...updatedAct, description: newDescription };
        }

        renderActivityOverviewAndBlocks(
            idx !== -1 ? appState.activities[idx] : { ...updatedAct, description: newDescription },
            typeof computeStreamAverages === 'function' ? computeStreamAverages(appState.currentStreams) : {}
        );

        if (statusEl) {
            statusEl.textContent = '✅ Sparat på passet i Intervals.icu!';
            statusEl.className = 'text-[11px] text-emerald-400 font-semibold';
            statusEl.classList.remove('hidden');
        }
    } catch (err) {
        console.error('Fel vid sparande av passanteckning:', err);
        if (statusEl) {
            statusEl.textContent = `Kunde inte spara: ${err.message}`;
            statusEl.className = 'text-[11px] text-rose-400';
            statusEl.classList.remove('hidden');
        }
    } finally {
        if (btn) btn.disabled = false;
        if (window.lucide) lucide.createIcons();
    }
}

function extractStatFromStreams(streams, startTime, endTime, streamName) {
            if (!streams) return null;
            const getStream = (type) => {
                if (Array.isArray(streams)) {
                    const found = streams.find(s => s.type === type);
                    return found ? found.data : null;
                }
                return streams[type] || null;
            };

            const timeArr = getStream('time');
            const targetArr = getStream(streamName);
            if (!timeArr || !targetArr) return null;

            let sum = 0, count = 0;
            for (let i = 0; i < timeArr.length; i++) {
                const t = timeArr[i];
                if (t >= startTime && t <= endTime) {
                    const val = targetArr[i];
                    if (val !== null && val !== undefined && val > 0) { sum += val; count++; }
                }
            }
            return count > 0 ? sum / count : null;
        }

function determineIntervalType(iv, avgSpeed) {
            const label = (iv.label || iv.name || '').toLowerCase();
            const type = (iv.type || '').toUpperCase();

            if (type === 'RECOVERY' || label.includes('vila') || label.includes('rest') || label.includes('cooldown') || label.includes('gång') || label.includes('walk') || label.includes('jog')) {
                return { text: label.includes('vila') || label.includes('rest') ? 'Vila' : 'Gång / Vila', badge: 'bg-sky-500/20 text-sky-400 border border-sky-500/30', isRunning: false };
            }
            if (avgSpeed < 1.4 && iv.distance < 100) return { text: 'Stillastående', badge: 'bg-slate-700 text-slate-400', isRunning: false };
            if (avgSpeed < 2.0 && (label.includes('walk') || label.includes('gång'))) return { text: 'Gång', badge: 'bg-sky-500/20 text-sky-400 border border-sky-500/30', isRunning: false };
            if (avgSpeed > 0 && avgSpeed < 2.15) return { text: 'Gång / Vila', badge: 'bg-sky-500/20 text-sky-400 border border-sky-500/30', isRunning: false };
            return { text: iv.label || iv.name || 'Löpning', badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/20', isRunning: true };
        }

function renderDetailCharts(streams, act) {
            const getStream = (type) => {
                if (!streams) return null;
                if (Array.isArray(streams)) {
                    const found = streams.find(s => s.type === type);
                    return found ? found.data : null;
                }
                return streams[type] || null;
            };

            const timeData = getStream('time') || [];
            const hrData = getStream('heartrate');
            const velData = getStream('velocity_smooth');
            const gctData = getStream('stance_time');
            const gctBalData = getStream('stance_time_balance');

            const targets = getWorkoutTargets(act);
            const maxGctTarget = targets.maxGct;
            const hasGct = gctData && gctData.some(v => v > 0);
            const hasGctBal = gctBalData && gctBalData.some(v => v > 0);

            const step = Math.max(1, Math.floor(timeData.length / 300));
            const labels = [];
            const sampledHr = [], sampledPace = [], sampledGct = [], sampledGctBal = [];
            const targetLineData = [], atLineData = [], fatmaxLineData = [];

            for (let i = 0; i < timeData.length; i += step) {
                const mins = Math.floor(timeData[i] / 60);
                const secs = timeData[i] % 60;
                labels.push(`${mins}:${secs < 10 ? '0' : ''}${secs}`);

                if (hrData) sampledHr.push(hrData[i]);
                if (velData) {
                    const v = velData[i];
                    const paceMin = (v && v > 1.3) ? Number((1000 / v / 60).toFixed(2)) : null;
                    sampledPace.push(paceMin);
                }
                if (gctData) sampledGct.push(gctData[i] > 0 ? gctData[i] : null);
                if (gctBalData) sampledGctBal.push(gctBalData[i] > 0 ? gctBalData[i] : null);
                targetLineData.push(maxGctTarget);
                atLineData.push(142);
                fatmaxLineData.push(124);
            }

            const buildLineChart = (canvasId, label, dataArr, color, reverseY = false, hasData = true, extraDatasets = []) => {
                const ctx = document.getElementById(canvasId);
                if (!ctx) return;
                if (detailChartInstances[canvasId]) detailChartInstances[canvasId].destroy();

                const datasets = [{ label, data: dataArr || [], borderColor: color, backgroundColor: color + '20', borderWidth: 1.5, pointRadius: 0, fill: true, tension: 0.2 }, ...extraDatasets];

                detailChartInstances[canvasId] = new Chart(ctx.getContext('2d'), {
                    type: 'line',
                    data: { labels, datasets },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: { legend: { display: extraDatasets.length > 0, align: 'start' } },
                        scales: {
                            x: { ticks: { color: '#64748b', maxTicksLimit: 8, font: { size: 10 } }, grid: { display: false } },
                            y: { reverse: reverseY, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: '#1e293b' } }
                        }
                    }
                });
            };

            const hrExtra = [
                { label: 'Anaerob Tröskel (AT: 142 bpm)', data: atLineData, borderColor: '#ef4444', borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, fill: false },
                { label: 'FatMax (124 bpm)', data: fatmaxLineData, borderColor: '#10b981', borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, fill: false }
            ];
            const gctExtra = maxGctTarget > 0 ? [{ label: `Max GCT (${maxGctTarget} ms)`, data: targetLineData, borderColor: '#ef4444', borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, fill: false }] : [];

            buildLineChart('detailHrChart', 'Puls (bpm)', sampledHr, '#f43f5e', false, true, hrExtra);
            buildLineChart('detailPaceChart', 'Tempo (min/km)', sampledPace, '#38bdf8', true, true);
            buildLineChart('detailGctChart', 'GCT (ms)', sampledGct, '#fbbf24', false, hasGct, gctExtra);
            buildLineChart('detailGctBalChart', 'GCT Balans (% Vänster)', sampledGctBal, '#10b981', false, hasGctBal);
        }

function renderKmSplits(streams, act) {
            const tbody = document.getElementById('kmSplitsTableBody');
            const targets = getWorkoutTargets(act);
            const getStream = (type) => {
                if (!streams) return null;
                if (Array.isArray(streams)) {
                    const found = streams.find(s => s.type === type);
                    return found ? found.data : null;
                }
                return streams[type] || null;
            };

            const timeData = getStream('time');
            const distData = getStream('distance');
            const hrData = getStream('heartrate');
            const cadData = getStream('cadence');
            const gctData = getStream('stance_time');
            const gctBalData = getStream('stance_time_balance');

            if (!timeData || !distData || distData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-500">Saknar distansström.</td></tr>';
                return;
            }

            const splits = [];
            let currentKm = 1;
            let startIdx = 0;

            for (let i = 1; i < distData.length; i++) {
                if (distData[i] >= currentKm * 1000 || i === distData.length - 1) {
                    const segmentDist = distData[i] - distData[startIdx];
                    const segmentTime = timeData[i] - timeData[startIdx];

                    if (segmentDist > 50) {
                        let hrSum = 0, hrCount = 0;
                        let cadSum = 0, cadCount = 0;
                        let gctSum = 0, gctCount = 0;
                        let balSum = 0, balCount = 0;

                        for (let j = startIdx; j <= i; j++) {
                            if (hrData && hrData[j] > 0) { hrSum += hrData[j]; hrCount++; }
                            if (cadData && cadData[j] > 0) { cadSum += cadData[j] * 2; cadCount++; }
                            if (gctData && gctData[j] > 0) { gctSum += gctData[j]; gctCount++; }
                            if (gctBalData && gctBalData[j] > 0) { balSum += gctBalData[j]; balCount++; }
                        }

                        const avgSpeed = segmentDist / segmentTime;
                        const labelKm = (i === distData.length - 1 && distData[i] < currentKm * 1000) ? (distData[i] / 1000).toFixed(2) : `${currentKm}`;
                        const avgGct = gctCount > 0 ? gctSum / gctCount : 0;
                        const gctClass = avgGct > 0 ? getGctColorClass(avgGct, targets.maxGct) : 'text-slate-400';
                        const avgLeft = balCount > 0 ? (balSum / balCount) : 0;
                        const balInfo = formatBalancePair(avgLeft);

                        splits.push({
                            km: labelKm,
                            pace: formatPace(avgSpeed),
                            paceSeconds: segmentDist > 0 ? 1000 / avgSpeed : 0,
                            hr: hrCount > 0 ? Math.round(hrSum / hrCount) : '-',
                            cad: cadCount > 0 ? Math.round(cadSum / cadCount) : '-',
                            gctText: avgGct > 0 ? Math.round(avgGct) : '-',
                            gctClass,
                            balPairText: balInfo.text,
                            balPairColor: balInfo.color,
                            balDiffText: (() => {
                                const diff = avgLeft > 0 ? Math.round((2 * avgLeft - 100) * 10) / 10 : null;
                                return diff === null ? '-' : `${diff > 0 ? '+' : ''}${diff}`;
                            })(),
                            balDiffColor: avgLeft >= 50 ? 'text-emerald-400' : (avgLeft > 0 ? 'text-sky-400' : 'text-slate-400')
                        });
                    }
                    startIdx = i;
                    currentKm++;
                }
            }

            if (!splits.length) {
                tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-500">För kort distans för splits.</td></tr>';
                document.getElementById('detailSplitBars').innerHTML = '<div class="text-xs text-slate-500 py-3">För kort distans för deltider.</div>';
                return;
            }

            tbody.innerHTML = splits.map(s => `
                <tr role="row" class="border-b border-slate-800 hover:bg-slate-800/40">
                    <td data-label="KM" class="p-2.5 font-bold text-white">${s.km}</td>
                    <td data-label="Tempo" class="p-2.5 text-sky-400">${s.pace.replace(' /km', '')}</td>
                    <td data-label="Puls" class="p-2.5 text-rose-400">${typeof s.hr === 'number' ? s.hr : s.hr}</td>
                    <td data-label="Kadens" class="p-2.5 text-slate-300">${s.cad}</td>
                    <td data-label="GCT" class="p-2.5 ${s.gctClass}">${s.gctText}</td>
                    <td data-label="GCT-balans" class="p-2.5 ${s.balPairColor}">${s.balPairText}</td>
                </tr>
            `).join('');

            renderDetailSplitBars(splits);
        }

function renderDetailSplitBars(splits) {
            const container = document.getElementById('detailSplitBars');
            if (!container || !splits || !splits.length) return;

            const paceValues = splits
                .map(s => s.paceSeconds)
                .filter(v => Number.isFinite(v) && v > 0);
            if (!paceValues.length) {
                container.innerHTML = '<div class="text-xs text-slate-500 py-3">Ingen tempo-data tillgänglig.</div>';
                return;
            }

            const minPace = Math.min(...paceValues);
            const maxPace = Math.max(...paceValues);
            const paceRange = Math.max(1, maxPace - minPace);

            container.innerHTML = `
                <div class="detail-split-bar-row detail-split-header">
                    <div>Km</div>
                    <div>Tempo /km</div>
                    <div class="text-right">Kadens</div>
                    <div class="text-right">GCT</div>
                    <div class="text-right">Vä-Hö</div>
                </div>
                ${splits.map(s => {
                    const pacePosition = s.paceSeconds
                        ? ((s.paceSeconds - minPace) / paceRange)
                        : 0;
                    const width = Math.round(42 + (pacePosition * 48));
                    const kmLabel = s.km.replace(/^Km\s*/i, '').replace(/\s*km$/i, '');
                    return `
                        <div class="detail-split-bar-row">
                            <div class="font-bold text-white">${kmLabel}</div>
                            <div class="detail-split-pace-track">
                                <div class="detail-split-pace-fill" style="width:${width}%"></div>
                                <div class="detail-split-pace-text">${s.pace.replace(' /km', '')}</div>
                            </div>
                            <div class="detail-split-metric text-slate-300">${s.cad}</div>
                            <div class="detail-split-metric ${s.gctClass}">${s.gctText}</div>
                            <div class="detail-split-metric ${s.balDiffColor}">${s.balDiffText}</div>
                        </div>
                    `;
                }).join('')}
            `;
        }

function renderIntervalsTable(intervals, act, streams) {
            const tbody = document.getElementById('intervalsSplitsTableBody');
            const targets = getWorkoutTargets(act);

            if (!intervals || !intervals.length) {
                tbody.innerHTML = '<tr><td colspan="9" class="p-4 text-center text-slate-500">Inga varv eller intervaller registrerade.</td></tr>';
                return;
            }

            tbody.innerHTML = intervals.map((iv) => {
                const avgSpeed = iv.average_speed || (iv.distance && iv.moving_time ? iv.distance / iv.moving_time : 0);
                const typeInfo = determineIntervalType(iv, avgSpeed);
                const typeBadge = `<span class="px-2 py-0.5 rounded text-[10px] font-semibold ${typeInfo.badge}">${typeInfo.text}</span>`;

                const dist = iv.distance ? (iv.distance / 1000).toFixed(2) : '-';
                const time = formatDuration(iv.moving_time || iv.elapsed_time || iv.time);
                const pace = formatPace(avgSpeed).replace(' /km', '');
                const avgHr = iv.average_heartrate ? Math.round(iv.average_heartrate) : '-';
                const maxHr = iv.max_heartrate ? Math.round(iv.max_heartrate) : '-';
                const cad = iv.average_cadence ? Math.round(iv.average_cadence * 2) : '-';
                
                let gctVal = iv.avg_stance_time || iv.stance_time || 0;
                if (!gctVal && streams && iv.start_time !== undefined) {
                    gctVal = extractStatFromStreams(streams, iv.start_time, iv.end_time, 'stance_time');
                }

                const gctText = gctVal > 0 ? Math.round(gctVal) : '-';
                const gctClass = (typeInfo.isRunning && gctVal > 0) ? getGctColorClass(gctVal, targets.maxGct) : 'text-slate-400';
                const balRaw = iv.avg_stance_time_balance || iv.stance_time_balance || 0;
                const balanceInfo = formatBalancePair(balRaw);

                return `
                    <tr role="row" class="border-b border-slate-800 hover:bg-slate-800/40">
                        <td data-label="Typ" class="p-2.5 font-bold">${typeBadge}</td>
                        <td data-label="Distans" class="p-2.5 text-white">${dist}</td>
                        <td data-label="Tid" class="p-2.5 text-slate-300">${time}</td>
                        <td data-label="Tempo" class="p-2.5 text-sky-400 font-semibold">${pace}</td>
                        <td data-label="Snittpuls" class="p-2.5 text-rose-400">${avgHr}</td>
                        <td data-label="Maxpuls" class="p-2.5 text-slate-400">${maxHr}</td>
                        <td data-label="Kadens" class="p-2.5 text-slate-300">${cad}</td>
                        <td data-label="GCT" class="p-2.5 ${gctClass}">${gctText}</td>
                        <td data-label="GCT-Balans" class="p-2.5 ${balanceInfo.color}">${balanceInfo.text}</td>
                    </tr>
                `;
            }).join('');
        }

function extractNativeIcuCompliance(act) {
            if (!act || typeof act !== 'object') return null;
        
            const candidateNums = [
                act.compliance,
                act.icu_compliance,
                act.workout_compliance,
                act.compliance_pct,
                act.match_pct,
                act.icu_workout_compliance
            ];
        
            for (const val of candidateNums) {
                if (typeof val === 'number' && Number.isFinite(val)) {
                    return val <= 1 && val > 0 ? Math.round(val * 100) : Math.round(val);
                }
                if (typeof val === 'string' && val.trim() !== '') {
                    const parsed = parseFloat(val.replace('%', '').trim());
                    if (Number.isFinite(parsed)) {
                        return parsed <= 1 && parsed > 0 ? Math.round(parsed * 100) : Math.round(parsed);
                    }
                }
            }
        
            return null;
        }

async function fetchPlannedEventForActivity(act) {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const actDate = String(act?.start_date_local || '').slice(0, 10);
            if (!actDate || !apiKey || !athleteId) return null;
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const d = new Date(actDate + 'T12:00:00');
            const prevDay = new Date(d); prevDay.setDate(prevDay.getDate() - 1);
            const nextDay = new Date(d); nextDay.setDate(nextDay.getDate() + 1);
            const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        
            try {
                const res = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events?oldest=${fmt(prevDay)}&newest=${fmt(nextDay)}`, {
                    headers: { 'Authorization': authHeader }
                });
                if (!res.ok) return null;
                const events = await res.json();
                if (!Array.isArray(events)) return null;
        
                const pairedId = act?.paired_event_id ?? act?.planned_event_id ?? act?.event_id;
                if (pairedId != null) {
                    const directMatch = events.find(ev => String(ev?.id) === String(pairedId));
                    if (directMatch) return directMatch;
                }

                    const expectedExternalIds = [
                        act?.external_id,
                        act?.paired_external_id,
                        act?.planned_external_id
                    ].filter(Boolean).map(String);
                    if (expectedExternalIds.length) {
                        const externalMatch = events.find(ev =>
                            expectedExternalIds.includes(String(ev?.external_id || '')) ||
                            expectedExternalIds.includes(String(ev?.uid || ''))
                        );
                        if (externalMatch) return externalMatch;
                    }

                    const workoutId = act?.workout_id ?? act?.icu_workout_id;
                    if (workoutId != null) {
                        const workoutMatch = events.find(ev => String(ev?.workout_id || '') === String(workoutId));
                        if (workoutMatch) return workoutMatch;
                    }
        
                const candidates = events.filter(ev => {
                    const cat = String(ev?.category || '').toUpperCase();
                    return cat === 'WORKOUT' || cat === 'PLANNED' || Boolean(ev?.workout_doc) || Boolean(ev?.description);
                });
                if (!candidates.length) return null;
        
                const exactDate = candidates.filter(ev => String(ev?.start_date_local || '').slice(0, 10) === actDate);
                const pool = exactDate.length ? exactDate : candidates;
        
                const actName = String(act?.name || '').toLowerCase();
                const scored = pool.map(ev => {
                    let score = 0;
                    const evName = String(ev?.name || '').toLowerCase();
                    if (String(ev?.start_date_local || '').slice(0, 10) === actDate) score += 10;
                    if (actName && evName && (actName.includes(evName) || evName.includes(actName))) score += 8;
                    if (act?.type && ev?.type && String(act.type).toLowerCase() === String(ev.type).toLowerCase()) score += 4;
                    return { ev, score };
                }).sort((a, b) => b.score - a.score);
        
                return scored[0]?.ev || null;
            } catch (_) {
                return null;
            }
        }

function extractPlannedMetrics(ev) {
            if (!ev) return { plannedMinutes: 0, plannedLoad: 0, sourceLabel: '' };
            const doc = ev.workout_doc || {};
            let sec = Number(doc.duration || ev.duration || ev.moving_time || ev.elapsed_time || 0);
            if (sec > 0 && sec < 1000 && ev.duration == null) sec = sec;
            if (!sec && typeof ev.description === 'string') {
                const matches = [...ev.description.matchAll(/(\d+)\s*m\b/gi)];
                sec = matches.reduce((sum, m) => sum + parseInt(m[1], 10) * 60, 0);
            }
            const plannedMinutes = sec > 0 ? Math.round(sec / 60) : 0;
            const plannedLoad = Number(ev.icu_training_load || doc.icu_training_load || 0);
            return {
                plannedMinutes,
                plannedLoad,
                sourceLabel: ev.name ? `Bokad: ${ev.name}` : 'Bokad i Intervals.icu'
            };
        }

async function renderPlanVsOutcome(act) {
            const container = document.getElementById('complianceContainer');
            const grid = document.getElementById('complianceGrid');
            if (!container || !grid) return;
        
            const actualLoad = Number(act?.icu_training_load || 0);
            const actualDuration = act?.moving_time ? Math.round(act.moving_time / 60) : 0;
        
            if (actualLoad <= 0 && actualDuration <= 0) {
                container.classList.add('hidden');
                return;
            }
        
            container.classList.remove('hidden');
        
            const plannedEvent = await fetchPlannedEventForActivity(act);
            const { plannedMinutes, plannedLoad, sourceLabel } = extractPlannedMetrics(plannedEvent);
            const nativeCompliance = extractNativeIcuCompliance(act);
        
            let complianceText = 'Inget bokat pass hittat i kalendern';
            let complianceColor = 'text-slate-400';
            let matchPct = null;
            let sourceTag = 'Fallback mot kalender';
        
            const avgHr = Number(act?.average_heartrate || 0);
            const name = `${act?.name || ''} ${plannedEvent?.name || ''}`.toLowerCase();
        
            if (nativeCompliance !== null) {
                matchPct = Math.max(0, Math.min(100, nativeCompliance));
                sourceTag = 'Intervals.icu compliance';
                if (matchPct >= 85) {
                    complianceText = 'Genomfört enligt plan';
                    complianceColor = 'text-emerald-400';
                } else if (matchPct >= 70) {
                    complianceText = 'Viss avvikelse mot plan';
                    complianceColor = 'text-amber-400';
                } else {
                    complianceText = 'Stor avvikelse mot plan';
                    complianceColor = 'text-rose-400';
                }
            } else if (plannedMinutes > 0 || plannedLoad > 0) {
                const notes = [];
                let durationScore = 100;
                let loadScore = 100;

                if (plannedMinutes > 0 && actualDuration > 0) {
                    const durDiffPct = Math.abs(actualDuration - plannedMinutes) / plannedMinutes;
                    durationScore = Math.max(0, 100 - durDiffPct * 100);
                    if (durDiffPct > 0.25) {
                        notes.push(actualDuration > plannedMinutes ? 'Längre än bokat' : 'Kortare än bokat');
                    }
                }
        
                if (plannedLoad > 0 && actualLoad > 0) {
                    const loadDiffPct = Math.abs(actualLoad - plannedLoad) / plannedLoad;
                    loadScore = Math.max(0, 100 - loadDiffPct * 100);
                    if (loadDiffPct > 0.25) {
                        notes.push(actualLoad > plannedLoad ? 'Högre belastning än bokat' : 'Lägre belastning än bokat');
                    }
                }

                let score;
                if (plannedMinutes > 0 && plannedLoad > 0) {
                    score = Math.round(durationScore * 0.6 + loadScore * 0.4);
                    sourceTag = 'Egen estimering: tid 60 % + belastning 40 %';
                } else if (plannedMinutes > 0) {
                    score = Math.round(durationScore);
                    sourceTag = 'Egen estimering: tid';
                } else {
                    score = Math.round(loadScore);
                    sourceTag = 'Egen estimering: belastning';
                }
        
                if (name.includes('fatmax') && avgHr > 125) {
                    score = Math.max(0, score - 10);
                    notes.push('För hög puls för FatMax');
                } else if ((name.includes('tröskel') || name.includes('tusingar') || name.includes('norska')) && avgHr > 0 && avgHr < 130) {
                    score = Math.max(0, score - 10);
                    notes.push('Lägre puls än tröskelmål');
                }
        
                matchPct = Math.max(0, Math.min(100, Math.round(score)));
        
                if (notes.length > 0) {
                    complianceText = notes.join(' · ');
                    complianceColor = matchPct >= 75 ? 'text-amber-400' : 'text-rose-400';
                } else if (matchPct >= 85) {
                    complianceText = 'Enligt bokat pass';
                    complianceColor = 'text-emerald-400';
                } else {
                    complianceText = 'Mindre avvikelse mot bokat pass';
                    complianceColor = 'text-amber-400';
                }
            }
        
            const pctColor = matchPct === null
                ? 'text-slate-400'
                : (matchPct >= 85 ? 'text-emerald-400' : (matchPct >= 70 ? 'text-amber-400' : 'text-rose-400'));
        
            const plannedSub = (plannedMinutes > 0 || plannedLoad > 0)
                ? `<div class="text-[11px] text-slate-400 mt-1">${sourceLabel}: ${plannedMinutes ? `${plannedMinutes} min` : '–'}${plannedLoad ? ` (${Math.round(plannedLoad)} TSS)` : ''}</div>`
                : `<div class="text-[11px] text-slate-500 mt-1">Ingen bokad plan att jämföra mot</div>`;
        
            const pctSub = matchPct !== null
                ? `<div class="text-[11px] text-slate-500 mt-1">Källa: ${sourceTag}</div>`
                : '';
        
            grid.innerHTML = `
                <div class="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                    <div class="text-[11px] text-slate-400">Faktisk Tid / Belastning</div>
                    <div class="text-sm font-bold text-white mt-1">${actualDuration} min (${Math.round(actualLoad)} TSS)</div>
                    ${plannedSub}
                </div>
                <div class="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                    <div class="text-[11px] text-slate-400">Utförandebedömning</div>
                    <div class="text-sm font-bold ${complianceColor} mt-1">${complianceText}</div>
                </div>
                <div class="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                    <div class="text-[11px] text-slate-400">Matchningsgrad</div>
                    <div class="text-sm font-bold ${pctColor} mt-1">${matchPct !== null ? `${matchPct}% Träffsäkerhet` : 'Ej jämförbart (inget bokat pass)'}</div>
                    ${pctSub}
                </div>
            `;
        }

function buildActivityCoachGeniePrompt(act, streamStats = {}) {
            if (!act) return 'Ingen passdata tillgänglig.';
            const dateStr = String(act.start_date_local || '').slice(0, 16).replace('T', ' ');
            const distKm = act.distance ? (act.distance / 1000).toFixed(2) : '0';
            const duration = typeof formatDuration === 'function' ? formatDuration(act.moving_time) : '-';
            const pace = typeof formatPace === 'function' ? formatPace(act.average_speed) : '-';
            const heartRate = act.average_heartrate ? `${Math.round(act.average_heartrate)} bpm` : '-';
            const questionInput = document.getElementById('coachGenieQuestionInput');
            const question = (questionInput?.value || '').trim();
            return [
                'Analysera följande pass från Intervals.icu:',
                `- Datum: ${dateStr}`,
                `- Namn: ${act.name || 'Träningspass'}`,
                `- Distans: ${distKm} km`,
                `- Tid: ${duration}`,
                `- Tempo: ${pace}`,
                `- Puls: ${heartRate}`,
                question ? `- Min fråga: ${question}` : '- Ingen specifik fråga angiven.'
            ].join('\n');
        }

function openActivityCoachGeniePrompt() {
            const actId = appState.currentDetailActivityId;
            const act = (appState.activities || []).find(a => String(a.id) === String(actId));
            const streamStats = typeof computeStreamAverages === 'function' ? computeStreamAverages(appState.currentStreams) : {};
        
            appState.customPromptBuilder = () => buildActivityCoachGeniePrompt(act, streamStats);
        
            const questionInput = document.getElementById('coachGenieQuestionInput');
            if (questionInput && !questionInput.value.trim()) {
                questionInput.placeholder = 't.ex. Hur tolererade hälsenan och GCT detta pass – och hur ska nästa pass styras?';
            }
        
            openCoachGeniePromptModal();
        }
