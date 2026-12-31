/* Extracted: UI/navigation module */

function openSettingsModal() {
            const modal = document.getElementById('settingsModal');
            if (!modal) return;
            document.getElementById('settingsApiKey').value = appState.apiKey || '';
            document.getElementById('settingsAthleteId').value = appState.athleteId || '';
            modal.classList.remove('hidden');
        }

function closeSettingsModal() {
            const modal = document.getElementById('settingsModal');
            if (modal) modal.classList.add('hidden');
        }

function saveCredentialsFromModal() {
            const apiKey = document.getElementById('settingsApiKey').value.trim();
            const athleteId = document.getElementById('settingsAthleteId').value.trim();

            if (!apiKey || !athleteId) {
                alert('Ange både API Key och Athlete ID.');
                return;
            }

            appState.apiKey = apiKey;
            appState.athleteId = athleteId;
            localStorage.setItem('icu_api_key', apiKey);
            localStorage.setItem('icu_athlete_id', athleteId);
            closeSettingsModal();
            fetchIntervalsData();
            fetchLibraryWorkouts();
        }

function switchTab(tab) {
            const dash = document.getElementById('viewDashboard');
            const lib = document.getElementById('viewLibrary');
            const schedule = document.getElementById('viewSchedule');
            const detail = document.getElementById('viewDetail');
            
            const btnDash = document.getElementById('tabBtnDashboard');
            const btnLib = document.getElementById('tabBtnLibrary');
            const btnSchedule = document.getElementById('tabBtnSchedule');
            const btnDetail = document.getElementById('tabBtnDetail');

            dash.classList.add('hidden');
            lib.classList.add('hidden');
            schedule.classList.add('hidden');
            detail.classList.add('hidden');

            btnDash.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-slate-400 hover:text-white transition flex items-center gap-1.5';
            btnLib.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-slate-400 hover:text-white transition flex items-center gap-1.5';
            btnSchedule.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-slate-400 hover:text-white transition flex items-center gap-1.5';

            if (tab === 'dashboard') {
                dash.classList.remove('hidden');
                btnDetail.classList.add('hidden');
                btnDash.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white transition flex items-center gap-1.5';
            } else if (tab === 'library') {
                lib.classList.remove('hidden');
                btnDetail.classList.add('hidden');
                btnLib.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white transition flex items-center gap-1.5';
                if (!appState.libraryWorkouts.length) fetchLibraryWorkouts();
            } else if (tab === 'schedule') {
                schedule.classList.remove('hidden');
                btnDetail.classList.add('hidden');
                btnSchedule.className = 'px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white transition flex items-center gap-1.5';
                if (!appState.generatedWeeklySchedule.length) generateAiWeeklySchedule();
            } else if (tab === 'detail') {
                detail.classList.remove('hidden');
                btnDetail.classList.remove('hidden');
            }
            if (window.lucide) lucide.createIcons();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

function navigateToAdjacentTab(direction) {
            const detailView = document.getElementById('viewDetail');
            if (!detailView.classList.contains('hidden')) return;

            let currentActiveTab = 'dashboard';
            if (!document.getElementById('viewLibrary').classList.contains('hidden')) currentActiveTab = 'library';
            if (!document.getElementById('viewSchedule').classList.contains('hidden')) currentActiveTab = 'schedule';

            const currentIndex = tabOrder.indexOf(currentActiveTab);
            let nextIndex = currentIndex + direction;

            if (nextIndex >= 0 && nextIndex < tabOrder.length) {
                switchTab(tabOrder[nextIndex]);
            }
        }

document.addEventListener('DOMContentLoaded', () => {
                bmObs.observe(document.body, { childList: true, subtree: true });
                hydrateMuscleCharts(document);
            });
