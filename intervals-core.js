        const intervalsCache = {
            entries: new Map(),
            get(key, ttlMs = 300000) {
                const entry = this.entries.get(key);
                if (!entry) return null;
                if (Date.now() - entry.savedAt > ttlMs) {
                    this.entries.delete(key);
                    return null;
                }
                return entry.value;
            },
            set(key, value) {
                this.entries.set(key, { value, savedAt: Date.now() });
            },
            clearPrefix(prefix) {
                for (const key of this.entries.keys()) {
                    if (key.startsWith(prefix)) this.entries.delete(key);
                }
            }
        };

const appState = {
            apiKey: localStorage.getItem('icu_api_key') || '',
            athleteId: localStorage.getItem('icu_athlete_id') || '',
            latestAcwr: 0,
            activities: [],
            libraryWorkouts: [],
            currentLibraryPhilosophy: 'Alla',
            currentStreams: null,
            currentDetailActivityId: null,
            periodMode: 'currentWeek',
            selectedYear: new Date().getFullYear(),
            selectedMonth: null,
            selectedWeekRange: null,
            currentChartBuckets: [],
            aiRecommendation: null,
            generatedWeeklySchedule: [],
            draggedScheduleIndex: null,
            wellnessHistory: [],
            wellnessMetrics: [],
            coachAnalysis: null
        };

        let volumeChartInstance = null;
        let zoneChartInstance = null;
        let detailChartInstances = {};
        let formForecastChartInstance = null;

document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    if (target.hasAttribute('data-stop-propagation')) {
        event.stopPropagation();
    }

    const actionName = target.dataset.action;
    if (!actionName) return;

    if (actionName === 'generateAiWeeklyScheduleCustom') {
        appState.useCoachGenieMode = false;
        if (typeof generateAiWeeklySchedule === 'function') generateAiWeeklySchedule();
        return;
    }
    if (actionName === 'fetchLibraryAndOpenSwap') {
        const scheduleIndex = Number(target.dataset.actionIndex);
        if (typeof fetchLibraryWorkouts === 'function') fetchLibraryWorkouts();
        if (typeof openSwapModal === 'function') openSwapModal(scheduleIndex);
        return;
    }

    let args = [];
    if (target.dataset.actionArgs) {
        try {
            args = JSON.parse(target.dataset.actionArgs);
        } catch (_) {
            args = [target.dataset.actionArgs];
        }
    } else if (actionName === 'applyWorkoutSwap') {
        args = [
            Number(target.dataset.actionIndex),
            decodeURIComponent(target.dataset.actionName || ''),
            decodeURIComponent(target.dataset.actionDesc || ''),
            target.dataset.actionSport || 'Run',
            target.dataset.actionWorkoutId || ''
        ];
    } else if (target.dataset.actionId !== undefined) {
        args = [target.dataset.actionId];
    }

    args = args.map(arg => {
        if (typeof arg === 'string') {
            if (arg === 'true') return true;
            if (arg === 'false') return false;
            if (/^-?\d+(?:\.\d+)?$/.test(arg)) {
                return Number(arg);
            }
        }
        return arg;
    });

    const action = typeof window !== 'undefined' ? window[actionName] : null;
    if (typeof action === 'function') {
        action(...args);
    } else if (typeof globalThis[actionName] === 'function') {
        globalThis[actionName](...args);
    }
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(error => {
            console.warn('Kunde inte registrera PWA service worker:', error);
        });
    });
}
