async function fetchIntervalsJson(url, options = {}, cacheKey = null, ttlMs = 300000) {
    if (cacheKey) {
        const cached = intervalsCache.get(cacheKey, ttlMs);
        if (cached !== null) return { data: cached, fromCache: true };
    }

    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (cacheKey) intervalsCache.set(cacheKey, data);
    return { data, fromCache: false };
}

function getIntervalsCredentials() {
    return {
        apiKey: appState.apiKey || localStorage.getItem('icu_api_key'),
        athleteId: appState.athleteId || localStorage.getItem('icu_athlete_id')
    };
}

function getIntervalsAuthHeader(apiKey) {
    return 'Basic ' + btoa('API_KEY:' + apiKey);
}

async function intervalsRequest(path, { method = 'GET', payload = null, athleteId = null } = {}) {
    const credentials = getIntervalsCredentials();
    const resolvedAthleteId = athleteId || credentials.athleteId;
    if (!credentials.apiKey || !resolvedAthleteId) throw new Error('API-uppgifter saknas');

    const options = {
        method,
        headers: {
            'Authorization': getIntervalsAuthHeader(credentials.apiKey),
            ...(payload !== null ? { 'Content-Type': 'application/json' } : {})
        }
    };
    if (payload !== null) options.body = JSON.stringify(payload);

    const url = `https://intervals.icu/api/v1/athlete/${resolvedAthleteId}${path}`;
    const response = await fetch(url, options);
    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errText}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
}
