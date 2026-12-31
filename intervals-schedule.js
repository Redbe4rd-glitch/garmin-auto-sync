/* Extracted: schedule module */
async function generateAiWeeklySchedule() {
            const container = document.getElementById('weeklyScheduleContainer');
            const sendWholeBtn = document.getElementById('sendWholeScheduleBtn');
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            if (!appState.libraryWorkouts || appState.libraryWorkouts.length === 0) {
                await fetchLibraryWorkouts();
            }
        
            container.innerHTML = `<div class="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                <i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Hämtar planering och skapar varierat schema...
            </div>`;
            if (window.lucide) lucide.createIcons();
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const startOfWeek = getStartOfWeek(new Date());
            const endOfNextWeek = new Date(startOfWeek);
            endOfNextWeek.setDate(endOfNextWeek.getDate() + 13);
        
            const oldestStr = toLocalDateString(startOfWeek);
            const newestStr = toLocalDateString(endOfNextWeek);
        
            let scheduledEvents = [];
            try {
                const res = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events?oldest=${oldestStr}&newest=${newestStr}`, {
                    headers: { 'Authorization': authHeader }
                });
                if (res.ok) {
                    const data = await res.json();
                    scheduledEvents = Array.isArray(data) ? data : [];
                }
            } catch (e) {
                console.warn('Kunde inte hämta befintliga events:', e);
            }
        
            const todayStr = toLocalDateString();
            const dayNames = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];
        
            const calf = parseInt(document.getElementById('inputCalf').value, 10);
            const knee = parseInt(document.getElementById('inputKnee').value, 10);
            const hip = parseInt(document.getElementById('inputHip').value, 10);
            const foot = parseInt(document.getElementById('inputFoot').value, 10);
            const maxPain = Math.max(calf, knee, hip, foot);
        
            const analysis = appState.coachAnalysis || runCoachGenieAnalysis();
            const w = appState.wellnessMetrics;
            const isRedLight = (maxPain >= 3 || analysis.rhrDelta >= 4 || (w && w.sleepHours !== null && w.sleepHours < 5.5));
            const canTestRun = (!isRedLight && maxPain <= 1 && !analysis.biomechWarning);
            const planContext = buildWeeklyCoachPlanContext(analysis, maxPain, isRedLight);
            appState.lastWeeklyPlanContext = planContext;
        
            const usedTitles = new Set(scheduledEvents.map(ev => (ev.name || '').toLowerCase().trim()));
            const longRunUsedByWeek = new Map();
            const isExistingLongRun = (ev) => {
                const name = String(ev?.name || '').toLowerCase();
                const sport = detectSportType(ev?.name || '', ev?.description || '', ev?.type || '');
                const mins = typeof estimateWorkoutMinutes === 'function' ? estimateWorkoutMinutes(ev) : 0;
                return sport === 'Run' && (name.includes('långpass') || name.includes('90m') || name.includes('100m') || mins >= 60);
            };
        
            const baseWeekNum = getISOWeekNumber(startOfWeek);
            const seed = appState.scheduleVariationSeed || 0;
        
            let fullDaysList = [];
        
            for (let i = 0; i < 14; i++) {
                const dateObj = new Date(startOfWeek);
                dateObj.setDate(startOfWeek.getDate() + i);
                const dateStr = toLocalDateString(dateObj);
        
                if (dateStr < todayStr) continue;
        
                const isNextWeek = i >= 7;
                const weekOffset = isNextWeek ? 1 : 0;
                const activeWeekNum = baseWeekNum + weekOffset;
                const weekKey = `${dateObj.getFullYear()}-W${activeWeekNum}`;
                if (!longRunUsedByWeek.has(weekKey)) {
                    longRunUsedByWeek.set(weekKey, false);
                }
        
                const dayName = `${isNextWeek ? 'Nästa ' : ''}${dayNames[i % 7]}`;
                const dayEvents = scheduledEvents.filter(ev => String(ev.start_date_local || '').slice(0, 10) === dateStr);
        
                if (dayEvents.length > 0) {
                    dayEvents.forEach(ev => {
                        const detectedSport = detectSportType(ev.name, ev.description, ev.type);
                        if (isExistingLongRun(ev)) {
                            longRunUsedByWeek.set(weekKey, true);
                        }
                        fullDaysList.push({
                            dateStr,
                            dayName,
                            isNextWeek,
                            isExisting: true,
                            eventId: ev.id,
                            title: ev.name || 'Bokat pass',
                            sportType: detectedSport,
                            tag: `[${detectedSport}]`,
                            tagClass: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
                            desc: ev.description || 'Ingen beskrivning tillgänglig.'
                        });
                    });
                } else {
                    const weekState = {
                        usedTitles,
                        usedLongRun: Boolean(longRunUsedByWeek.get(weekKey))
                    };
        
                    let suggestion = getSmartDaySuggestion(
                        i % 7,
                        analysis,
                        maxPain,
                        canTestRun,
                        isRedLight,
                        activeWeekNum,
                        weekOffset,
                        seed,
                        usedTitles,
                        weekState
                    );
        
                    if (suggestion && suggestion.title) {
                        usedTitles.add(suggestion.title.toLowerCase().trim());
                        if (suggestion.workoutId) usedTitles.add(suggestion.workoutId);
                        if (suggestion.isLongRun) {
                            longRunUsedByWeek.set(weekKey, true);
                        }
                    }
        
                    fullDaysList.push({
                        dateStr,
                        dayName,
                        isNextWeek,
                        isExisting: false,
                        ...suggestion
                    });
                }
            }
        
            appState.generatedWeeklySchedule = fullDaysList;
            renderWeeklyScheduleCards();
            sendWholeBtn.classList.remove('hidden');
        }

function pickLibraryWorkout(primaryFilter, fallbackFilter, rotationIndex = 0, usedIdsAndTitles = new Set()) {
            const lib = appState.libraryWorkouts || [];
            if (!lib.length) return null;

            const safeIndex = Number.isFinite(rotationIndex) ? Math.abs(Math.floor(rotationIndex)) : 0;
            const safeUsed = usedIdsAndTitles instanceof Set ? usedIdsAndTitles : new Set();

            const tryPool = (pool) => {
                if (!pool || !pool.length) return null;
                for (let offset = 0; offset < pool.length; offset++) {
                    const idx = (safeIndex + offset) % pool.length;
                    const candidate = pool[idx];
                    if (!candidate) continue;
                    const cleanName = (candidate.name || '').toLowerCase().trim();
                    if (!safeUsed.has(candidate.id) && !safeUsed.has(cleanName)) {
                        return candidate;
                    }
                }
                return pool[safeIndex % pool.length] || null;
            };

            const primaryMatches = lib.filter(primaryFilter);
            const pickedPrimary = tryPool(primaryMatches);
            if (pickedPrimary) return pickedPrimary;

            if (fallbackFilter) {
                const fallbackMatches = lib.filter(fallbackFilter);
                const pickedFallback = tryPool(fallbackMatches);
                if (pickedFallback) return pickedFallback;
            }

            return null;
        }

function buildDayCardFromWorkout(workout, fallbackTag, fallbackTagClass) {
            if (!workout) {
                return {
                    title: 'Inga matchande pass i biblioteket',
                    tag: '[Saknas]',
                    tagClass: 'bg-slate-800 text-slate-400',
                    desc: 'Kontrollera att ditt passbibliotek är inläst under fliken Passbibliotek.',
                    isRest: true
                };
            }

            const name = workout.name || 'Namnlöst pass';
            const desc = workout.description || 'Ingen beskrivning angiven i biblioteket.';
            const sportType = detectSportType(name, desc, workout.type || workout.sport_type);
            const cat = getPhilosophyCategory(name);
            let tag = fallbackTag || `[${sportType}]`;
            let tagClass = fallbackTagClass || 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20';

            if (cat === 'Tröskel') tagClass = 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
            else if (cat === 'VO2max') tagClass = 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
            else if (cat === 'FatMax') tagClass = 'bg-sky-500/10 text-sky-400 border border-sky-500/20';
            else if (cat === 'Fartlek') tagClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
            else if (cat === 'Rehab') tagClass = 'bg-purple-500/10 text-purple-400 border border-purple-500/20';

            const lower = name.toLowerCase();
            const isRest = lower.includes('vila') || lower.includes('rorlighet') || lower.includes('rörlighet') || lower.includes('yoga');

            return {
                workoutId: workout.id,
                title: name,
                tag,
                tagClass,
                desc,
                sportType,
                isRest
            };
        }

function estimateWorkoutMinutes(item) {
            if (!item) return 30;
            
            // 1. Om Intervals.icu redan har moving_time / duration i sekunder
            const rawSeconds = Number(item.moving_time || item.duration || 0);
            if (rawSeconds >= 300) {
                return Math.round(rawSeconds / 60);
            }
            
            const name = String(item.name || '');
            const desc = String(item.description || '');
            
            // 2. Plocka tydlig totaltid i passnamnet, t.ex. "(75m)" eller "25m"
            const titleParenMatch = name.match(/\((\d+)\s*(?:m|min)\)/i);
            if (titleParenMatch) {
                return parseInt(titleParenMatch[1], 10);
            }
            
            // 3. Summera minuter/sekunder i beskrivningen inklusive upprepade block (t.ex. "13x" eller "13 st")
            let totalMinutes = 0;
            const lines = desc.split(/\r?\n/);
            let currentRepeat = 1;
            
            const parseLineMinutes = (line) => {
                let mins = 0;
                const minMatches = [...line.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:m|min)\b/gi)];
                for (const m of minMatches) {
                    mins += parseFloat(m[1].replace(',', '.'));
                }
                const secMatches = [...line.matchAll(/(\d+)\s*(?:s|sek|sec)\b/gi)];
                for (const s of secMatches) {
                    mins += parseInt(s[1], 10) / 60;
                }
                return mins;
            };
            
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) {
                    currentRepeat = 1;
                    continue;
                }
            
                // Start på nytt block med repetition, t.ex. "13x" eller "13 st intervallserier"
                const blockRepeatMatch = line.match(/^(\d+)\s*(?:x|st)\b/i);
                if (blockRepeatMatch && !line.startsWith('-')) {
                    currentRepeat = parseInt(blockRepeatMatch[1], 10) || 1;
                    const inlineMins = parseLineMinutes(line.replace(blockRepeatMatch[0], ''));
                    if (inlineMins > 0) {
                        totalMinutes += inlineMins * currentRepeat;
                        currentRepeat = 1;
                    }
                    continue;
                }
            
                const stepMins = parseLineMinutes(line);
                if (stepMins > 0) {
                    totalMinutes += stepMins * (line.startsWith('-') ? currentRepeat : 1);
                } else if (!line.startsWith('-')) {
                    currentRepeat = 1;
                }
            }
            
            if (totalMinutes >= 5) {
                return Math.round(totalMinutes);
            }
            
            // 4. Sista fallback: fristående siffra + m/min i namnet
            const titleFallbackMatch = name.match(/\b(\d+)\s*(?:m|min)\b/i);
            if (titleFallbackMatch) {
                return parseInt(titleFallbackMatch[1], 10);
            }
            
            return 30;
            }

function getRecentCalfPainTrend() {
            const todayStr = toLocalDateString();
            const rawHistory = Array.isArray(appState.wellnessHistory) ? [...appState.wellnessHistory] : [];
        
            // Sortera kronologiskt och ta bara dagar före idag för 24h/48h-jämförelse
            const priorEntries = rawHistory
                .filter(entry => entry && entry.id && String(entry.id).slice(0, 10) < todayStr)
                .sort((a, b) => String(a.id).localeCompare(String(b.id)));
        
            const extractLatestCalfInComments = (entry) => {
                if (!entry || !entry.comments) return null;
                // matchAll plockar sista förekomsten ifall kommentaren upprepats
                const matches = [...String(entry.comments).matchAll(/Vad\/Hälsena:\s*(\d+)/gi)];
                if (!matches.length) return null;
                const val = parseInt(matches[matches.length - 1][1], 10);
                return Number.isNaN(val) ? null : val;
            };
        
            const sliderEl = document.getElementById('inputCalf');
            const notesEl = document.getElementById('inputWellnessNotes');
            const sliderVal = sliderEl ? parseInt(sliderEl.value, 10) : 0;
            const notesVal = notesEl ? extractLatestCalfInComments({ comments: notesEl.value }) : null;
            const todayVal = notesVal !== null ? notesVal : sliderVal;
        
            const pastValues = priorEntries
                .map(extractLatestCalfInComments)
                .filter(v => typeof v === 'number' && !Number.isNaN(v));
        
            const prev24h = pastValues.length >= 1 ? pastValues[pastValues.length - 1] : todayVal;
            const prev48h = pastValues.length >= 2 ? pastValues[pastValues.length - 2] : prev24h;
        
            // Informeras i prompten om värdet gått upp mot föregående dag, men klinisk varningsstegring kräver >= 2/10
            const isRising = todayVal > prev24h;
            const isConcerningRise = isRising && todayVal >= 2;
        
            return {
                todayVal,
                prev24h,
                prev48h,
                isRising,
                isConcerningRise
            };
        }

function evaluateTrainingReadiness(analysis, maxPain, isRedLight) {
            const calfTrend = getRecentCalfPainTrend();
            const acwr = Number(appState.latestAcwr || 0);
            const calfVal = Number(calfTrend?.todayVal ?? maxPain ?? 0);
            const notesLower = String(document.getElementById('inputWellnessNotes')?.value || '').toLowerCase();
            const hasBackOrHipStiffness = notesLower.includes('ländrygg') || notesLower.includes('rygg') || notesLower.includes('höft');
            const highAcwrOrAchillesFlag = acwr >= 1.35 || calfVal > 0 || Boolean(calfTrend?.isRising);
        
            // 1. RÖTT LJUS / PAUS AV LÖPNING: smärta/känning >= 4, oroväckande stigande trend (>= 2), eller röd biometri
            if (isRedLight || maxPain >= 4 || calfTrend.isConcerningRise) {
                return {
                    mode: 'NO_RUN_REHAB',
                    allowRunning: false,
                    maxRunsPerWeek: 0,
                    maxRunMinutes: 0,
                    prioritizeMobility: true,
                    highAcwrOrAchillesFlag,
                    calfTrend
                };
            }
        
            // 2. FÖRSIKTIG LÖPNING: känning 2–3 (ej stigande trend) -> max 1-2 korta FatMax-pass (20-25m)
            if (maxPain >= 2) {
                return {
                    mode: 'CAUTIOUS_RETURN',
                    allowRunning: true,
                    maxRunsPerWeek: 2,
                    maxRunMinutes: acwr >= 1.35 ? 20 : 25,
                    prioritizeMobility: true,
                    highAcwrOrAchillesFlag: true,
                    calfTrend
                };
            }
        
            // 3. HÖG ACWR (>= 1.35) ELLER HÄLSENEKÄNNING (1/10) ELLER ÅTERKOMST: max 2 korta FatMax-pass (20-25m) + 2 styrkepass + alt. kondition
            const needsVolumeBrake = analysis.isReturnToRun || acwr >= 1.35 || calfVal > 0 || Boolean(analysis.biomechWarning);
            return {
                mode: needsVolumeBrake ? 'RETURN_WITH_BRAKE' : 'BALANCED_PROGRESSION',
                allowRunning: true,
                maxRunsPerWeek: needsVolumeBrake ? 2 : 3,
                maxRunMinutes: needsVolumeBrake ? 25 : 50,
                prioritizeMobility: hasBackOrHipStiffness || analysis.isReturnToRun || calfVal > 0,
                highAcwrOrAchillesFlag: needsVolumeBrake,
                calfTrend
            };
        }

function buildCoachGenieDayCard(dayIndex, readiness, weekNum, weekOffset, seed, usedTitles) {
            const rot = weekNum + weekOffset + seed;
            const hasTag = (w, tag) => (w.name || '').toLowerCase().includes(tag.toLowerCase());
            const hasWord = (w, words) => words.some(word => (w.name || '').toLowerCase().includes(word));
            const isRun = (w) => detectSportType(w.name || '', w.description || '', w.sport_type || w.type) === 'Run';
            const isShortFatMaxRun = (w) => {
                if (!isRun(w)) return false;
                const mins = estimateWorkoutMinutes(w);
                const lower = (w.name || '').toLowerCase();
                const isHard = lower.includes('tröskel') || lower.includes('troskel') || lower.includes('vo2') || lower.includes('intervall') || lower.includes('tusing') || lower.includes('långpass') || lower.includes('langpass');
                return !isHard && mins <= 30;
            };

            // Måndag: Styrka 1 (säte, höft, bål) + skonsam alt. kondition
            if (dayIndex === 0) {
                const str1 = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, ['styrka', 'säte', 'sate', 'höft', 'hoft', 'core', 'rorlighet', 'rörlighet']),
                    w => hasTag(w, '[Rehab]'),
                    rot,
                    usedTitles
                );
                if (str1) return buildDayCardFromWorkout(str1, '[Coach Genie · Styrka 1]');
                return {
                    title: '[Rehab] Styrka Höft, Säte & Bål + Alt. kondition 30m',
                    sportType: 'WeightTraining',
                    tag: '[Coach Genie · Styrka 1]',
                    tagClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                    desc: '- 10m Lugn cykel/rodd Z1-Z2 (<=124 bpm)\n- 20m Höft, säte, bål & skonsam soleus (0/10 smärta)',
                    isRest: false
                };
            }

            // Tisdag: Kort lugn FatMax-löpning (20-25m, villkorat av 0/10 morgonhälsena) annars alt. kondition
            if (dayIndex === 1) {
                if (readiness.allowRunning) {
                    const run1 = pickLibraryWorkout(
                        w => isShortFatMaxRun(w) && hasTag(w, '[FatMax]'),
                        w => isShortFatMaxRun(w),
                        rot,
                        usedTitles
                    );
                    if (run1) return buildDayCardFromWorkout(run1, '[Coach Genie · FatMax ≤25m]');
                    return {
                        title: '[FatMax] Lugnt Distanspass 20m (om morgonhälsena 0/10)',
                        sportType: 'Run',
                        tag: '[Coach Genie · FatMax 20m]',
                        tagClass: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
                        desc: '- 5m Lugn start Z1-Z2\n- 12m FatMax Z2 (<=124 bpm, mjukt steg)\n- 3m Nedvarvning Z1',
                        isRest: false
                    };
                }
                const altTue = pickLibraryWorkout(
                    w => (hasTag(w, '[Rehab]') || hasTag(w, '[FatMax]')) && hasWord(w, ['cykel', 'crosstrainer', 'rodd']),
                    w => hasTag(w, '[Rehab]'),
                    rot,
                    usedTitles
                );
                return buildDayCardFromWorkout(altTue, '[Coach Genie · Alt. kondition]');
            }

            // Onsdag: Rörlighet / lugn återhämtning utan hård stretch på hälsenan
            if (dayIndex === 2) {
                const mob = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, ['rorlighet', 'rörlighet', 'yoga', 'promenad', 'vila']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 1,
                    usedTitles
                );
                return buildDayCardFromWorkout(mob, '[Coach Genie · Rörlighet]', 'bg-purple-500/10 text-purple-400 border border-purple-500/20');
            }

            // Torsdag: Alt. kondition + Styrka 2 (säte, höft, vad/soleus om 0/10)
            if (dayIndex === 3) {
                const str2 = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, ['tahav', 'tåhäv', 'vad', 'styrka', 'säte', 'sate']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 2,
                    usedTitles
                );
                if (str2) return buildDayCardFromWorkout(str2, '[Coach Genie · Styrka 2]');
                return {
                    title: '[Rehab] Alt. kondition 35m + Styrka Säte, Höft & Vad/Soleus',
                    sportType: 'WeightTraining',
                    tag: '[Coach Genie · Styrka 2]',
                    tagClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                    desc: '- 20m Lugn cykel/CT Z2 (<=124 bpm)\n- 15m Säte, höft & kontrollerad soleus/vad (endast vid 0/10)',
                    isRest: false
                };
            }

            // Fredag: Lätt återhämtning / promenad / vila
            if (dayIndex === 4) {
                const fri = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, ['promenad', 'vila', 'yoga', 'rorlighet', 'rörlighet']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 3,
                    usedTitles
                );
                return buildDayCardFromWorkout(fri, '[Coach Genie · Återhämtning]', 'bg-slate-700 text-slate-300');
            }

            // Lördag: Andra korta lugna FatMax-passet (max 25m, villkorat av stabil hälsena) eller alt. kondition
            if (dayIndex === 5) {
                if (readiness.allowRunning && readiness.maxRunsPerWeek >= 2) {
                    const run2 = pickLibraryWorkout(
                        w => isShortFatMaxRun(w) && hasTag(w, '[FatMax]'),
                        w => isShortFatMaxRun(w),
                        rot + 4,
                        usedTitles
                    );
                    if (run2) return buildDayCardFromWorkout(run2, '[Coach Genie · FatMax 2]');
                    return {
                        title: '[FatMax] Lugnt Distanspass 25m (om stabilt efter tisdag)',
                        sportType: 'Run',
                        tag: '[Coach Genie · FatMax 25m]',
                        tagClass: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
                        desc: '- 5m Lugn start Z1-Z2\n- 15m FatMax Z2 (<=124 bpm)\n- 5m Nedvarvning Z1',
                        isRest: false
                    };
                }
                const altSat = pickLibraryWorkout(
                    w => (hasTag(w, '[Rehab]') || hasTag(w, '[FatMax]')) && hasWord(w, ['cykel', 'crosstrainer', 'rodd', 'promenad']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 4,
                    usedTitles
                );
                return buildDayCardFromWorkout(altSat, '[Coach Genie · Alt. kondition]');
            }

            // Söndag: Veckoutvärdering & skonsam rörlighet/vadkoll
            return {
                title: '[Rehab] Veckoutvärdering & Lätt Rörlighet 20m',
                sportType: 'WeightTraining',
                tag: '[Coach Genie · Utvärdering]',
                tagClass: 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30',
                desc: '- 20m Lätt rörlighet & egenvård\n- Stäm av morgonhälsena och planera nästa vecka',
                isRest: false
            };
        }

async function applyCoachGenieSchedule() {
            appState.useCoachGenieMode = true;
            await generateAiWeeklySchedule();
        }

function getSmartDaySuggestion(dayIndex, analysis, maxPain, canTestRun, isRedLight, weekNum, weekOffset, seed, usedTitles, weekState = {}) {

}

function classifyWorkoutIntensity(workoutOrCard = {}) {

}

function isStrengthOrRehabCard(card = {}) {

}

function buildWeeklyCoachPlanContext(analysis = {}, maxPain = 0, isRedLight = false) {

}

function scoreLibraryCandidate(workout, dayContext = {}, planContext = {}) {

}

function selectScoredLibraryWorkout(dayContext = {}, planContext = {}, fallbackFilter = null) {

}

function renderWeeklyCoachAdviceBanner(planContext) {
    if (!planContext) return '';
    const warningHtml = (planContext.warnings || []).map(w => `
        <div class="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5 flex items-start gap-2">
            <span class="shrink-0">⚠️</span>
            <span>${w}</span>
        </div>
    `).join('');

    const tipsHtml = (planContext.tips || []).map(t => `
        <div class="text-[11px] text-slate-200 bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1.5 flex items-start gap-2">
            <span class="text-emerald-400 shrink-0">✓</span>
            <span>${t}</span>
        </div>
    `).join('');

    return `
        <div class="bg-slate-900/80 border border-indigo-500/30 rounded-2xl p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-indigo-300 uppercase tracking-wider">Coach Genie · Veckoanalys & Råd</span>
                    <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        Löp: ${planContext.counts.runs}/${planContext.readiness.maxRunsPerWeek} · Styrka/Rehab: ${planContext.counts.strength} · Kvalitet: ${planContext.counts.hard}/${planContext.maxHardPerWeek}
                    </span>
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                ${warningHtml}
                ${tipsHtml}
            </div>
        </div>
    `;
}

function renderWeeklyScheduleCards() {
    const container = document.getElementById('weeklyScheduleContainer');
    const fullDaysList = appState.generatedWeeklySchedule;
    if (!container || !fullDaysList.length) return;

    let currentWeekHtml = '<div class="space-y-3"><h4 class="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5"><i data-lucide="calendar" class="w-3.5 h-3.5"></i> Innevarande vecka (Från och med idag)</h4><div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">';
    let nextWeekHtml = '<div class="space-y-3 mt-8 pt-6 border-t border-slate-700/80"><h4 class="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5"><i data-lucide="calendar-range" class="w-3.5 h-3.5"></i> Nästa vecka (Framåtblick)</h4><div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">';

    let hasCurrent = false;
    let hasNext = false;

    fullDaysList.forEach((item, index) => {
        const formattedBlocks = formatWorkoutBlocksHTML(item.desc);
        const compactMuscleMap = typeof renderMuscleMapSvg === 'function'
            ? renderMuscleMapSvg({ name: item.title, description: item.desc }, { compact: true })
            : '';
        const sportLabel = item.sportType || detectSportType(item.title, item.desc);
        const isCombo = (item.title || '').includes('+');
        const nextDayRunWarning = typeof renderNextDayRunWarningBadge === 'function'
            ? renderNextDayRunWarningBadge(fullDaysList, index)
            : '';

        const completedAct = appState.activities.find(act => String(act.start_date_local || '').slice(0, 10) === item.dateStr);
        const hasCompleted = !!completedAct;

        const cardBorderClass = hasCompleted ? 'border-2 border-emerald-500 shadow-lg shadow-emerald-950/40 bg-slate-900/90 cursor-pointer hover:border-emerald-400 transition-all' : (item.isExisting ? 'border-indigo-500/40' : 'border-slate-800');
        const clickActionAttr = hasCompleted ? `data-action="openActivityDetail" data-action-id="${completedAct.id}"` : '';

        const cardHtml = `
            <div draggable="true"
                 ondragstart="handleScheduleDragStart(event, ${index})"
                 ondragover="handleScheduleDragOver(event)"
                 ondragleave="handleScheduleDragLeave(event)"
                 ondrop="handleScheduleDrop(event, ${index})"
                 ondragend="handleScheduleDragEnd(event)"
                 ${clickActionAttr}
                 class="bg-slate-900/70 border ${cardBorderClass} rounded-2xl p-3.5 space-y-3 flex flex-col justify-between shadow-sm cursor-grab active:cursor-grabbing transition-all duration-150">
                <div>
                    <div class="flex justify-between items-center text-[11px] text-slate-400 font-bold">
                        <span class="text-indigo-300 flex items-center gap-1">
                            <i data-lucide="grip-vertical" class="w-3.5 h-3.5 text-slate-500"></i>
                            ${item.dayName}
                        </span>
                        <span class="font-mono">${item.dateStr.slice(5)}</span>
                    </div>
                    <h4 class="font-bold text-white text-xs mt-1 leading-snug">${item.title}</h4>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span class="px-2 py-0.5 text-[9px] font-semibold rounded-full ${item.tagClass}">${item.tag} ${item.isExisting ? '(Bokat)' : ''}</span>
                        ${hasCompleted ? '<span class="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1"><i data-lucide="check" class="w-3 h-3"></i> Utfört (Klicka)</span>' : ''}
                        ${isCombo && !item.isExisting ? '<span class="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Delas i 2 Garmin-pass</span>' : `<span class="px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-800 text-slate-300">${sportLabel}</span>`}
                        ${nextDayRunWarning}
                    </div>
                </div>

                <div class="space-y-2">
                    <div class="max-h-44 overflow-y-auto pr-1">
                        ${formattedBlocks}
                    </div>
                    ${compactMuscleMap}
                </div>

                <div class="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2" ${hasCompleted ? 'data-stop-propagation="true"' : ''}>
                    ${item.isExisting ? `
                        <button data-action="deleteScheduledEvent" data-action-id="${item.eventId}" class="flex-1 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[10px] font-semibold rounded-lg border border-rose-500/20 transition flex items-center justify-center gap-1">
                            <i data-lucide="trash-2" class="w-3 h-3"></i> Ta bort
                        </button>
                    ` : `
                        <button data-action="scheduleSingleItem" data-action-args="[${index}]" class="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold rounded-lg transition flex items-center justify-center gap-1">
                            <i data-lucide="send" class="w-3 h-3"></i> Boka
                        </button>
                    `}
                    <button data-action="openSwapModal" data-action-args="[${index}]" class="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold rounded-lg border border-slate-700 transition">
                        Byt ut
                    </button>
                </div>
            </div>
        `;

        if (item.isNextWeek) {
            nextWeekHtml += cardHtml;
            hasNext = true;
        } else {
            currentWeekHtml += cardHtml;
            hasCurrent = true;
        }
    });

    currentWeekHtml += '</div></div>';
    nextWeekHtml += '</div></div>';

    const activePlanContext = appState.lastWeeklyPlanContext || buildWeeklyCoachPlanContext(
        appState.coachAnalysis || runCoachGenieAnalysis(),
        Math.max(
            parseInt(document.getElementById('inputCalf')?.value || '0', 10),
            parseInt(document.getElementById('inputKnee')?.value || '0', 10),
            parseInt(document.getElementById('inputHip')?.value || '0', 10),
            parseInt(document.getElementById('inputFoot')?.value || '0', 10)
        ),
        false
    );
    const bannerHtml = typeof renderWeeklyCoachAdviceBanner === 'function'
        ? renderWeeklyCoachAdviceBanner(activePlanContext)
        : '';

    container.innerHTML = bannerHtml + (hasCurrent ? currentWeekHtml : '') + (hasNext ? nextWeekHtml : '');
    if (window.lucide) lucide.createIcons();
}

function handleScheduleDragStart(event, index) {
            appState.draggedScheduleIndex = index;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
            event.currentTarget.classList.add('dragging-card');
        }

function handleScheduleDragOver(event) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            event.currentTarget.classList.add('drag-over-highlight');
        }

function handleScheduleDragLeave(event) {
            event.currentTarget.classList.remove('drag-over-highlight');
        }

function handleScheduleDragEnd(event) {
            event.currentTarget.classList.remove('dragging-card');
            document.querySelectorAll('.drag-over-highlight').forEach(el => el.classList.remove('drag-over-highlight'));
        }

async function handleScheduleDrop(event, targetIndex) {
            event.preventDefault();
            event.currentTarget.classList.remove('drag-over-highlight');
        
            const sourceIndex = appState.draggedScheduleIndex;
            appState.draggedScheduleIndex = null;
        
            if (sourceIndex === null || sourceIndex === targetIndex) return;
        
            const schedule = appState.generatedWeeklySchedule;
            const sourceItem = schedule[sourceIndex];
            const targetItem = schedule[targetIndex];
            if (!sourceItem || !targetItem) return;
        
            const sourceDate = sourceItem.dateStr;
            const targetDate = targetItem.dateStr;
        
            const keysToSwap = [
                'isExisting',
                'eventId',
                'title',
                'tag',
                'tagClass',
                'desc',
                'workoutId',
                'isRest',
                'isCustomAlt',
                'sportType',
                'isLongRun'
            ];
            keysToSwap.forEach(key => {
                const temp = sourceItem[key];
                sourceItem[key] = targetItem[key];
                targetItem[key] = temp;
            });
        
            renderWeeklyScheduleCards();
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) return;
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
        
            try {
                if (targetItem.isExisting && targetItem.eventId) {
                    await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events/${targetItem.eventId}`, {
                        method: 'PUT',
                        headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ start_date_local: `${targetDate}T00:00:00` })
                    });
                }
        
                if (sourceItem.isExisting && sourceItem.eventId) {
                    await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events/${sourceItem.eventId}`, {
                        method: 'PUT',
                        headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ start_date_local: `${sourceDate}T00:00:00` })
                    });
                }
            } catch (err) {
                console.error('Fel vid uppdatering av datum i Intervals.icu:', err);
                alert('Kunde inte uppdatera datumet i Intervals.icu-kalendern.');
            }
        }

async function deleteScheduledEvent(eventId) {
            if (!confirm('Vill du ta bort det här passet från din Intervals.icu-kalender?')) return;
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
        
            try {
                const res = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events/${eventId}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': authHeader }
                });
                if (res.ok || res.status === 200) {
                    alert('✅ Passet har tagits bort!');
                    generateAiWeeklySchedule();
                } else {
                    alert('Kunde inte ta bort passet.');
                }
            } catch (e) {
                console.error(e);
                alert('Ett nätverksfel uppstod.');
            }
        }

async function scheduleSingleItem(index) {
            const item = appState.generatedWeeklySchedule[index];
            if (!item) return;
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);

            const splitParts = splitComboWorkout(item);
            let createdCount = 0;

            try {
                for (const part of splitParts) {
                    const libWorkout = part.workoutId
                        ? (appState.libraryWorkouts || []).find(w => String(w.id) === String(part.workoutId))
                        : null;
                    const finalSport = (libWorkout && libWorkout.type) ? libWorkout.type : part.sportType;
                    
                    const payload = buildEventPayload({
                        dateStr: item.dateStr,
                        name: part.title,
                        sportType: finalSport,
                        description: getWorkoutText(libWorkout) || part.desc,
                        workoutId: part.workoutId || null,
                        externalId: `garminhub-${item.dateStr}-${part.workoutId || encodeURIComponent(part.title)}`
                    });

                    const res = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events`, {
                        method: 'POST',
                        headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (res.ok || res.status === 201) createdCount++;
                }

                if (createdCount > 0) {
                    const sportsInfo = splitParts.map(p => `${p.title} (${p.sportType})`).join(' + ');
                    alert(`✅ Bokat den ${item.dateStr}: ${sportsInfo}

Passen kopplas nu direkt till rätt sportprofil på din Garmin-klocka!`);
                    generateAiWeeklySchedule();
                } else {
                    alert('Kunde inte boka passet.');
                }
            } catch (e) {
                console.error(e);
                alert('Ett nätverksfel uppstod.');
            }
        }

function openSwapModal(index) {
            const item = appState.generatedWeeklySchedule[index];
            if (!item) return;
        
            let modal = document.getElementById('swapWorkoutModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'swapWorkoutModal';
                modal.className = 'fixed inset-0 bg-slate-950/80 backdrop-blur-sm hidden z-50 flex items-center justify-center p-4';
                document.body.appendChild(modal);
            }
        
            modal.innerHTML = `
                <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
                    <div class="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
                        <div>
                            <h3 class="text-sm font-bold text-white flex items-center gap-2">
                                <i data-lucide="repeat" class="w-4 h-4 text-indigo-400"></i> Byt ut pass (${item.dayName} ${item.dateStr})
                            </h3>
                            <p class="text-[11px] text-slate-400 mt-0.5">Välj ett pass från ditt Intervals.icu-bibliotek</p>
                        </div>
                        <button data-action="closeSwapModal" class="text-slate-400 hover:text-white p-1 rounded-lg">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>
        
                    <div class="p-4 border-b border-slate-800 space-y-3 bg-slate-950/40">
                        <input type="text" id="swapSearchInput" placeholder="Sök passnamn eller filosofi..." oninput="renderSwapList(${index})" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500">
                    </div>
        
                    <div id="swapWorkoutListContainer" class="p-4 overflow-y-auto space-y-2.5 flex-1 max-h-[50vh]"></div>
        
                    <div class="p-4 border-t border-slate-800 bg-slate-900/90 flex justify-between items-center">
                        <span class="text-[11px] text-slate-400">Klicka på "Välj" för att ersätta passet direkt.</span>
                        <button data-action="closeSwapModal" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white rounded-xl transition">
                            Avbryt
                        </button>
                    </div>
                </div>
            `;
        
            modal.classList.remove('hidden');
            renderSwapList(index);
            if (window.lucide) lucide.createIcons();
        }

function closeSwapModal() {
            const modal = document.getElementById('swapWorkoutModal');
            if (modal) modal.classList.add('hidden');
        }

function renderSwapList(scheduleIndex) {
            const container = document.getElementById('swapWorkoutListContainer');
            const searchVal = (document.getElementById('swapSearchInput')?.value || '').toLowerCase();
            const workouts = appState.libraryWorkouts || [];
        
            if (!workouts.length) {
                container.innerHTML = `
                    <div class="text-center py-8 text-slate-400 text-xs space-y-2">
                        <p>Inga pass hittades i ditt bibliotek.</p>
                        <button data-action="fetchLibraryAndOpenSwap" data-action-index="${scheduleIndex}" class="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                            Hämta bibliotek nu
                        </button>
                    </div>
                `;
                return;
            }
        
            const filtered = workouts.filter(w => {
                const name = (w.name || '').toLowerCase();
                const desc = (w.description || '').toLowerCase();
                return !searchVal || name.includes(searchVal) || desc.includes(searchVal);
            });
        
            if (!filtered.length) {
                container.innerHTML = '<div class="text-center py-8 text-slate-500 text-xs">Inga pass matchade din sökning.</div>';
                return;
            }
        
            container.innerHTML = filtered.map(w => {
                const name = w.name || 'Namnlöst pass';
                const desc = w.description || 'Ingen beskrivning.';
                const sport = detectSportType(name, desc, w.type || w.sport_type);
                
                return `
                    <div class="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 flex items-start justify-between gap-3 hover:border-indigo-500/50 transition">
                        <div class="space-y-1 min-w-0">
                            <div class="flex items-center gap-2">
                                <span class="text-[10px] font-mono text-indigo-400 uppercase">${sport}</span>
                            </div>
                            <h4 class="text-xs font-bold text-white truncate">${name}</h4>
                            <p class="text-[10px] text-slate-400 line-clamp-2 font-mono">${desc}</p>
                        </div>
                        <button data-action="applyWorkoutSwap" data-action-index="${scheduleIndex}" data-action-name="${encodeURIComponent(name)}" data-action-desc="${encodeURIComponent(desc)}" data-action-sport="${sport}" data-action-workout-id="${w.id || ''}" class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold rounded-lg shrink-0 transition flex items-center gap-1">
                            <i data-lucide="check" class="w-3 h-3"></i> Välj
                        </button>
                    </div>
                `;
            }).join('');
        
            if (window.lucide) lucide.createIcons();
        }

async function applyWorkoutSwap(scheduleIndex, encodedName, encodedDesc, sportType = 'Run', workoutId = '') {
            const item = appState.generatedWeeklySchedule[scheduleIndex];
            if (!item) return;
        
            const newTitle = decodeURIComponent(encodedName);
            const newDesc = decodeURIComponent(encodedDesc);
        
            if (item.isExisting && item.eventId) {
                const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
                const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
                const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
        
                try {
                    await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/events/${item.eventId}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': authHeader }
                    });
                } catch (e) {
                    console.warn('Kunde inte ta bort gamla passet vid byte:', e);
                }
            }
        
            item.workoutId = workoutId || null;
            item.title = newTitle;
            item.desc = newDesc;
            item.sportType = detectSportType(newTitle, newDesc, sportType);
            item.isExisting = false;
        
            closeSwapModal();
            await scheduleSingleItem(scheduleIndex);
        }

async function sendWholeScheduleToIntervals() {
            if (!appState.generatedWeeklySchedule.length) {
                alert('Generera ett schema först.');
                return;
            }
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            let successCount = 0;
        
            for (let item of appState.generatedWeeklySchedule) {
                if (item.isRest || item.isExisting) continue;

                const splitParts = splitComboWorkout(item);
        
                for (const part of splitParts) {
                    const url = `https://intervals.icu/api/v1/athlete/${athleteId}/events`;
                    const libWorkout = part.workoutId
                        ? (appState.libraryWorkouts || []).find(w => String(w.id) === String(part.workoutId))
                        : null;
                    const finalSport = (libWorkout && libWorkout.type) ? libWorkout.type : part.sportType;
                    
                    const payload = buildEventPayload({
                        dateStr: item.dateStr,
                        name: part.title,
                        sportType: finalSport,
                        description: getWorkoutText(libWorkout) || part.desc,
                        workoutId: part.workoutId || null,
                        externalId: `garminhub-${item.dateStr}-${part.workoutId || encodeURIComponent(part.title)}`
                    });
            
                    try {
                        const response = await fetch(url, {
                            method: 'POST',
                            headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        if (response.ok || response.status === 201) successCount++;
                    } catch (e) {
                        console.error('Kunde inte skicka pass för', item.dateStr, e);
                    }
                }
            }
        
            alert(`✅ ${successCount} pass har skickats med rätt Garmin-sportprofil till din Intervals.icu-kalender!`);
            generateAiWeeklySchedule();
        }

async function sendAiRecommendedWorkout() {
            if (!appState.aiRecommendation) {
                alert('Ingen aktiv träningsrekommendation tillgänglig för dagsformen.');
                return;
            }
            const rec = appState.aiRecommendation;
            const resolvedSport = detectSportType(rec.name, rec.workoutText || rec.description || '', rec.sportType);
            if (rec.isCustomDirect) {
                await sendWorkoutDirectly(toLocalDateString(), rec.name, rec.workoutText, resolvedSport);
            } else {
                await scheduleIntervalsWorkoutWithCategory(rec.id, encodeURIComponent(rec.name), 'WORKOUT', resolvedSport);
            }
        }

function rerollWeeklySchedule() {
            appState.scheduleVariationSeed = (appState.scheduleVariationSeed || 0) + 1;
            generateAiWeeklySchedule();
        }
