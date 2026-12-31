/* Extracted: library module */

async function fetchLibraryWorkouts() {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const grid = document.getElementById('workoutLibraryGrid');

            if (!apiKey || !athleteId) {
                grid.innerHTML = '<div class="col-span-full py-12 text-center text-rose-400 text-xs">Inga API-uppgifter hittade. Klicka på "Ändra API-Uppgifter" ovan.</div>';
                return;
            }

            grid.innerHTML = '<div class="col-span-full py-12 text-center text-slate-500 text-xs">Hämtar passbibliotek från Intervals.icu...</div>';

            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            try {
                const libraryCacheKey = `library:${athleteId}`;
                const { data } = await fetchIntervalsJson(
                    `https://intervals.icu/api/v1/athlete/${athleteId}/workouts`,
                    { headers: { 'Authorization': authHeader } },
                    libraryCacheKey
                );
                appState.libraryWorkouts = Array.isArray(data) ? data : [];
                renderLibraryGrid();
            } catch (err) {
                console.error(err);
                grid.innerHTML = '<div class="col-span-full py-12 text-center text-rose-400 text-xs">Kunde inte hämta passbibliotek från Intervals.icu.</div>';
            }
        }

function getPhilosophyCategory(workoutName = '') {
            const name = String(workoutName || '');
            const lower = name.toLowerCase();
        
            if (name.includes('[Tröskel]')) return 'Tröskel';
            if (name.includes('[VO2max]')) return 'VO2max';
            if (name.includes('[FatMax]')) return 'FatMax';
            if (name.includes('[Fartlek]')) return 'Fartlek';
            if (
                name.includes('[Rehab]') ||
                lower.includes('[rehab') ||
                lower.includes('rehab hälsena') ||
                lower.includes('rehab halsena')
            ) {
                return 'Rehab';
            }
            if (lower.includes('[styrka]') || lower.startsWith('styrka')) {
                return 'Styrka';
            }
        
            return 'Övrigt';
        }

function setLibraryPhilosophy(philosophy) {
            appState.currentLibraryPhilosophy = philosophy;
            document.querySelectorAll('[data-lib-tab]').forEach(btn => {
                if (btn.getAttribute('data-lib-tab') === philosophy) {
                    btn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-indigo-600 text-white shadow';
                } else {
                    btn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-slate-900 text-slate-400 hover:text-white';
                }
            });
            renderLibraryGrid();
        }

function filterLibraryView() { renderLibraryGrid(); }

function formatWorkoutBlocksHTML(rawText) {
            if (!rawText || !rawText.trim()) {
                return '<div class="text-[11px] text-slate-500 italic py-2">Ingen passstruktur angiven.</div>';
            }
        
            const cleanRaw = rawText.replace(/\r?\n/g, '\n');
            const lines = cleanRaw.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        
            let html = '<div class="space-y-1.5">';
        
            const filteredLines = lines.filter(line => {
                const lower = line.toLowerCase();
        
                // Filtrera bort sammanslagna sammanfattningsrader som listar flera delar i samma långa rad
                const hasCombinedSummary =
                    (lower.includes('warmup') || lower.includes('uppvärmning')) &&
                    (lower.includes('cooldown') || lower.includes('nedvarvning')) &&
                    line.length > 50;
        
                const hasMainSetAndCategory =
                    lower.includes('main set') &&
                    lower.includes('kategori:') &&
                    line.length > 50;
        
                if (hasCombinedSummary || hasMainSetAndCategory) {
                    return false;
                }
        
                return true;
            });
        
            const formatStepUnits = (str) => str
                .replace(/^[-•]\s*/, '')
                .trim()
                .replace(/\b(\d+)\s*m\b/gi, '$1 min')
                .replace(/\b(\d+)\s*s\b/gi, '$1 sek');
        
            const isWarmupLine = (str) => {
                const s = String(str || '').toLowerCase();
                return s.includes('uppvärmning') || s.includes('warmup');
            };
        
            const isCooldownLine = (str) => {
                const s = String(str || '').toLowerCase();
                return s.includes('nedvarvning') || s.includes('cooldown');
            };
        
            const isBoundaryLine = (str) => isWarmupLine(str) || isCooldownLine(str);
        
            let compressedItems = [];
            let i = 0;
        
            while (i < filteredLines.length) {
                let line = filteredLines[i];
                let lower = line.toLowerCase();
        
                if (
                    !line.startsWith('-') &&
                    !line.includes('[') &&
                    (
                        lower === 'warmup' ||
                        lower === 'cooldown' ||
                        lower === 'uppvärmning' ||
                        lower === 'nedvarvning' ||
                        lower === 'main set' ||
                        lower.startsWith('main set') ||
                        lower.startsWith('kategori:')
                    )
                ) {
                    compressedItems.push({ type: 'header', text: line });
                    i++;
                    continue;
                }
        
                let clean = formatStepUnits(line);
        
                let pairCount = 0;
                if (
                    i + 3 < filteredLines.length &&
                    !isBoundaryLine(filteredLines[i]) &&
                    !isBoundaryLine(filteredLines[i + 1]) &&
                    !isBoundaryLine(filteredLines[i + 2]) &&
                    !isBoundaryLine(filteredLines[i + 3])
                ) {
                    let nextClean = formatStepUnits(filteredLines[i + 1]);
                    let thirdClean = formatStepUnits(filteredLines[i + 2]);
                    let fourthClean = formatStepUnits(filteredLines[i + 3]);
        
                    if (thirdClean === clean && fourthClean === nextClean) {
                        let p = 0;
                        while (i + p + 1 < filteredLines.length) {
                            if (isBoundaryLine(filteredLines[i + p]) || isBoundaryLine(filteredLines[i + p + 1])) {
                                break;
                            }
                            let testA = formatStepUnits(filteredLines[i + p]);
                            let testB = formatStepUnits(filteredLines[i + p + 1]);
                            if (testA === clean && testB === nextClean) {
                                pairCount++;
                                p += 2;
                            } else {
                                break;
                            }
                        }
                        if (pairCount > 1) {
                            compressedItems.push({ type: 'pair', work: clean, rest: nextClean, count: pairCount });
                            i += (pairCount * 2);
                            continue;
                        }
                    }
                }
        
                let count = 1;
                while (i + count < filteredLines.length) {
                    let nextClean = formatStepUnits(filteredLines[i + count]);
                    if (nextClean === clean) count++;
                    else break;
                }
        
                compressedItems.push({ type: 'row', text: clean, count: count });
                i += count;
            }
        
            compressedItems.forEach(item => {
                if (item.type === 'header') {
                    html += `
                        <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-300 pt-2 pb-0.5 flex items-center gap-1.5">
                            <span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                            ${item.text}
                        </div>
                    `;
                    return;
                }
        
                if (item.type === 'pair') {
                    html += `
                        <div class="p-2.5 bg-amber-950/30 border border-amber-500/40 rounded-xl space-y-1.5">
                            <div class="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center justify-between">
                                <span class="flex items-center gap-1.5">
                                    <i data-lucide="repeat" class="w-3 h-3"></i> ${item.count} st Intervallserier
                                </span>
                                <span class="text-[9px] bg-amber-500/20 px-1.5 py-0.5 rounded text-amber-300">Kvalitet / Vila</span>
                            </div>
                            <div class="text-[11px] text-slate-200 space-y-1 pt-1 border-t border-amber-500/20 font-medium">
                                <div class="flex items-center justify-between">
                                    <span>• ${item.work}</span>
                                    <span class="text-[9px] text-amber-400">Arbete</span>
                                </div>
                                <div class="flex items-center justify-between text-slate-400">
                                    <span>• ${item.rest}</span>
                                    <span class="text-[9px] text-slate-500">Vila</span>
                                </div>
                            </div>
                        </div>
                    `;
                    return;
                }
        
                let line = item.text;
                let repeatCount = item.count;
                let lower = line.toLowerCase();
        
                let blockStyle = 'bg-slate-900/90 border-slate-700/70 text-slate-200';
                let badgeText = 'Moment';
                let badgeStyle = 'bg-slate-800 text-slate-400';
        
                if (isWarmupLine(line)) {
                    blockStyle = 'bg-emerald-950/30 border-emerald-500/30 text-emerald-100';
                    badgeText = 'Uppvärmning';
                    badgeStyle = 'bg-emerald-500/20 text-emerald-300';
                } else if (isCooldownLine(line)) {
                    blockStyle = 'bg-sky-950/30 border-sky-500/30 text-sky-100';
                    badgeText = 'Nedvarvning';
                    badgeStyle = 'bg-sky-500/20 text-sky-300';
                } else if (lower.includes('vila') || lower.includes('gångvila') || lower.includes('walk') || lower.includes('jog')) {
                    blockStyle = 'bg-slate-900/60 border-slate-800 text-slate-400';
                    badgeText = 'Vila';
                    badgeStyle = 'bg-slate-800 text-slate-400';
                } else if (lower.includes('tröskel') || lower.includes('fartlek') || lower.includes('intervaller') || lower.includes('hög kadens') || lower.includes('pace') || lower.includes('snabbt') || lower.includes('steg') || lower.includes('taket') || lower.includes('fatmax')) {
                    blockStyle = 'bg-amber-950/30 border-amber-500/40 text-amber-100';
                    badgeText = repeatCount > 1 ? `${repeatCount} st` : 'Arbete';
                    badgeStyle = 'bg-amber-500/20 text-amber-300';
                }
        
                let countBadge = repeatCount > 1 ? `<span class="text-[10px] font-bold bg-amber-500/20 border border-amber-500/40 text-amber-300 px-1.5 py-0.5 rounded mr-2 shrink-0">${repeatCount}x</span>` : '';
        
                html += `
                    <div class="border rounded-lg px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 ${blockStyle}">
                        <span class="font-medium leading-snug flex items-center">${countBadge}${line}</span>
                        <span class="text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${badgeStyle}">${badgeText}</span>
                    </div>
                `;
            });
        
            html += '</div>';
            return html;
        }

function toggleLibraryCard(workoutId) {
            const detailsEl = document.getElementById(`lib-details-${workoutId}`);
            const chevronEl = document.getElementById(`lib-chevron-${workoutId}`);
            if (!detailsEl) return;
        
            const isHidden = detailsEl.classList.contains('hidden');
            if (isHidden) {
                detailsEl.classList.remove('hidden');
                if (chevronEl) chevronEl.style.transform = 'rotate(180deg)';
            } else {
                detailsEl.classList.add('hidden');
                if (chevronEl) chevronEl.style.transform = 'rotate(0deg)';
            }
        }

function renderLibraryGrid() {
            const grid = document.getElementById('workoutLibraryGrid');
            const searchVal = (document.getElementById('librarySearchInput').value || '').toLowerCase();
            const activePhil = appState.currentLibraryPhilosophy;
        
            let filtered = appState.libraryWorkouts.filter(w => {
                const name = w.name || '';
                const lowerName = name.toLowerCase();
                if (activePhil !== 'Alla') {
                    if (activePhil === '[Rehab]') {
                        if (!lowerName.includes('[rehab')) return false;
                    } else if (!lowerName.includes(activePhil.toLowerCase())) {
                        return false;
                    }
                }
                if (searchVal && !lowerName.includes(searchVal) && !(w.description || '').toLowerCase().includes(searchVal)) return false;
                return true;
            });
        
            if (!filtered.length) {
                grid.innerHTML = '<div class="col-span-full py-12 text-center text-slate-500 text-xs">Inga pass matchade ditt filter.</div>';
                return;
            }
        
            const todayStr = toLocalDateString();
        
            grid.innerHTML = filtered.map(w => {
                const name = w.name || 'Namnlöst pass';
                const cat = getPhilosophyCategory(name);
                const desc = w.description || 'Ingen beskrivning tillgänglig.';
                const sport = detectSportType(name, desc, w.type || w.sport_type);
                
                let badgeClass = 'bg-slate-800 text-slate-300 border border-slate-700';
                if (cat === 'Tröskel') badgeClass = 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
                else if (cat === 'VO2max') badgeClass = 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
                else if (cat === 'FatMax') badgeClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                else if (cat === 'Fartlek') badgeClass = 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20';
                else if (cat === 'Rehab') badgeClass = 'bg-sky-500/10 text-sky-400 border border-sky-500/20';
        
                const muscleMapHtml = renderMuscleMapSvg({ name, description: desc });
                const formattedBlocks = formatWorkoutBlocksHTML(desc);
        
                return `
                <div class="bg-slate-900/70 border border-slate-800 hover:border-slate-700 rounded-2xl transition-all overflow-hidden self-start">
                    <div class="w-full p-4 flex flex-col gap-2">
                        <!-- Översta raden: Taggar till vänster, ikoner längst till höger på samma nivå -->
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full ${badgeClass}">${cat}</span>
                                <span class="text-[10px] font-mono text-indigo-300 bg-indigo-500/10 px-1.5 py-0.5 rounded">${sport}</span>
                            </div>
                            
                            <!-- Mindre ikoner i samma höjd som taggarna -->
                            <div class="flex items-center gap-1 shrink-0" data-stop-propagation="true">
                                <button data-action="openEditWorkoutModal" data-action-id="${w.id}" title="Redigera pass" class="p-1 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded transition">
                                    <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                                </button>
                                <button data-action="openCloneWorkoutModal" data-action-id="${w.id}" title="Kopiera och redigera" class="p-1 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded transition">
                                    <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                                </button>
                                <button data-action="deleteLibraryWorkout" data-action-id="${w.id}" title="Ta bort pass från biblioteket" class="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition">
                                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                </button>
                            </div>
                        </div>
        
                        <!-- Andra raden: Själva passnamnet och pil-knappen -->
                        <div class="flex items-center justify-between gap-3">
                            <button type="button" data-action="toggleLibraryCard" data-action-id="${w.id}" class="flex-1 text-left focus:outline-none min-w-0">
                                <h4 class="font-bold text-white text-sm leading-snug truncate">${name}</h4>
                            </button>
                            <button type="button" data-action="toggleLibraryCard" data-action-id="${w.id}" class="p-1.5 bg-slate-800/80 text-slate-400 rounded-lg shrink-0">
                                <i data-lucide="chevron-down" id="lib-chevron-${w.id}" class="w-4 h-4 transition-transform duration-200"></i>
                            </button>
                        </div>
                    </div>
        
                    <!-- Utfällbar detaljvy -->
                    <div id="lib-details-${w.id}" class="hidden px-4 pb-4 pt-1 border-t border-slate-800/80 space-y-3 bg-slate-950/30">
                        <div class="pt-2 space-y-3">
                            ${muscleMapHtml}
                            ${formattedBlocks}
                        </div>
                        <div class="pt-3 border-t border-slate-800/80 space-y-2">
                            <div class="flex items-center justify-between text-[11px] text-slate-400">
                                <span>Välj datum:</span>
                                <input type="date" id="date-${w.id}" value="${todayStr}" class="bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-indigo-500 font-mono">
                            </div>
                            <button data-action="scheduleIntervalsWorkout" data-action-args='["${w.id}","${encodeURIComponent(name)}","${sport}"]' class="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white rounded-xl flex items-center justify-center gap-2 transition shadow">
                                <i data-lucide="send" class="w-3.5 h-3.5"></i> Skicka till Kalender (${sport})
                            </button>
                        </div>
                    </div>
                </div>
            `;
            }).join('');
        
            if (window.lucide) lucide.createIcons();
        }

async function scheduleIntervalsWorkout(workoutId, encodedName, sportType = 'Run') {
            const workoutName = decodeURIComponent(encodedName);
            const dateInput = document.getElementById(`date-${workoutId}`);
            const targetDate = dateInput ? dateInput.value : toLocalDateString();
        
            const libWorkout = (appState.libraryWorkouts || []).find(w => String(w.id) === String(workoutId));
            const resolvedSport = (libWorkout && libWorkout.type)
                ? libWorkout.type
                : detectSportType(workoutName, libWorkout?.description || '', sportType);

            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');

            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }

            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/events`;
            const payload = buildEventPayload({
                dateStr: targetDate,
                name: workoutName,
                sportType: resolvedSport,
                description: getWorkoutText(libWorkout),
                workoutId: workoutId,
                externalId: `garminhub-${targetDate}-${workoutId}`
            });

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok || response.status === 201) {
                    alert(`✅ Passet "${workoutName}" (${resolvedSport}) har schemalagts den ${targetDate} och kopplas automatiskt till rätt sport på klockan!`);
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte schemalägga passet (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod vid kommunikation med Intervals.icu.');
            }
        }

async function scheduleIntervalsWorkoutWithCategory(workoutId, encodedName, category = 'WORKOUT', sportType = 'Run') {
            const workoutName = decodeURIComponent(encodedName);
            const targetDate = toLocalDateString();
            const libWorkout = (appState.libraryWorkouts || []).find(w => String(w.id) === String(workoutId));
            const resolvedSport = (libWorkout && libWorkout.type)
                ? libWorkout.type
                : detectSportType(workoutName, getWorkoutText(libWorkout), sportType);

            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');

            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }

            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/events`;
            const payload = buildEventPayload({
                dateStr: targetDate,
                name: workoutName,
                sportType: resolvedSport,
                description: getWorkoutText(libWorkout),
                workoutId: workoutId,
                category: category,
                externalId: `garminhub-${targetDate}-${workoutId}`
            });

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok || response.status === 201) {
                    alert(`✅ Passet "${workoutName}" (${resolvedSport}) har skickats till din kalender för idag!`);
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte schemalägga passet (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod vid kommunikation med Intervals.icu.');
            }
        }

async function sendCustomWorkout() {
            const nameInput = document.getElementById('customWorkoutName');
            const dateInput = document.getElementById('customWorkoutDate');
            const textInput = document.getElementById('customWorkoutText');

            const name = nameInput.value.trim() || 'Eget pass';
            const workoutDate = dateInput.value || toLocalDateString();
            const text = normalizeWorkoutSyntax(textInput.value);

            if (!text) {
                alert('Vänligen klistra in passbeskrivningen i textrutan.');
                return;
            }

            const sportType = detectSportType(name, text);
            await sendWorkoutDirectly(workoutDate, name, text, sportType);
            nameInput.value = '';
            textInput.value = '';
        }

async function sendWorkoutDirectly(workoutDate, workoutTitle, workoutText, sportType = 'Run') {
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');

            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }

            const cleanName = workoutTitle.replace(/\.txt$/i, '');
            const cleanText = normalizeWorkoutSyntax(workoutText);
            const resolvedSport = detectSportType(cleanName, cleanText, sportType);
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/events`;
            const payload = {
                category: 'WORKOUT',
                start_date_local: `${workoutDate}T00:00:00`,
                type: resolvedSport,
                name: cleanName,
                description: cleanText
            };

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok || response.status === 201) {
                    alert(`✅ Passet "${cleanName}" (${resolvedSport}) har skickats till Intervals.icu för datum ${workoutDate}!`);
                    fetchIntervalsData();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte skicka passet (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod vid kommunikation med Intervals.icu.');
            }
        }

async function saveNewWorkoutToLibrary() {
            const nameInput = document.getElementById('libCreateName');
            const sportSelect = document.getElementById('libCreateSport');
            const descInput = document.getElementById('libCreateDesc');
        
            const name = nameInput.value.trim();
            const sportType = sportSelect.value;
            const description = normalizeWorkoutSyntax(descInput.value);
        
            if (!name || !description) {
                alert('Vänligen fyll i både passnamn och beskrivning.');
                return;
            }
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
        
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
        
            try {
                // 1. Försök hitta folder_id från ett redan inläst pass i biblioteket
                let targetFolderId = null;
                if (appState.libraryWorkouts && appState.libraryWorkouts.length > 0) {
                    const existingWithFolder = appState.libraryWorkouts.find(w => w.folder_id);
                    if (existingWithFolder) {
                        targetFolderId = existingWithFolder.folder_id;
                    }
                }
        
                // 2. Fallback: Hämta mappar direkt från Intervals.icu och leta efter "Mina Pass"
                if (!targetFolderId) {
                    const folderRes = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}/folders`, {
                        headers: { 'Authorization': authHeader }
                    });
                    if (folderRes.ok) {
                        const folders = await folderRes.json();
                        const minaPassFolder = folders.find(f => (f.name || '').toLowerCase() === 'mina pass') || folders[0];
                        if (minaPassFolder) targetFolderId = minaPassFolder.id;
                    }
                }
        
                // 3. Skicka passet inklusive folder_id
                const url = `https://intervals.icu/api/v1/athlete/${athleteId}/workouts`;
                const payload = {
                    folder_id: targetFolderId,
                    name: name,
                    type: sportType,
                    description: description
                };
        
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
        
                if (response.ok || response.status === 201) {
                    alert(`✅ Passet "${name}" har sparats i mappen "Mina Pass" på Intervals.icu!`);
                    nameInput.value = '';
                    descInput.value = '';
                    fetchLibraryWorkouts();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte spara till biblioteket (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod vid sparandet.');
            }
        }

function openCloneWorkoutModal(workoutId) {
            const workouts = appState.libraryWorkouts || [];
            const workout = workouts.find(w => String(w.id) === String(workoutId));
            if (!workout) {
                alert('Hittade inte passet i biblioteket.');
                return;
            }
        
            // Nollställ aktivt redigerings-ID så vi inte råkar skriva över originalet av misstag
            appState.activeEditingWorkoutId = null;
        
            const nameEl = document.getElementById('modalEditName');
            const sportEl = document.getElementById('modalEditSport');
            const descEl = document.getElementById('modalEditDesc');
            const modalEl = document.getElementById('editWorkoutModal');
        
            const baseName = workout.name || 'Namnlöst pass';
            const rawDesc = workout.description ?? '';
            const detectedSport = detectSportType(baseName, rawDesc, workout.type || workout.sport_type);
        
            if (nameEl) nameEl.value = `${baseName} (Kopia)`;
            if (sportEl) sportEl.value = detectedSport;
            if (descEl) descEl.value = rawDesc;
        
            if (modalEl) {
                modalEl.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            }
        }

function openEditWorkoutModal(workoutId) {
            const workouts = appState.libraryWorkouts || [];
            const workout = workouts.find(w => String(w.id) === String(workoutId));
            if (!workout) {
                alert('Hittade inte passet i biblioteket.');
                return;
            }
        
            appState.activeEditingWorkoutId = workout.id;
        
            const nameEl = document.getElementById('modalEditName');
            const sportEl = document.getElementById('modalEditSport');
            const descEl = document.getElementById('modalEditDesc');
            const modalEl = document.getElementById('editWorkoutModal');
        
            const rawName = workout.name || '';
            const rawDesc = workout.description ?? '';
            const detectedSport = detectSportType(rawName, rawDesc, workout.type || workout.sport_type);
        
            if (nameEl) nameEl.value = rawName;
            if (sportEl) sportEl.value = detectedSport;
            if (descEl) descEl.value = rawDesc;
        
            if (modalEl) {
                modalEl.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            }
        }

function closeEditWorkoutModal() {
            const modalEl = document.getElementById('editWorkoutModal');
            if (modalEl) modalEl.classList.add('hidden');
            appState.activeEditingWorkoutId = null;
        }

async function updateExistingWorkout() {
            const workoutId = appState.activeEditingWorkoutId;
            if (!workoutId) {
                alert('Klicka först på penna-ikonen (Redigera) på ett pass i listan för att välja vilket befintligt pass som ska uppdateras.');
                return;
            }
            const nameInput = document.getElementById('libCreateName');
            const sportSelect = document.getElementById('libCreateSport');
            const descInput = document.getElementById('libCreateDesc');
            const editName = document.getElementById('modalEditName');
            const editSport = document.getElementById('modalEditSport');
            const editDesc = document.getElementById('modalEditDesc');
            if (editName && nameInput?.value.trim()) editName.value = nameInput.value.trim();
            if (editSport && sportSelect?.value) editSport.value = sportSelect.value;
            if (editDesc && descInput?.value.trim()) editDesc.value = descInput.value.trim();
            return saveModalUpdateExisting();
        }

async function saveModalUpdateExisting() {
            const workoutId = appState.activeEditingWorkoutId;
            if (!workoutId) return;
        
            const name = (document.getElementById('modalEditName')?.value || '').trim();
            const sportType = document.getElementById('modalEditSport')?.value || 'Run';
            const description = normalizeWorkoutSyntax(document.getElementById('modalEditDesc')?.value || '');
        
            if (!name || !description) {
                alert('Passnamn och beskrivning får inte vara tomma.');
                return;
            }
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/workouts/${workoutId}`;
        
            try {
                const response = await fetch(url, {
                    method: 'PUT',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, type: sportType, description })
                });
        
                if (response.ok) {
                    alert(`✅ Passet "${name}" har uppdaterats!`);
                    closeEditWorkoutModal();
                    fetchLibraryWorkouts();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte uppdatera (${response.status}): ${errText}`);
                }
            } catch (err) {
                console.error(err);
                alert('Nätverksfel vid uppdatering.');
            }
        }

async function saveModalAsNewWorkout() {
            const name = (document.getElementById('modalEditName')?.value || '').trim();
            const sportType = document.getElementById('modalEditSport')?.value || 'Run';
            const description = normalizeWorkoutSyntax(document.getElementById('modalEditDesc')?.value || '');
        
            if (!name || !description) {
                alert('Passnamn och beskrivning får inte vara tomma.');
                return;
            }
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
        
            const existingWithFolder = (appState.libraryWorkouts || []).find(w => w.folder_id);
            const targetFolderId = existingWithFolder ? existingWithFolder.folder_id : null;
        
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/workouts`;
            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ folder_id: targetFolderId, name, type: sportType, description })
                });
        
                if (response.ok || response.status === 201) {
                    alert(`✅ Nytt pass "${name}" sparat i biblioteket!`);
                    closeEditWorkoutModal();
                    fetchLibraryWorkouts();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte skapa nytt pass (${response.status}): ${errText}`);
                }
            } catch (err) {
                console.error(err);
                alert('Nätverksfel vid skapande.');
            }
        }

async function cloneWorkoutToNew(workoutId) {
            if (!appState.libraryWorkouts) return;
            const workout = appState.libraryWorkouts.find(w => w.id === workoutId);
            if (!workout) return;
        
            const newName = prompt('Vad vill du att det nya kopierade passet ska heta?', `${workout.name} (Kopia)`);
            if (!newName) return;
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            let targetFolderId = workout.folder_id || null;
            
            if (!targetFolderId) {
                const existingWithFolder = appState.libraryWorkouts.find(w => w.folder_id);
                if (existingWithFolder) targetFolderId = existingWithFolder.folder_id;
            }
        
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/workouts`;
            const payload = {
                folder_id: targetFolderId,
                name: newName,
                type: workout.type || 'Run',
                description: workout.description || ''
            };
        
            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
        
                if (response.ok || response.status === 201) {
                    alert(`✅ En kopia av passet har sparats som "${newName}" i ditt bibliotek!`);
                    fetchLibraryWorkouts();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte skapa kopia (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod.');
            }
        }

async function deleteLibraryWorkout(workoutId) {
            const workouts = appState.libraryWorkouts || [];
            const workout = workouts.find(w => String(w.id) === String(workoutId));
            if (!workout) {
                alert('Hittade inte passet i biblioteket.');
                return;
            }
        
            const workoutName = workout.name || 'Namnlöst pass';
            const confirmed = confirm(`Är du säker på att du vill ta bort "${workoutName}" permanent från ditt Intervals.icu-bibliotek?`);
            if (!confirmed) return;
        
            const apiKey = appState.apiKey || localStorage.getItem('icu_api_key');
            const athleteId = appState.athleteId || localStorage.getItem('icu_athlete_id');
            if (!apiKey || !athleteId) {
                openSettingsModal();
                return;
            }
        
            const authHeader = 'Basic ' + btoa('API_KEY:' + apiKey);
            const url = `https://intervals.icu/api/v1/athlete/${athleteId}/workouts/${workout.id}`;
        
            try {
                const response = await fetch(url, {
                    method: 'DELETE',
                    headers: { 'Authorization': authHeader }
                });
        
                if (response.ok || response.status === 200 || response.status === 204) {
                    if (String(appState.activeEditingWorkoutId) === String(workout.id)) {
                        appState.activeEditingWorkoutId = null;
                    }
                    alert(`🗑️ Passet "${workoutName}" har tagits bort från biblioteket.`);
                    fetchLibraryWorkouts();
                } else {
                    const errText = await response.text();
                    alert(`Kunde inte ta bort passet (${response.status}): ${errText}`);
                }
            } catch (error) {
                console.error(error);
                alert('Ett nätverksfel uppstod vid borttagning.');
            }
        }
