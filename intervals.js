if (window.Chart) {
            Chart.defaults.interaction = {
                mode: 'index',
                intersect: false
            };
            if (Chart.defaults.plugins && Chart.defaults.plugins.legend) {
                Chart.defaults.plugins.legend.align = 'start';
            }
            Chart.defaults.plugins.tooltip = {
                ...Chart.defaults.plugins.tooltip,
                enabled: true,
                mode: 'index',
                intersect: false
            };
        }

        const ACTIVITY_CATEGORIES = {
            run: { key: 'run', label: 'Löpning', hex: '#6366f1', badgeClass: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30', borderClass: 'border-indigo-500/50', dotClass: 'bg-indigo-500' },
            walk: { key: 'walk', label: 'Promenad', hex: '#38bdf8', badgeClass: 'bg-sky-500/15 text-sky-400 border border-sky-500/30', borderClass: 'border-sky-500/50', dotClass: 'bg-sky-400' },
            strength: { key: 'strength', label: 'Styrketräning', hex: '#10b981', badgeClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30', borderClass: 'border-emerald-500/50', dotClass: 'bg-emerald-500' },
            ride: { key: 'ride', label: 'Cykel', hex: '#f59e0b', badgeClass: 'bg-amber-500/15 text-amber-400 border border-amber-500/30', borderClass: 'border-amber-500/50', dotClass: 'bg-amber-500' },
            cardio: { key: 'cardio', label: 'Crosstrainer / Cardio', hex: '#f43f5e', badgeClass: 'bg-rose-500/15 text-rose-400 border border-rose-500/30', borderClass: 'border-rose-500/50', dotClass: 'bg-rose-500' },
            swim: { key: 'swim', label: 'Simning', hex: '#14b8a6', badgeClass: 'bg-teal-500/15 text-teal-400 border border-teal-500/30', borderClass: 'border-teal-500/50', dotClass: 'bg-teal-500' },
            mobility: { key: 'mobility', label: 'Rörlighet / Yoga', hex: '#a855f7', badgeClass: 'bg-purple-500/15 text-purple-400 border border-purple-500/30', borderClass: 'border-purple-500/50', dotClass: 'bg-purple-500' },
            other: { key: 'other', label: 'Övrigt', hex: '#94a3b8', badgeClass: 'bg-slate-700/60 text-slate-300 border border-slate-600', borderClass: 'border-slate-500/50', dotClass: 'bg-slate-400' }
        };

        function classifyActivity(act) {
            const type = (act.type || '').toLowerCase();
            const name = (act.name || '').toLowerCase();

            if (type.includes('run') || type.includes('trail') || name.includes('löpning')) return ACTIVITY_CATEGORIES.run;
            if (type.includes('walk') || type.includes('hike') || name.includes('promenad') || name.includes('gång')) return ACTIVITY_CATEGORIES.walk;
            if (type.includes('weight') || type.includes('strength') || type.includes('workout') || name.includes('styrka') || name.includes('gym') || name.includes('rehab')) return ACTIVITY_CATEGORIES.strength;
            if (type.includes('ride') || type.includes('cycling') || type.includes('bike') || name.includes('cykel') || name.includes('spinning')) return ACTIVITY_CATEGORIES.ride;
            if (type.includes('elliptical') || type.includes('row') || type.includes('stair') || type.includes('cardio') || name.includes('crosstrainer') || name.includes('rodd')) return ACTIVITY_CATEGORIES.cardio;
            if (type.includes('swim') || name.includes('sim')) return ACTIVITY_CATEGORIES.swim;
            if (type.includes('yoga') || type.includes('stretch') || type.includes('pilates') || name.includes('yoga') || name.includes('rörlighet')) return ACTIVITY_CATEGORIES.mobility;
            return ACTIVITY_CATEGORIES.other;
        }

        function detectSportType(title = '', desc = '', explicitType = '') {
            const explicit = (explicitType || '').trim();
            const supported = ['Run', 'Elliptical', 'Ride', 'WeightTraining', 'Swim', 'Walk', 'Rowing'];
            if (explicit && supported.includes(explicit)) {
                return explicit;
            }
        
            // Gissa i första hand på passets titel så en enskild maskinövning i beskrivningen inte skriver över sporten
            const titleLower = String(title || '').toLowerCase();
            const fullText = `${title} ${desc}`.toLowerCase();
        
            if (titleLower.includes('[styrka]') || titleLower.includes('[rehab')) {
                if (titleLower.includes('promenad') || titleLower.includes('walk')) return 'Walk';
                if (titleLower.includes('cykel') || titleLower.includes('bike') || titleLower.includes('ride')) return 'Ride';
                if (titleLower.includes('crosstrainer') || titleLower.includes('elliptical')) return 'Elliptical';
                if (titleLower.includes('rodd') || titleLower.includes('rowing')) return 'Rowing';
                return 'WeightTraining';
            }
        
            if (fullText.includes('powerwalk') || fullText.includes('hiking') || fullText.includes('promenad')) {
                return 'Walk';
            }
            if (fullText.includes('crosstrainer') || fullText.includes('elliptical') || fullText.includes('cross trainer') || / cross /.test(fullText)) {
                return 'Elliptical';
            }
            if (fullText.includes('cykel') || fullText.includes('spinning') || fullText.includes('bike') || fullText.includes('ride') || fullText.includes('trainer')) {
                return 'Ride';
            }
            if (fullText.includes('rodd') || fullText.includes('rowing')) {
                return 'Rowing';
            }
            if (fullText.includes('simning') || fullText.includes('swim') || fullText.includes('aqua')) {
                return 'Swim';
            }
            if (fullText.includes('styrka') || fullText.includes('tåhäv') || fullText.includes('tahav') || fullText.includes('gym') || fullText.includes('rehab') || fullText.includes('rörlighet') || fullText.includes('yoga') || fullText.includes('core') || fullText.includes('säte')) {
                return 'WeightTraining';
            }
            return 'Run';
        }

        function normalizeWorkoutSyntax(rawText = '') {
            return String(rawText || '')
                .replace(/\r?\n/g, '\n')
                .split('\n')
                .map(line => line.trim())
                .join('\n')
                .trim();
        }

        // Passtexten (Intervals-syntax) ligger i "description". workout_doc är ett objekt och får aldrig användas som text.
        function getWorkoutText(w) {
            return (w && typeof w.description === 'string') ? w.description : '';
        }

        // Intervals.icu kopierar INTE strukturen från workout_id när ett event skapas,
        // därför skickas passtexten alltid med som description (annars blir passet tomt).
        function buildEventPayload({ dateStr, name, sportType, description, workoutId = null, category = 'WORKOUT' }) {
            let desc = normalizeWorkoutSyntax(description || '');
            if (/^Ingen (beskrivning|passstruktur)/i.test(desc) || desc === '[object Object]') desc = '';
            const payload = {
                category: category,
                start_date_local: `${dateStr}T00:00:00`,
                type: sportType,
                name: name
            };
            if (workoutId) payload.workout_id = workoutId;
            if (desc) payload.description = desc;
            return payload;
        }

        function splitComboWorkout(item) {
            const title = (item.title || '').trim();
            const desc = normalizeWorkoutSyntax(item.desc || '');
            const lowerTitle = title.toLowerCase();
        
            if (
                lowerTitle.includes('return-to-run') &&
                (
                    lowerTitle.includes('crosstrainer') ||
                    lowerTitle.includes('cross') ||
                    desc.toLowerCase().includes('crosstrainer')
                )
            ) {
                return [
                    {
                        title: '[FatMax] Return-to-Run Test (4x 1m jogg / 2m gång)',
                        sportType: 'Run',
                        desc: '- 5m Walk Warmup\n\nMain Set 4x\n- 1m FatMax Z2 (100-124 bpm)\n- 2m Walk\n\n- 3m Cooldown Walk'
                    },
                    {
                        title: '[FatMax] Crosstrainer 40 min',
                        sportType: 'Elliptical',
                        desc: '- 5m Warmup Z1\n- 30m FatMax Z2 (105-124 bpm)\n- 5m Cooldown Z1'
                    }
                ];
            }
        
            if (title.includes('+')) {
                // Ta bort eventuellt prefix som "Långpass-ersättning:" innan uppdelning på "+"
                const colonIdx = title.indexOf(':');
                const tagPrefixMatch = title.match(/^(\[[^\]]+\])\s*/);
                const tagPrefix = tagPrefixMatch ? `${tagPrefixMatch[1]} ` : '[FatMax] ';
                const cleanBody = colonIdx !== -1
                    ? title.slice(colonIdx + 1).trim()
                    : title.replace(/^\[[^\]]+\]\s*/, '').trim();
        
                const rawParts = cleanBody.split('+').map(p => p.trim()).filter(Boolean);
                const lines = desc.split('\n').map(l => l.trim()).filter(Boolean);
        
                const inferPartSport = (partText, matchedLine) => {
                    const combined = `${partText} ${matchedLine}`.toLowerCase();
                    if (/cykel|bike|cycling|spinning|trainer/i.test(combined)) return 'Ride';
                    if (/cross|crosstrainer|elliptical|ct\b/i.test(combined)) return 'Elliptical';
                    if (/rodd|row|rowing/i.test(combined)) return 'Rowing';
                    if (/löp|run|jogg/i.test(combined)) return 'Run';
                    if (/promenad|walk|hiking/i.test(combined)) return 'Walk';
                    return detectSportType(partText, matchedLine);
                };
        
                const formatCleanPartTitle = (partText, sportType, mins) => {
                    if (sportType === 'Ride') return `${tagPrefix}Cykel ${mins} min`;
                    if (sportType === 'Elliptical') return `${tagPrefix}Crosstrainer ${mins} min`;
                    if (sportType === 'Rowing') return `${tagPrefix}Rodd ${mins} min`;
                    return `${tagPrefix}${partText}`;
                };
        
                if (rawParts.length >= 2) {
                    return rawParts.map((partTitle, idx) => {
                        // Matcha rad i beskrivningen som hör till just denna sport (fallback till lines[idx])
                        const isCyclePart = /cykel|bike|cycling|spinning/i.test(partTitle);
                        const isCrossPart = /cross|crosstrainer|elliptical|ct\b/i.test(partTitle);
                        const sportMatchedLine = lines.find(l =>
                            (isCyclePart && /cykel|bike|cycling|spinning/i.test(l)) ||
                            (isCrossPart && /cross|crosstrainer|elliptical|ct\b/i.test(l))
                        ) || lines[idx] || '';
        
                        const sportType = inferPartSport(partTitle, sportMatchedLine);
                        const minMatch = `${partTitle} ${sportMatchedLine}`.match(/(\d+)\s*m(in)?/i);
                        const mins = minMatch ? parseInt(minMatch[1], 10) : 30;
        
                        let structuredDesc = '';
                        if (mins >= 15) {
                            const mainMins = Math.max(5, mins - 10);
                            structuredDesc = `- 5m Warmup Z1\n- ${mainMins}m FatMax Z2 (105-124 bpm)\n- 5m Cooldown Z1`;
                        } else {
                            structuredDesc = `- ${mins}m Z2 (105-124 bpm)`;
                        }
        
                        return {
                            title: formatCleanPartTitle(partTitle, sportType, mins),
                            sportType,
                            desc: normalizeWorkoutSyntax(structuredDesc)
                        };
                    });
                }
            }
        
            return [
                {
                    workoutId: item.workoutId || null,
                    title: title,
                    sportType: detectSportType(title, desc, item.sportType),
                    desc: desc
                }
            ];
        }



        function setStatus(message) {
            const statusText = document.getElementById('statusText');
            if (statusText) statusText.textContent = message;
        }


















) {
            const readiness = evaluateTrainingReadiness(analysis, maxPain, isRedLight);
            if (appState.useCoachGenieMode || readiness.highAcwrOrAchillesFlag) {
                return buildCoachGenieDayCard(dayIndex, readiness, weekNum, weekOffset, seed, usedTitles);
            }
            const rot = weekNum + weekOffset + seed;
            const usedLongRun = Boolean(weekState && weekState.usedLongRun);
        
            const hasTag = (w, tag) => (w.name || '').toLowerCase().includes(tag.toLowerCase());
            const hasWord = (w, words) => words.some(word => (w.name || '').toLowerCase().includes(word));
            const isRunWorkout = (w) => detectSportType(w.name || '', w.description || '', w.sport_type || w.type) === 'Run';
        
            const isLongRun = (w) => {
                if (!isRunWorkout(w)) return false;
                const lower = (w.name || '').toLowerCase();
                const mins = estimateWorkoutMinutes(w);
                return lower.includes('långpass') || lower.includes('langpass') || lower.includes('90m') || lower.includes('100m') || mins >= 60;
            };
        
            const isControlledRun = (w, allowLongRun = false) => {
                if (!isRunWorkout(w)) return false;
                const long = isLongRun(w);
                if (long && (!allowLongRun || usedLongRun || readiness.mode !== 'BALANCED_PROGRESSION')) {
                    return false;
                }
                const lower = (w.name || '').toLowerCase();
                const mins = estimateWorkoutMinutes(w);
                const isHard = lower.includes('tröskel') || lower.includes('troskel') || lower.includes('vo2') || lower.includes('intervall') || lower.includes('tusing') || lower.includes('backe');
                if (isHard && readiness.mode !== 'BALANCED_PROGRESSION') return false;
                if (readiness.mode === 'CAUTIOUS_RETURN' && (lower.includes('fartlek') || mins > readiness.maxRunMinutes)) return false;
                if (!long && readiness.maxRunMinutes > 0 && mins > readiness.maxRunMinutes + 5) return false;
                return true;
            };
        
            const finalizeCard = (workout, tag, tagClass) => {
                const card = buildDayCardFromWorkout(workout, tag, tagClass);
                if (card && workout) {
                    card.isLongRun = isLongRun(workout);
                }
                return card;
            };
        
            // Måndag: Rörlighet / Säte / Yoga (eller vadrehab om höft/rygg inte stramar)
            if (dayIndex === 0) {
                const monPass = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, readiness.prioritizeMobility ? ['rorlighet', 'rörlighet', 'yoga', 'sate', 'säte', 'core'] : ['tahav', 'tåhäv', 'styrka', 'rorlighet', 'rörlighet']),
                    w => hasTag(w, '[Rehab]'),
                    rot,
                    usedTitles
                );
                return finalizeCard(monPass, '[Rehab · Rörlighet/Säte]');
            }
        
            // Tisdag: Kortare/kontrollerat löppass 1 (aldrig långpass), annars alternativ kondition / avlastning
            if (dayIndex === 1) {
                if (!readiness.allowRunning) {
                    const redPass = pickLibraryWorkout(
                        w => hasTag(w, '[Rehab]') && hasWord(w, ['rorlighet', 'rörlighet', 'yoga', 'promenad', 'vila', 'cykel']),
                        w => hasTag(w, '[Rehab]'),
                        rot,
                        usedTitles
                    );
                    return finalizeCard(redPass, '[Avlastning]', 'bg-rose-500/10 text-rose-400 border border-rose-500/20');
                }
                const tueRun = pickLibraryWorkout(
                    w => isControlledRun(w, false) && hasTag(w, '[FatMax]'),
                    w => isControlledRun(w, false),
                    rot,
                    usedTitles
                );
                if (tueRun) return finalizeCard(tueRun, '[Löpning · FatMax]');
                return finalizeCard(
                    pickLibraryWorkout(w => hasTag(w, '[Rehab]') && hasWord(w, ['cykel', 'crosstrainer', 'rodd']), w => hasTag(w, '[Rehab]'), rot, usedTitles),
                    '[Kvalitet Alt]'
                );
            }
        
            // Onsdag: Alternativ kondition (Crosstrainer / Cykel / Rodd)
            if (dayIndex === 2) {
                const wedAlt = pickLibraryWorkout(
                    w => (hasTag(w, '[Rehab]') || hasTag(w, '[FatMax]')) && hasWord(w, ['crosstrainer', 'cykel', 'rodd', 'aqua']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 1,
                    usedTitles
                );
                return finalizeCard(wedAlt, '[Alt Kondition]');
            }
        
            // Torsdag: Lugnt löppass 2 (aldrig långpass) om maxRunsPerWeek >= 2, annars alternativ kondition
            if (dayIndex === 3) {
                if (readiness.allowRunning && readiness.maxRunsPerWeek >= 2) {
                    const thuRun = pickLibraryWorkout(
                        w => isControlledRun(w, false) && hasTag(w, '[FatMax]') && !hasWord(w, ['90m', '100m', 'back_to_back']),
                        w => isControlledRun(w, false),
                        rot + 2,
                        usedTitles
                    );
                    if (thuRun) return finalizeCard(thuRun, '[Löpning · Lugn]');
                }
                const thuAlt = pickLibraryWorkout(
                    w => (hasTag(w, '[Rehab]') || hasTag(w, '[FatMax]')) && hasWord(w, ['crosstrainer', 'cykel', 'rodd', 'power', 'hiking']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 2,
                    usedTitles
                );
                return finalizeCard(thuAlt, '[FatMax Alt]');
            }
        
            // Fredag: Återhämtning / Promenad / Vila
            if (dayIndex === 4) {
                const friPass = pickLibraryWorkout(
                    w => hasTag(w, '[Rehab]') && hasWord(w, ['vila', 'promenad', 'yoga', 'rorlighet', 'rörlighet']),
                    w => hasTag(w, '[Rehab]'),
                    rot + 3,
                    usedTitles
                );
                return finalizeCard(friPass, '[Återhämtning]', 'bg-slate-700 text-slate-300');
            }
        
            // Lördag: Högst ETT långpass i veckan när dagsform, ACWR och maxRunsPerWeek tillåter – annars kortare FatMax eller alternativ kondition
            if (dayIndex === 5) {
                if (readiness.allowRunning && readiness.maxRunsPerWeek >= 3 && maxPain <= 1) {
                    const canPickLong = !usedLongRun && readiness.mode === 'BALANCED_PROGRESSION';
                    const satRun = canPickLong
                        ? (pickLibraryWorkout(
                            w => isControlledRun(w, true) && hasTag(w, '[FatMax]') && isLongRun(w),
                            w => isControlledRun(w, false) && hasTag(w, '[FatMax]'),
                            rot + 1,
                            usedTitles
                        ) || pickLibraryWorkout(
                            w => isControlledRun(w, false) && hasTag(w, '[FatMax]'),
                            w => isControlledRun(w, false),
                            rot + 1,
                            usedTitles
                        ))
                        : pickLibraryWorkout(
                            w => isControlledRun(w, false) && hasTag(w, '[FatMax]'),
                            w => isControlledRun(w, false),
                            rot + 1,
                            usedTitles
                        );
                    if (satRun) return finalizeCard(satRun, '[Löpning · FatMax]');
                }
                const satAlt = pickLibraryWorkout(
                    w => (hasTag(w, '[FatMax]') && hasWord(w, ['power', 'hiking'])) || (hasTag(w, '[Rehab]') && hasWord(w, ['cykel', 'crosstrainer', 'rodd', 'promenad'])),
                    w => hasTag(w, '[Rehab]'),
                    rot + 1,
                    usedTitles
                );
                return finalizeCard(satAlt, '[Långpass Alt]');
            }
        
            // Söndag: Vadrehab / Tåhävningar / Styrka (och lätt rörlighet)
            const sunRehab = pickLibraryWorkout(
                w => hasTag(w, '[Rehab]') && hasWord(w, ['tahav', 'tåhäv', 'vad', 'styrka', 'core', 'fot', 'rorlighet', 'rörlighet']),
                w => hasTag(w, '[Rehab]'),
                rot + 2,
                usedTitles
            );
            return finalizeCard(sunRehab, '[Vad & Styrka]');
        }
) {
    const text = `${workoutOrCard.name || workoutOrCard.title || ''} ${workoutOrCard.description || workoutOrCard.desc || ''}`.toLowerCase();
    if (
        text.includes('vila') &&
        !text.includes('intervall') &&
        !text.includes('fartlek')
    ) {
        return 'rest';
    }
    if (
        text.includes('rehab') ||
        text.includes('rörlighet') ||
        text.includes('rorlighet') ||
        text.includes('yoga') ||
        text.includes('promenad') ||
        text.includes('tåhäv') ||
        text.includes('tahav') ||
        text.includes('styrka')
    ) {
        return 'rehab_strength';
    }
    if (
        text.includes('tröskel') ||
        text.includes('troskel') ||
        text.includes('vo2') ||
        text.includes('intervall') ||
        text.includes('tusing') ||
        text.includes('fartlek') ||
        text.includes('norska')
    ) {
        return 'hard';
    }
    return 'easy';
}
) {
    const intensity = classifyWorkoutIntensity(card);
    const text = `${card.title || card.name || ''} ${card.desc || card.description || ''}`.toLowerCase();
    return (
        intensity === 'rehab_strength' ||
        card.sportType === 'WeightTraining' ||
        text.includes('styrka') ||
        text.includes('rehab') ||
        text.includes('tåhäv') ||
        text.includes('tahav') ||
        text.includes('säte') ||
        text.includes('sate') ||
        text.includes('höft') ||
        text.includes('hoft')
    );
}
, maxPain = 0, isRedLight = false) {
    const readiness = typeof evaluateTrainingReadiness === 'function'
        ? evaluateTrainingReadiness(analysis, maxPain, isRedLight)
        : {
            mode: isRedLight ? 'NO_RUN_REHAB' : (maxPain >= 2 ? 'CAUTIOUS_RETURN' : 'BALANCED_PROGRESSION'),
            allowRunning: !isRedLight && maxPain < 4,
            maxRunsPerWeek: isRedLight ? 0 : (maxPain >= 2 ? 2 : 3),
            maxRunMinutes: isRedLight ? 0 : (maxPain >= 2 ? 25 : 50),
            prioritizeMobility: maxPain >= 2 || Boolean(analysis.isReturnToRun),
            calfTrend: typeof getRecentCalfPainTrend === 'function' ? getRecentCalfPainTrend() : { todayVal: maxPain, isRising: false }
        };

    const w = appState.wellnessMetrics || {};
    const acwr = Number(appState.latestAcwr || 0);
    const poorBiometrics = Boolean(
        (w.sleepHours !== null && w.sleepHours !== undefined && w.sleepHours < 6) ||
        (typeof w.hrvDiffPct === 'number' && w.hrvDiffPct <= -15) ||
        (typeof w.rhrDiff === 'number' && w.rhrDiff >= 3)
    );

    const maxHardPerWeek = readiness.mode === 'BALANCED_PROGRESSION' && !poorBiometrics ? 2 : 1;
    const targetStrengthPerWeek = 2;

    const tips = [];
    const warnings = [];

    if (readiness.calfTrend?.todayVal >= 2 || readiness.calfTrend?.isRising) {
        warnings.push(`Vad/hälsena: ${readiness.calfTrend.todayVal}/10${readiness.calfTrend.isRising ? ' (stigande trend)' : ''} – håll löpvolym och vadbelastning extra kontrollerade.`);
    } else {
        tips.push(`Vad/hälsena ligger lugnt (${readiness.calfTrend?.todayVal ?? maxPain}/10) – behåll förebyggande soleus- & vadstyrka 2×/vecka.`);
    }

    if (acwr > 1.35 || analysis.isReturnToRun) {
        warnings.push(`ACWR ${acwr > 0 ? acwr.toFixed(2) : '–'} / återkomstläge: dämpad löptid (max ${readiness.maxRunMinutes} min) med stöd av crosstrainer/cykel.`);
    } else {
        tips.push(`Sikta på minst 80% lugn aerob bas (FatMax ≤124 bpm / skonsam alt. kondition) och max ${maxHardPerWeek} kvalitetsinslag/vecka.`);
    }

    if (poorBiometrics) {
        warnings.push(`Återhämtningssignal (sömn ${w.sleepHours ?? '–'}h, HRV ${w.hrvDiffPct ?? 0}%, RHR diff ${w.rhrDiff ?? 0} bpm) – prioritera kvalitet före kvantitet.`);
    }

    return {
        readiness,
        poorBiometrics,
        maxHardPerWeek,
        targetStrengthPerWeek,
        tips,
        warnings,
        counts: {
            runs: 0,
            hard: 0,
            strength: 0,
            longRuns: 0
        }
    };
}
, planContext = {}) {
    const name = String(workout?.name || '');
    const desc = String(workout?.description || '');
    const lower = `${name} ${desc}`.toLowerCase();
    const sport = detectSportType(name, desc, workout?.sport_type || workout?.type);
    const intensity = classifyWorkoutIntensity({ name, description: desc });
    const mins = typeof estimateWorkoutMinutes === 'function' ? estimateWorkoutMinutes(workout) : 30;
    const isLong = sport === 'Run' && (lower.includes('långpass') || lower.includes('langpass') || lower.includes('90m') || lower.includes('100m') || mins >= 60);

    let score = 0;

    // Undvik dubbletter i samma planeringsperiod
    if (dayContext.usedTitles && (dayContext.usedTitles.has(name.toLowerCase().trim()) || dayContext.usedTitles.has(workout.id))) {
        score -= 40;
    }

    // Löpningsregler
    if (sport === 'Run') {
        if (!planContext.readiness?.allowRunning) return -999;
        if (planContext.counts.runs >= planContext.readiness.maxRunsPerWeek) return -500;
        if (isLong && (planContext.counts.longRuns >= 1 || planContext.readiness.mode !== 'BALANCED_PROGRESSION')) return -400;
        if (!isLong && planContext.readiness.maxRunMinutes > 0 && mins > planContext.readiness.maxRunMinutes + 5) {
            score -= 80;
        }
        if (dayContext.preferRun) score += 35;
        if (lower.includes('fatmax')) score += 25;
    }

    // Hård intensitet / 80/20-tak
    if (intensity === 'hard') {
        if (planContext.counts.hard >= planContext.maxHardPerWeek || planContext.poorBiometrics || planContext.readiness?.mode !== 'BALANCED_PROGRESSION') {
            return -350;
        }
        if (dayContext.prevWasHard) score -= 120;
        if (dayContext.preferHard) score += 25;
    } else if (intensity === 'easy' || intensity === 'rehab_strength') {
        if (dayContext.prevWasHard) score += 20;
    }

    // Styrka & rehab (inkl. tungt underkropp dagen före löpning)
    const isStrength = isStrengthOrRehabCard({ title: name, desc, sportType: sport });
    const isHeavyLower = typeof isHeavyLowerBodyWorkout === 'function'
        ? isHeavyLowerBodyWorkout({ title: name, desc, sportType: sport })
        : false;

    if (isHeavyLower && dayContext.nextDayIsRun) {
        score -= 250;
    }

    if (dayContext.preferStrength) {
        if (isStrength) score += 45;
        if (planContext.counts.strength < planContext.targetStrengthPerWeek && isStrength) score += 25;
        if (planContext.readiness?.prioritizeMobility && (lower.includes('rörlighet') || lower.includes('rorlighet') || lower.includes('yoga') || lower.includes('säte') || lower.includes('sate'))) {
            score += 20;
        }
    }

    if (dayContext.preferAltCardio && ['Elliptical', 'Ride', 'Rowing', 'Walk'].includes(sport)) {
        score += 35;
    }

    if (dayContext.preferRecovery && (intensity === 'rest' || lower.includes('promenad') || lower.includes('yoga') || lower.includes('rörlighet') || lower.includes('rorlighet'))) {
        score += 35;
    }

    // Liten rotation baserad på seed/dag så variation-knappen ger fräscha val
    const rotBonus = ((Number(dayContext.seed || 0) + Number(dayContext.dayIndex || 0)) % 7) * 2;
    score += rotBonus;

    return score;
}
, planContext = {}, fallbackFilter = null) {
    const lib = Array.isArray(appState.libraryWorkouts) ? appState.libraryWorkouts : [];
    if (!lib.length) return null;

    const ranked = lib
        .map(w => ({ workout: w, score: scoreLibraryCandidate(w, dayContext, planContext) }))
        .filter(entry => entry.score > -200)
        .sort((a, b) => b.score - a.score);

    if (ranked.length > 0) {
        return ranked[0].workout;
    }

    if (typeof fallbackFilter === 'function') {
        const fallbackList = lib.filter(fallbackFilter);
        if (fallbackList.length > 0) {
            return fallbackList[(Number(dayContext.seed || 0) + Number(dayContext.dayIndex || 0)) % fallbackList.length];
        }
    }

    return null;
}




        const tabOrder = ['dashboard', 'library', 'schedule'];


        //let touchStartX = 0;
        //let touchEndX = 0;

        //document.addEventListener('touchstart', e => {
        //    touchStartX = e.changedTouches[0].screenX;
        //}, false);

        //document.addEventListener('touchend', e => {
        //    touchEndX = e.changedTouches[0].screenX;
        //    handleSwipeGesture();
        //}, false);

        //function handleSwipeGesture() {
        //    const threshold = 70;
        //    if (touchEndX < touchStartX - threshold) {
        //        navigateToAdjacentTab(1);
        //    }
        //    if (touchEndX > touchStartX + threshold) {
        //        navigateToAdjacentTab(-1);
        //    }
        //}










) {
            const date = String(act.start_date_local || '').slice(0, 16).replace('T', ' ');
            document.getElementById('detailDate').textContent = date;
            
            const cat = classifyActivity(act);
            const typeBadge = document.getElementById('detailTypeBadge');
            typeBadge.textContent = act.type ? `${cat.label} (${act.type})` : cat.label;
            typeBadge.className = `px-2 py-0.5 text-[10px] font-semibold rounded-full ${cat.badgeClass}`;
            const detailTitle = document.getElementById('detailTitle');
            const fullTitle = act.name || 'Träningspass';
            detailTitle.textContent = fullTitle;
            detailTitle.title = fullTitle;

            const targets = getWorkoutTargets(act);
            document.getElementById('detailWorkoutCategoryBadge').textContent = targets.label;
            document.getElementById('dynamicTargetsHint').textContent = targets.maxGct > 0
                ? `Mål (${targets.label}): Kadens ≥ ${targets.minCadence} spm | GCT ≤ ${targets.maxGct} ms`
                : `Aktivitetstyp: ${cat.label}`;

            const b1Container = document.getElementById('block1Container');
            const b2Container = document.getElementById('block2Container');
            b1Container.className = `bg-slate-800/60 border-2 ${cat.borderClass} rounded-2xl p-5 space-y-4 transition-all`;
            b2Container.className = `bg-slate-800/60 border-2 ${cat.borderClass} rounded-2xl p-5 space-y-4 transition-all`;

            const distStr = act.distance ? `${(act.distance / 1000).toFixed(2)} km` : '0 km';
            const durStr = formatDuration(act.moving_time);
            const paceStr = formatPace(act.average_speed);
            const hrStr = act.average_heartrate ? `${Math.round(act.average_heartrate)} bpm (max ${act.max_heartrate || '-'})` : 'ingen pulsdata';
            const loadStr = act.icu_training_load ? `Träningsbelastning: ${Math.round(act.icu_training_load)}` : '';
            const cleanDescription = typeof stripActivityFeelingMarker === 'function' ? stripActivityFeelingMarker(act.description || '') : (act.description || '');
            const descNote = cleanDescription ? `<br><span class="text-slate-400 italic mt-1 block">"${cleanDescription}"</span>` : '';

            document.getElementById('detailSummaryBox').innerHTML = `
                Ett pass på <strong>${distStr}</strong> under <strong>${durStr}</strong> med ett snittempo på <strong>${paceStr}</strong> och en medelpuls på <strong>${hrStr}</strong>. ${loadStr}
                ${descNote}
            `;

            const cadenceVal = act.average_cadence ? Math.round(act.average_cadence * 2) : 0;
            const cadenceColor = (targets.minCadence > 0 && cadenceVal >= targets.minCadence) ? 'text-emerald-400' : (cadenceVal > 0 && targets.minCadence > 0 ? 'text-rose-400' : 'text-white');

            const gctVal = act.avg_stance_time || act.stance_time || streamStats.avgGct || 0;
            const gctColor = gctVal > 0 ? getGctColorClass(gctVal, targets.maxGct) : 'text-slate-400';

            const balVal = act.avg_stance_time_balance || act.stance_time_balance || streamStats.avgBal || 0;
            const balInfo = formatBalancePair(balVal);

            let stepLenVal = act.avg_step_length || act.step_length || streamStats.avgStepLen || 0;
            if (!stepLenVal && act.average_speed > 0 && cadenceVal > 0) {
                stepLenVal = act.average_speed / (cadenceVal / 60);
            }

            const block1Config = [
                { label: 'Distans', icon: 'footprints', color: 'emerald', value: act.distance ? (act.distance / 1000).toFixed(2) + ' km' : '-' },
                { label: 'Medelpuls', icon: 'heart', color: 'rose', value: act.average_heartrate ? Math.round(act.average_heartrate) + ' bpm' : '-' },
                { label: 'Snittempo', icon: 'gauge', color: 'sky', value: formatPace(act.average_speed) },
                { label: 'Maxtempo', icon: 'zap', color: 'amber', value: formatPace(act.max_speed) },
                { label: 'Maxpuls', icon: 'activity', color: 'rose', value: act.max_heartrate ? Math.round(act.max_heartrate) + ' bpm' : '-' },
                { label: 'Snittkadens', icon: 'disc', color: 'indigo', customClass: cadenceColor, value: cadenceVal > 0 ? `${cadenceVal} spm` : '-' },
                { label: 'Höjdmeter (+)', icon: 'trending-up', color: 'emerald', value: act.total_elevation_gain !== undefined && act.total_elevation_gain !== null ? Math.round(act.total_elevation_gain) + ' m' : '-' },
                { label: 'Höjdmeter (-)', icon: 'trending-down', color: 'rose', value: act.total_elevation_loss !== undefined && act.total_elevation_loss !== null ? Math.round(act.total_elevation_loss) + ' m' : '-' },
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


        function estimateWorkoutLoad(title = '', desc = '', explicitLoad = null) {
            if (typeof explicitLoad === 'number' && explicitLoad > 0) return explicitLoad;
        
            const text = `${title} ${desc}`.toLowerCase();
            if (text.includes('vila') && !text.includes('intervall')) return 0;
            if (text.includes('rehab') || text.includes('rörlighet') || text.includes('yoga')) return 20;
            if (text.includes('vo2') || text.includes('tröskel') || text.includes('norska') || text.includes('tusingar') || text.includes('intervall')) return 75;
            if (text.includes('långpass') || text.includes('75m') || text.includes('90m')) return 65;
            if (text.includes('fartlek')) return 60;
            if (text.includes('fatmax') || text.includes('cykel') || text.includes('crosstrainer') || text.includes('distans')) return 45;
            if (text.includes('styrka') || text.includes('gym')) return 35;
        
            return 40;
        }















) {
            if (!act) return buildCoachGeniePrompt();
        
            const dateStr = String(act.start_date_local || '').slice(0, 16).replace('T', ' ');
            const cat = classifyActivity(act);
            const targets = getWorkoutTargets(act);
            const distKm = act.distance ? `${(act.distance / 1000).toFixed(2)} km` : '–';
            const durStr = formatDuration(act.moving_time);
            const paceStr = formatPace(act.average_speed);
            const hrAvg = act.average_heartrate ? `${Math.round(act.average_heartrate)} bpm` : '–';
            const hrMax = act.max_heartrate ? `${Math.round(act.max_heartrate)} bpm` : '–';
            const cadVal = act.average_cadence ? `${Math.round(act.average_cadence * 2)} spm` : '–';
            const gctRaw = act.avg_stance_time || act.stance_time || streamStats.avgGct || 0;
            const gctVal = gctRaw > 0 ? `${Math.round(gctRaw)} ms` : '–';
            const balRaw = act.avg_stance_time_balance || act.stance_time_balance || streamStats.avgBal || 0;
            const balVal = balRaw > 0 ? `${balRaw.toFixed(1)}% / ${(100 - balRaw).toFixed(1)}%` : '–';
            const loadVal = act.icu_training_load ? Math.round(act.icu_training_load) : '–';
            const rpeVal = act.icu_rpe ? `${act.icu_rpe}/10` : '–';
            const feelVal = act.feel ? `${act.feel}/5` : '–';
        
            const calf = document.getElementById('inputCalf')?.value ?? '0';
            const knee = document.getElementById('inputKnee')?.value ?? '0';
            const hip = document.getElementById('inputHip')?.value ?? '0';
            const foot = document.getElementById('inputFoot')?.value ?? '0';
            const notes = (document.getElementById('inputWellnessNotes')?.value || '').trim();
        
            const splitRows = [...document.querySelectorAll('#kmSplitsTableBody tr')].slice(0, 8);
            const kmLines = splitRows
                .map(tr => {
                    const cells = [...tr.querySelectorAll('td')].map(td => td.textContent.trim());
                    if (cells.length < 6 || cells[0].includes('Saknar') || cells[0].includes('Beräknar') || cells[0].includes('Ingen')) return null;
                    return `- ${cells[0]}: tempo ${cells[1]}, puls ${cells[2]}, kadens ${cells[3]}, GCT ${cells[4]}, balans ${cells[5]}`;
                })
                .filter(Boolean);
        
            const userQuestion = (document.getElementById('coachGenieQuestionInput')?.value || '').trim()
                || 'Hur ser detta pass ut utifrån puls (FatMax 124 / AT 142), markontakttid (GCT), balans och min vad-/hälsenehistorik? Vad bör jag tänka på inför nästa pass och imorgon bitti?';
        
            const lines = [
                `Hej Coach Genie! Här är min efter-passet-check från Garmin Hub:`,
                ``,
                `### Fråga / fokus`,
                userQuestion,
                ``,
                `### Passdata: ${act.name || 'Träningspass'}`,
                `- Datum & sport: ${dateStr} | ${cat.label} (${act.type || '–'}) | Klassning: ${targets.label}`,
                `- Distans & tid: ${distKm} på ${durStr} | Snittempo: ${paceStr}`,
                `- Puls: snitt ${hrAvg}, max ${hrMax} (FatMax ≤124 bpm, AT 142 bpm)`,
                `- Löpdynamik: kadens ${cadVal}, GCT ${gctVal}, balans Vä/Hö ${balVal}${targets.maxGct > 0 ? ` (mål GCT ≤${targets.maxGct} ms, kadens ≥${targets.minCadence} spm)` : ''}`,
                `- Belastning & upplevelse: Load ${loadVal}, RPE ${rpeVal}, Känsla ${feelVal}`,
                ``,
                `### Aktuella känningar & noteringar`,
                `- Vad / Hälsena: ${calf}/10 | Knä / ITB: ${knee}/10 | Höft / Säte: ${hip}/10 | Fot / Benhinna: ${foot}/10`,
                `- Notering: ${notes || 'Ingen'}`
            ];
        
            if (kmLines.length > 0) {
                lines.push(
                    ``,
                    `### Km-splits (urval)`,
                    kmLines.join('\n')
                );
            }
        
            return lines.join('\n');
        }


        function inferMusclesFromWorkout(workout) {
            const text = `${workout?.name || ''} ${workout?.description || ''}`.toLowerCase();
        
            const primary = new Set();
            const secondary = new Set();
        
            const addPrimary = (...keys) => keys.forEach(k => primary.add(k));
            const addSecondary = (...keys) => {
                keys.forEach(k => {
                    if (!primary.has(k)) secondary.add(k);
                });
            };
        
            if (text.includes('kraft & balans') || text.includes('split squat') || text.includes('hollow hold')) {
                addPrimary('quads', 'glutes', 'abs', 'hip_abductors');
                addSecondary('hamstrings', 'obliques', 'adductors');
            }
        
            if (text.includes('stabil start') || text.includes('back squat') || text.includes('rdl') || text.includes('vadpress')) {
                addPrimary('quads', 'glutes', 'hamstrings', 'calves');
                addSecondary('abs', 'obliques', 'lats', 'upper_back');
            }
        
            if (text.includes('stark i steget') || text.includes('marklyft') || text.includes('hip thrust')) {
                addPrimary('glutes', 'hamstrings', 'lats', 'abs');
                addSecondary('quads', 'obliques', 'lower_back', 'upper_back');
            }
        
            // Generell komplettering om nya övningar läggs till i beskrivningen
            if (text.includes('squat') || text.includes('utfall') || text.includes('quad')) addPrimary('quads');
            if (text.includes('glute') || text.includes('hip thrust') || text.includes('höft')) addPrimary('glutes');
            if (text.includes('hamstring') || text.includes('rdl') || text.includes('marklyft')) addSecondary('hamstrings');
            if (text.includes('vad') || text.includes('calf')) addSecondary('calves');
            if (text.includes('lats') || text.includes('rodd') || text.includes('rygg')) addSecondary('lats', 'upper_back');
            if (text.includes('planka') || text.includes('pallof') || text.includes('hollow') || text.includes('bål') || text.includes('ab')) {
                addSecondary('abs', 'obliques');
            }
        
            return { primary: [...primary], secondary: [...secondary] };
        }

        function mapToBodyMusclesIds(primaryKeys, secondaryKeys) {
            const map = {
                quads: ['quadriceps'],
                hamstrings: ['hamstrings'],
                glutes: ['gluteus'],
                calves: ['calves'],
                abs: ['abs'],
                obliques: ['obliques'],
                lats: ['lats', 'upper-back'],
                upper_back: ['trapezius', 'upper-back', 'rear-deltoids', 'front-deltoids'],
                lower_back: ['lower-back'],
                hip_abductors: ['abductors', 'gluteus']
            };
        
            const result = {};
            const applyGroup = (keys, level) => {
                keys.forEach((key) => {
                    const targets = map[key] || [key];
                    targets.forEach((id) => {
                        if (!result[id] || level === 'primary') {
                            result[id] = level;
                        }
                    });
                });
            };
        
            applyGroup(secondaryKeys, 'secondary');
            applyGroup(primaryKeys, 'primary');
            return result;
        }
        
        function renderSoftBodyFallbackSvg(side, musclesMap = {}, svgClass = 'w-24 h-36') {
            const bodyContourFill = '#0f294a';
            const bodyContourStroke = '#07172b';
            const inactiveMuscleFill = '#14365e';
            const muscleDividerStroke = '#091c34';
            const primaryFill = '#f59e0b';
            const secondaryFill = '#fbbf24';
        
            const levelFor = (...ids) => {
                for (const id of ids) {
                    if (musclesMap[id] === 'primary') return primaryFill;
                }
                for (const id of ids) {
                    if (musclesMap[id] === 'secondary') return secondaryFill;
                }
                return inactiveMuscleFill;
            };
        
            const silhouette = `
                <path d="M90 14
                         C98 14, 103 20, 103 29
                         C103 35, 100 40, 96 43
                         C98 48, 106 50, 118 53
                         C128 56, 134 64, 137 78
                         C140 93, 143 111, 145 123
                         C146 128, 143 133, 139 135
                         C137 141, 136 146, 133 148
                         C130 149, 129 144, 130 137
                         C128 122, 125 103, 121 88
                         C118 99, 116 114, 115 128
                         C114 148, 113 172, 110 194
                         C108 212, 106 234, 104 256
                         C103 266, 106 274, 105 280
                         C104 284, 96 285, 93 282
                         C91 279, 93 271, 93 260
                         C92 234, 91 206, 90 184
                         C89 206, 88 234, 87 260
                         C87 271, 89 279, 87 282
                         C84 285, 76 284, 75 280
                         C74 274, 77 266, 76 256
                         C74 234, 72 212, 70 194
                         C67 172, 66 148, 65 128
                         C64 114, 62 99, 59 88
                         C55 103, 52 122, 50 137
                         C51 144, 50 149, 47 148
                         C44 146, 43 141, 41 135
                         C37 133, 34 128, 35 123
                         C37 111, 40 93, 43 78
                         C46 64, 52 56, 62 53
                         C74 50, 82 48, 84 43
                         C80 40, 77 35, 77 29
                         C77 20, 82 14, 90 14 Z"
                      fill="${bodyContourFill}" stroke="${bodyContourStroke}" stroke-width="1.6" stroke-linejoin="round" />
            `;
        
            if (side === 'back') {
                return `
                    <svg viewBox="0 0 180 300" class="${svgClass}" aria-label="Baksida muskler">
                        ${silhouette}
                        <path d="M74 52 C84 51, 96 51, 106 52 C102 62, 95 70, 90 73 C85 70, 78 62, 74 52 Z"
                              fill="${levelFor('trapezius', 'upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                        <path d="M62 56 C53 59, 47 67, 46 77 C51 77, 57 73, 63 66 Z"
                              fill="${levelFor('rear-deltoids', 'upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                        <path d="M118 56 C127 59, 133 67, 134 77 C129 77, 123 73, 117 66 Z"
                              fill="${levelFor('rear-deltoids', 'upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                        <path d="M66 68 C73 72, 81 80, 86 92 C82 103, 75 110, 68 113 C65 98, 64 82, 66 68 Z"
                              fill="${levelFor('lats')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M114 68 C107 72, 99 80, 94 92 C98 103, 105 110, 112 113 C115 98, 116 82, 114 68 Z"
                              fill="${levelFor('lats')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M82 104 C87 102, 93 102, 98 104 C97 114, 94 121, 90 123 C86 121, 83 114, 82 104 Z"
                              fill="${levelFor('lower-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                        <path d="M67 125 C75 123, 84 126, 89 133 C88 143, 81 148, 72 147 C66 145, 65 135, 67 125 Z"
                              fill="${levelFor('gluteus')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M113 125 C105 123, 96 126, 91 133 C92 143, 99 148, 108 147 C114 145, 115 135, 113 125 Z"
                              fill="${levelFor('gluteus')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M69 149 C76 148, 83 151, 86 159 C86 173, 83 185, 79 192 C74 191, 70 183, 69 169 Z"
                              fill="${levelFor('hamstrings')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M111 149 C104 148, 97 151, 94 159 C94 173, 97 185, 101 192 C106 191, 110 183, 111 169 Z"
                              fill="${levelFor('hamstrings')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M72 206 C77 204, 83 207, 84 216 C85 229, 82 242, 78 248 C73 247, 70 237, 70 224 C70 215, 70 209, 72 206 Z"
                              fill="${levelFor('calves')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                        <path d="M108 206 C103 204, 97 207, 96 216 C95 229, 98 242, 102 248 C107 247, 110 237, 110 224 C110 215, 110 209, 108 206 Z"
                              fill="${levelFor('calves')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    </svg>
                `;
            }
        
            return `
                <svg viewBox="0 0 180 300" class="${svgClass}" aria-label="Framsida muskler">
                    ${silhouette}
                    <path d="M64 60 C72 57, 82 59, 88 64 C88 73, 81 79, 71 78 C64 77, 61 70, 64 60 Z"
                          fill="${inactiveMuscleFill}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M116 60 C108 57, 98 59, 92 64 C92 73, 99 79, 109 78 C116 77, 119 70, 116 60 Z"
                          fill="${inactiveMuscleFill}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M61 56 C52 58, 46 66, 45 77 C49 78, 55 75, 60 69 Z"
                          fill="${levelFor('front-deltoids', 'upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M119 56 C128 58, 134 66, 135 77 C131 78, 125 75, 120 69 Z"
                          fill="${levelFor('front-deltoids', 'upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M46 80 C42 89, 41 101, 43 111 C47 110, 51 101, 52 88 Z"
                          fill="${levelFor('upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M134 80 C138 89, 139 101, 137 111 C133 110, 129 101, 128 88 Z"
                          fill="${levelFor('upper-back')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M78 81 C82 80, 86 80, 88 82 L88 91 C85 92, 81 92, 78 90 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M102 81 C98 80, 94 80, 92 82 L92 91 C95 92, 99 92, 102 90 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M78 94 C82 93, 86 93, 88 95 L88 105 C85 106, 81 106, 78 104 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M102 94 C98 93, 94 93, 92 95 L92 105 C95 106, 99 106, 102 104 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M79 108 C82 107, 86 107, 88 109 L88 122 C84 123, 80 121, 79 116 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M101 108 C98 107, 94 107, 92 109 L92 122 C96 123, 100 121, 101 116 Z"
                          fill="${levelFor('abs')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M66 81 C71 81, 75 83, 76 88 C75 98, 73 108, 76 116 C71 115, 67 111, 66 104 Z"
                          fill="${levelFor('obliques')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M114 81 C109 81, 105 83, 104 88 C105 98, 107 108, 104 116 C109 115, 113 111, 114 104 Z"
                          fill="${levelFor('obliques')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M65 123 C69 124, 71 130, 69 138 C65 137, 62 132, 65 123 Z"
                          fill="${levelFor('abductors')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M115 123 C111 124, 109 130, 111 138 C115 137, 118 132, 115 123 Z"
                          fill="${levelFor('abductors')}" stroke="${muscleDividerStroke}" stroke-width="1.2" stroke-linejoin="round" />
                    <path d="M68 138 C73 134, 78 135, 81 142 C82 158, 80 176, 77 190 C72 189, 68 182, 67 168 C66 155, 66 145, 68 138 Z"
                          fill="${levelFor('quadriceps')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M112 138 C107 134, 102 135, 99 142 C98 158, 100 176, 103 190 C108 189, 112 182, 113 168 C114 155, 114 145, 112 138 Z"
                          fill="${levelFor('quadriceps')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M72 208 C76 206, 81 208, 82 216 C83 230, 81 245, 78 254 C74 253, 71 244, 71 230 C71 220, 71 212, 72 208 Z"
                          fill="${levelFor('calves')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M108 208 C104 206, 99 208, 98 216 C97 230, 99 245, 102 254 C106 253, 109 244, 109 230 C109 220, 109 212, 108 208 Z"
                          fill="${levelFor('calves')}" stroke="${muscleDividerStroke}" stroke-width="1.3" stroke-linejoin="round" />
                </svg>
            `;
        }
        
        function hydrateMuscleCharts(root = document) {
            const ChartClass = window.BodyMuscles?.BodyChart || window.BodyChart;
        
            root.querySelectorAll('[data-bm-chart="1"]').forEach((el) => {
                if (el.dataset.bmRendered === '1') return;
        
                const side = el.dataset.bmSide || 'front';
                const svgClass = el.dataset.bmSizeClass || 'w-24 h-36';
                let muscles = {};
                try {
                    muscles = JSON.parse(decodeURIComponent(el.dataset.bmMusclesEncoded || '%7B%7D'));
                } catch (_) {
                    muscles = {};
                }
        
                if (typeof ChartClass === 'function') {
                    el.innerHTML = '';
                    try {
                        new ChartClass(el, {
                            view: side,
                            gender: 'male',
                            muscles,
                            colors: {
                                primary: '#f59e0b',
                                secondary: '#fbbf24',
                                default: '#14365e',
                                outline: '#07172b'
                            }
                        });
                        const svg = el.querySelector('svg');
                        if (svg && svg.children.length > 0) {
                            svg.style.width = '100%';
                            svg.style.height = '100%';
                            el.dataset.bmRendered = '1';
                            return;
                        }
                    } catch (_) {
                        // Fall through to soft SVG fallback
                    }
                }
        
                el.innerHTML = renderSoftBodyFallbackSvg(side, muscles, svgClass);
                el.dataset.bmRendered = '1';
            });
        }
        
        if (!window.__bmObserverInstalled && typeof MutationObserver !== 'undefined') {
            window.__bmObserverInstalled = true;
            const bmObs = new MutationObserver(() => {
                if (document.querySelector('[data-bm-chart="1"]:not([data-bm-rendered="1"])')) {
                    hydrateMuscleCharts(document);
                }
            });
    
        }
        
        function renderMuscleMapSvg(workout, { compact = false } = {}) {
            const { primary, secondary } = inferMusclesFromWorkout(workout);
            if (!primary.length && !secondary.length) return '';
        
            const encodedMuscles = encodeURIComponent(JSON.stringify(mapToBodyMusclesIds(primary, secondary)));
            const primaryFill = '#f59e0b';
            const secondaryFill = '#fbbf24';
        
            const sizeClass = compact ? 'w-24 h-36' : 'w-44 h-64';
            const boxClass = compact
                ? 'rounded-xl bg-slate-950/75 border border-slate-800/90 px-3 py-2 text-slate-200'
                : 'rounded-2xl bg-slate-900/90 border border-slate-800 p-4 text-slate-200';
            const gridGapClass = compact ? 'gap-3 py-1' : 'gap-4 py-1';
        
            requestAnimationFrame(() => hydrateMuscleCharts(document));
            setTimeout(() => hydrateMuscleCharts(document), 60);
        
            const chartPair = `
                <div class="${sizeClass} flex items-center justify-center"
                     data-bm-chart="1"
                     data-bm-side="front"
                     data-bm-size-class="${sizeClass}"
                     data-bm-muscles-encoded="${encodedMuscles}"></div>
                <div class="${sizeClass} flex items-center justify-center"
                     data-bm-chart="1"
                     data-bm-side="back"
                     data-bm-size-class="${sizeClass}"
                     data-bm-muscles-encoded="${encodedMuscles}"></div>
            `;
        
            if (compact) {
                return `
                    <div class="${boxClass}">
                        <div class="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                            <span class="font-semibold text-slate-300">Muskler</span>
                            <span class="flex items-center gap-2.5">
                                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${primaryFill}"></span>Primär</span>
                                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${secondaryFill}"></span>Sekundär</span>
                            </span>
                        </div>
                        <div class="flex items-center justify-around ${gridGapClass}">
                            ${chartPair}
                        </div>
                    </div>
                `;
            }
        
            return `
                <div class="${boxClass}">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs font-semibold uppercase tracking-wider text-slate-300">Belastade muskelgrupper</span>
                        <div class="flex items-center gap-3 text-[11px]">
                            <span class="flex items-center gap-1.5">
                                <span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${primaryFill}"></span>
                                Primär
                            </span>
                            <span class="flex items-center gap-1.5">
                                <span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${secondaryFill}"></span>
                                Sekundär
                            </span>
                        </div>
                    </div>
                    <div class="grid ${gridGapClass} grid-cols-2 items-center justify-items-center">
                        ${chartPair}
                    </div>
                </div>
            `;
        }
        
        function isHeavyLowerBodyWorkout(card) {
            const text = `${card?.title || ''} ${card?.desc || ''}`.toLowerCase();
            const isStrengthOrLower =
                card?.sportType === 'WeightTraining' ||
                text.includes('styrka') ||
                text.includes('squat') ||
                text.includes('marklyft') ||
                text.includes('rdl') ||
                text.includes('hip thrust') ||
                text.includes('utfall');
            const mins = typeof estimateWorkoutMinutes === 'function' ? estimateWorkoutMinutes(card) : 35;
            return isStrengthOrLower && mins >= 35;
        }
        
        function renderNextDayRunWarningBadge(scheduleList, index) {
            if (!Array.isArray(scheduleList) || index < 0 || index >= scheduleList.length - 1) {
                return '';
            }
            const currentCard = scheduleList[index];
            const nextCard = scheduleList[index + 1];
        
            if (!isHeavyLowerBodyWorkout(currentCard)) return '';
            if (nextCard?.sportType !== 'Run') return '';
        
            return `
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30" title="Tungt underkroppspass dagen före löpning – håll extra koll på ben, svank och hälsena">
                    ⚠️ Löpning imorgon
                </span>
            `;
        }
        
        
        document.addEventListener('DOMContentLoaded', () => {
            updateWellnessDisplay();
            if (window.lucide) lucide.createIcons();

            const todayStr = toLocalDateString();
            const wellnessDate = document.getElementById('wellnessDate');
            if (wellnessDate) wellnessDate.textContent = todayStr;

            const customDateInput = document.getElementById('customWorkoutDate');
            if (customDateInput) customDateInput.value = todayStr;

            if (appState.apiKey && appState.athleteId) {
                fetchIntervalsData();
                fetchLibraryWorkouts();
            }
        });
