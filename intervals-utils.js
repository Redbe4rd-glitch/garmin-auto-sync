function toLocalDateString(date = new Date()) {
            const offset = date.getTimezoneOffset() * 60000;
            return new Date(date.getTime() - offset).toISOString().slice(0, 10);
        }

        function daysAgo(days) {
            const d = new Date();
            d.setDate(d.getDate() - days);
            return d;
        }

        function getStartOfWeek(date) {
            const d = new Date(date);
            d.setHours(0, 0, 0, 0);
            const day = d.getDay();
            const diff = d.getDate() - day + (day === 0 ? -6 : 1);
            d.setDate(diff);
            return d;
        }

        function getEndOfWeek(startOfWeek) {
            const d = new Date(startOfWeek);
            d.setDate(d.getDate() + 6);
            d.setHours(23, 59, 59, 999);
            return d;
        }

        function getISOWeekNumber(date) {
            const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
            const dayNum = d.getUTCDay() || 7;
            d.setUTCDate(d.getUTCDate() + 4 - dayNum);
            const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
            return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
        }

        function formatPace(speedMs) {
            if (!speedMs || speedMs <= 0.1) return '-';
            const secPerKm = 1000 / speedMs;
            const mins = Math.floor(secPerKm / 60);
            const secs = Math.round(secPerKm % 60);
            return `${mins}:${secs < 10 ? '0' : ''}${secs} /km`;
        }

        function formatDuration(seconds) {
            if (!seconds) return '-';
            const h = Math.floor(seconds / 3600);
            const m = Math.floor((seconds % 3600) / 60);
            const s = Math.round(seconds % 60);
            if (h > 0) return `${h}h ${m}m ${s}s`;
            return `${m}m ${s < 10 ? '0' : ''}${s}s`;
        }

        function formatBalancePair(leftPct) {
            if (!leftPct || leftPct <= 0) return { text: '-', color: 'text-white' };
            const left = leftPct;
            const right = 100 - left;
            let color = 'text-rose-400';
            if (Math.abs(left - 50) < 0.05) {
                color = 'text-amber-300 font-extrabold';
            } else if (left > 50) {
                color = 'text-emerald-400';
            }
            return { text: `${left.toFixed(1)}% / ${right.toFixed(1)}%`, color };
        }

        function getWorkoutTargets(act) {
            const name = (act.name || '').toLowerCase();
            const hr = act.average_heartrate || 0;
            const cat = classifyActivity(act);

            if (cat.key !== 'run') return { label: cat.label, minCadence: 0, maxGct: 0 };
            if (name.includes('intervall') || name.includes('tusing') || name.includes('vo2') || hr > 142) {
                return { label: 'Intervall / VO2 (Z5)', minCadence: 170, maxGct: 255 };
            }
            if (name.includes('tröskel') || name.includes('troskel') || name.includes('tempo') || name.includes('singlar') || (hr >= 125 && hr <= 142)) {
                return { label: 'Tröskel / AT (Z4)', minCadence: 165, maxGct: 270 };
            }
            return { label: 'Distans / FatMax (Z2)', minCadence: 160, maxGct: 285 };
        }

        function getGctColorClass(gctVal, maxGct) {
            if (!gctVal || gctVal <= 0 || !maxGct) return 'text-white';
            return gctVal <= maxGct ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold';
        }
