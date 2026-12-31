/* Extracted: Coach Genie module */

function buildCoachGeniePrompt() {
            const todayStr = toLocalDateString();
            const calf = document.getElementById('inputCalf')?.value ?? '0';
            const knee = document.getElementById('inputKnee')?.value ?? '0';
            const hip = document.getElementById('inputHip')?.value ?? '0';
            const foot = document.getElementById('inputFoot')?.value ?? '0';
            const sleep = document.getElementById('inputSleep')?.value ?? '3';
            const readiness = document.getElementById('inputReadiness')?.value ?? '3';
            const notes = (document.getElementById('inputWellnessNotes')?.value || '').trim();
        
            const analysis = appState.coachAnalysis || (typeof runCoachGenieAnalysis === 'function' ? runCoachGenieAnalysis() : {});
            const w = appState.wellnessMetrics || {};
            const calfTrend = typeof getRecentCalfPainTrend === 'function' ? getRecentCalfPainTrend() : null;
            const acwr = appState.latestAcwr ? Number(appState.latestAcwr).toFixed(2) : '–';
        
            const recentRuns = [...(appState.activities || [])]
                .filter(a => classifyActivity(a).key === 'run')
                .sort((a, b) => new Date(b.start_date_local) - new Date(a.start_date_local))
                .slice(0, 4)
                .map(a => {
                    const d = String(a.start_date_local || '').slice(0, 10);
                    const km = a.distance ? `${(a.distance / 1000).toFixed(2)} km` : '–';
                    const min = a.moving_time ? `${Math.round(a.moving_time / 60)} min` : '–';
                    const hr = a.average_heartrate ? `${Math.round(a.average_heartrate)} bpm` : '–';
                    return `- ${d}: ${a.name || 'Löpning'} (${km}, ${min}, snittpuls ${hr})`;
                });
        
            const scheduleLines = (appState.generatedWeeklySchedule || [])
                .map(item => `- ${item.dateStr} (${item.dayName}): ${item.title} [${item.sportType || '–'}]${item.isExisting ? ' [Bokat]' : ''}`);
        
            const userQuestion = (document.getElementById('coachGenieQuestionInput')?.value || '').trim()
                || 'Ge mig din bedömning som Coach Genie och föreslå eventuella justeringar i min träning och mitt veckoschema.';
        
            const lines = [
                `Hej Coach Genie! Här är min aktuella status från Garmin Hub (${todayStr}):`,
                ``,
                `### Fråga / fokus`,
                userQuestion,
                ``,
                `### Morgonstatus & känningar`,
                `- Vad / Hälsena: ${calf}/10${calfTrend ? ` (24h innan: ${calfTrend.prev24h}/10, 48h innan: ${calfTrend.prev48h}/10, stigande: ${calfTrend.isRising ? 'Ja' : 'Nej'})` : ''}`,
                `- Knä / ITB: ${knee}/10 | Höft / Säte: ${hip}/10 | Fot / Benhinna: ${foot}/10`,
                `- Sömnkvalitet: ${sleep}/5 | Känsla / Energi: ${readiness}/4`,
                `- Notering: ${notes || 'Ingen'}`,
                ``,
                `### Belastning & biometri`,
                `- ACWR (7d vs 28d löpvolym): ${acwr}`,
                `- Löpvolym 7/14/28d: ${(analysis.runKm7 ?? 0).toFixed(1)} / ${(analysis.runKm14 ?? 0).toFixed(1)} / ${(analysis.runKm28 ?? 0).toFixed(1)} km (max löppass 14d: ${Math.round(analysis.maxRunMin14 ?? 0)} min)`,
                `- Alternativ kondition 7/14/28d: ${analysis.altMin7 ?? 0} / ${analysis.altMin14 ?? 0} / ${analysis.altMin28 ?? 0} min`,
                `- Vilopuls (RHR): ${w.rhr ?? '–'} bpm (28d snitt: ${w.avgRHR ?? '–'} bpm) | HRV: ${w.hrv ?? '–'} ms (${w.hrvDiffPct ?? 0}%) | Sömn: ${w.sleepHours ?? '–'}h | CTL/ATL/TSB: ${w.ctl ?? '–'}/${w.atl ?? '–'}/${w.tsb ?? '–'}`,
                `- Return-to-run-läge: ${analysis.isReturnToRun ? 'Ja' : 'Nej'}${analysis.biomechWarning ? ` | Biomekanik: ${analysis.biomechWarning}` : ''}`,
                ``,
                `### Senaste löppassen`,
                recentRuns.length ? recentRuns.join('\n') : '- Inga nyliga löppass registrerade',
            ];
        
            if (scheduleLines.length > 0) {
                lines.push(
                    ``,
                    `### Aktuellt schemförslag`,
                    scheduleLines.join('\n')
                );
            }
        
            return lines.join('\n');
        }

function refreshCoachGeniePromptText() {
            const out = document.getElementById('coachGeniePromptOutput');
            if (!out) return;
            out.value = typeof appState.customPromptBuilder === 'function'
                ? appState.customPromptBuilder()
                : buildCoachGeniePrompt();
        }

function closeCoachGeniePromptModal() {
            const modal = document.getElementById('coachGeniePromptModal');
            if (modal) modal.classList.add('hidden');
            appState.customPromptBuilder = null;
        }

function openCoachGeniePromptModal() {
            const modal = document.getElementById('coachGeniePromptModal');
            const feedback = document.getElementById('coachGenieCopyFeedback');
            if (feedback) feedback.classList.add('hidden');
            refreshCoachGeniePromptText();
            if (modal) {
                modal.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            }
        }

async function copyCoachGeniePrompt() {
            const textarea = document.getElementById('coachGeniePromptOutput');
            const feedback = document.getElementById('coachGenieCopyFeedback');
            const text = textarea ? textarea.value : buildCoachGeniePrompt();
        
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(text);
                } else if (textarea) {
                    textarea.select();
                    document.execCommand('copy');
                }
                if (feedback) {
                    feedback.textContent = '✅ Kopierad till urklipp! Klistra in direkt i chatten.';
                    feedback.classList.remove('hidden');
                }
            } catch (err) {
                if (textarea) {
                    textarea.focus();
                    textarea.select();
                }
                if (feedback) {
                    feedback.textContent = 'Markerade texten – tryck Ctrl/Cmd + C för att kopiera.';
                    feedback.classList.remove('hidden');
                }
            }
        }
