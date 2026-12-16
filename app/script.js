// UI Elements
const powerBtn = document.getElementById('powerBtn');
const voiceBtn = document.getElementById('voiceBtn');
const sendBtn = document.getElementById('sendBtn');
const cmdInput = document.getElementById('cmdInput');
const systemStatus = document.getElementById('system-status');
const liveTranscript = document.getElementById('live-transcript');
const sysBadge = document.getElementById('sys-badge');
const netBadge = document.getElementById('net-badge');
const terminalOutput = document.getElementById('terminal-output');
const arcReactor = document.getElementById('arcReactor');
const hudClock = document.getElementById('hud-clock');
const listenModeTag = document.getElementById('listen-mode-tag');
const visualTitle = document.getElementById('visual-title');
const hudChartCanvas = document.getElementById('hudChart');
const webVisualCard = document.getElementById('webVisualCard');

let isPoweredOn = false;
let isAwake = false;
let isSpeaking = false;
let isSearching = false;
let recognitionRunning = false;
let activeChart = null;

// Live Clock & Online Status Monitor
setInterval(() => {
    hudClock.innerText = new Date().toLocaleTimeString();
    netBadge.innerText = navigator.onLine ? "NET: ONLINE" : "NET: OFFLINE";
    netBadge.style.color = navigator.onLine ? "#00ff88" : "#ff2a55";
    netBadge.style.borderColor = navigator.onLine ? "#00ff88" : "#ff2a55";
}, 1000);

// Initialize Default Telemetry Line Chart
function renderChart(type = 'line', title = 'ARC REACTOR TELEMETRY', labels = [], dataPoints = [], datasetLabel = 'Output (%)') {
    webVisualCard.classList.add('hidden');
    hudChartCanvas.classList.remove('hidden');
    visualTitle.innerText = title.toUpperCase();

    if (activeChart) {
        activeChart.destroy();
    }

    const ctx = hudChartCanvas.getContext('2d');
    activeChart = new Chart(ctx, {
        type: type,
        data: {
            labels: labels.length ? labels : ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
            datasets: [{
                label: datasetLabel,
                data: dataPoints.length ? dataPoints : [88, 92, 95, 99, 97, 100],
                borderColor: '#00f3ff',
                backgroundColor: type === 'line' ? 'rgba(0, 243, 255, 0.16)' : ['rgba(0,243,255,0.6)', 'rgba(0,102,255,0.6)', 'rgba(0,255,136,0.6)', 'rgba(255,170,0,0.6)', 'rgba(255,42,85,0.6)', 'rgba(0,243,255,0.8)'],
                borderWidth: 2,
                pointBackgroundColor: '#00ff88',
                tension: 0.35,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#00f3ff', font: { family: 'Courier New', size: 11 } } }
            },
            scales: type === 'doughnut' || type === 'pie' ? {} : {
                x: { ticks: { color: '#8be9fd', font: { size: 10 } }, grid: { color: 'rgba(0,243,255,0.1)' } },
                y: { ticks: { color: '#8be9fd', font: { size: 10 } }, grid: { color: 'rgba(0,243,255,0.1)' } }
            }
        }
    });
}

// Show Visual Info Card from Live Internet Search
function renderVisualCard(title, summary, imageUrl = null, sourceUrl = null) {
    hudChartCanvas.classList.add('hidden');
    webVisualCard.classList.remove('hidden');
    visualTitle.innerText = `LIVE DATA // ${title.toUpperCase()}`;

    webVisualCard.innerHTML = `
        ${imageUrl ? `<img src="${imageUrl}" alt="${title}">` : ''}
        <h4>${title}</h4>
        <p>${summary}</p>
        ${sourceUrl ? `<p style="margin-top:6px;"><a href="${sourceUrl}" target="_blank" style="color:#00ff88;">[Open Live Source ↗]</a></p>` : ''}
    `;
}

// Speech Synthesis Setup
const synth = window.speechSynthesis;
let jarvisVoice = null;

function loadBrowserVoice() {
    if (!synth) return;
    const voices = synth.getVoices();
    jarvisVoice =
        voices.find(v => v.name.includes('Google UK English Male')) ||
        voices.find(v => v.lang === 'en-GB' && (v.name.includes('Daniel') || v.name.includes('George') || v.name.includes('Arthur') || v.name.includes('Male'))) ||
        voices.find(v => v.lang.includes('en-GB')) ||
        voices.find(v => v.lang.includes('en')) ||
        voices[0];
}

if (synth && synth.onvoiceschanged !== undefined) {
    synth.onvoiceschanged = loadBrowserVoice;
}
loadBrowserVoice();

function logTerminal(text) {
    const p = document.createElement('p');
    p.textContent = `> ${text}`;
    terminalOutput.appendChild(p);
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

function updateUIState() {
    arcReactor.classList.remove('wake-standby', 'active-convo', 'speaking', 'searching');
    voiceBtn.classList.remove('active-convo');

    if (!isPoweredOn) {
        systemStatus.innerText = "TAP POWER ON TO INITIALIZE";
        listenModeTag.innerText = "MIC: OFF";
        voiceBtn.innerText = "🎤 TAP TO TALK";
        return;
    }

    if (isSearching) {
        arcReactor.classList.add('searching');
        systemStatus.innerText = "ACCESSING GLOBAL NETWORK...";
    } else if (isSpeaking) {
        arcReactor.classList.add('speaking');
        systemStatus.innerText = "JARVIS SPEAKING...";
    } else if (isAwake) {
        arcReactor.classList.add('active-convo');
        voiceBtn.classList.add('active-convo');
        voiceBtn.innerText = "🟢 CONVERSATION ON";
        listenModeTag.innerText = "MIC: CONVERSATION";
        systemStatus.innerText = "LISTENING TO YOU...";
    } else {
        arcReactor.classList.add('wake-standby');
        voiceBtn.innerText = "🎤 TAP TO TALK";
        listenModeTag.innerText = "MIC: WAKE WORD";
        systemStatus.innerText = 'SAY "HEY JARVIS" OR TAP';
    }
}

function speak(text) {
    logTerminal(`JARVIS: ${text}`);
    isSpeaking = true;
    updateUIState();

    if (recognition && recognitionRunning) {
        try { recognition.abort(); } catch (e) {}
    }

    const finishSpeech = () => {
        isSpeaking = false;
        updateUIState();
        if (isPoweredOn) startListeningLoop();
    };

    if (!synth) {
        finishSpeech();
        return;
    }

    synth.cancel();
    synth.resume();
    if (!jarvisVoice) loadBrowserVoice();

    const utterance = new SpeechSynthesisUtterance(text);
    if (jarvisVoice) utterance.voice = jarvisVoice;
    utterance.pitch = 0.92;
    utterance.rate = 1.08;

    utterance.onend = finishSpeech;
    utterance.onerror = finishSpeech;

    synth.speak(utterance);
}

// Live Internet Lookup (Wikipedia Summary API + DuckDuckGo Instant Answer API)
async function searchInternet(query) {
    if (!navigator.onLine) {
        speak("Internet connection is offline, Sir. Please connect to the network.");
        return;
    }

    isSearching = true;
    updateUIState();
    logTerminal(`NET SEARCH: "${query}"...`);

    const cleanTopic = query
        .replace(/^(search internet for|search for|search|tell me about|who is|what is|what are|explain|look up)\s+/i, '')
        .replace(/\?$/, '')
        .trim();

    try {
        // 1. Try Wikipedia REST Summary API (returns clean summary + thumbnail image)
        const wikiRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTopic)}`);
        if (wikiRes.ok) {
            const wikiData = await wikiRes.json();
            if (wikiData.extract) {
                isSearching = false;
                const shortSummary = wikiData.extract.split('. ').slice(0, 2).join('. ') + '.';
                renderVisualCard(
                    wikiData.title || cleanTopic,
                    wikiData.extract,
                    wikiData.thumbnail ? wikiData.thumbnail.source : null,
                    wikiData.content_urls?.desktop?.page || null
                );
                speak(shortSummary);
                return;
            }
        }

        // 2. Fallback to DuckDuckGo Instant Answer API
        const ddgRes = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(cleanTopic)}&format=json&no_html=1&skip_disambig=1`);
        const ddgData = await ddgRes.json();

        isSearching = false;
        if (ddgData.AbstractText) {
            const shortAns = ddgData.AbstractText.split('. ').slice(0, 2).join('. ') + '.';
            renderVisualCard(ddgData.Heading || cleanTopic, ddgData.AbstractText, ddgData.Image || null, ddgData.AbstractURL || null);
            speak(shortAns);
        } else {
            renderVisualCard(cleanTopic, `Live search executed for "${cleanTopic}". Displaying network telemetry.`);
            speak(`I scanned the global network for ${cleanTopic}, Sir, and projected the reference card on your HUD.`);
        }
    } catch (err) {
        isSearching = false;
        updateUIState();
        speak("I encountered a network relay interruption while retrieving that data, Sir.");
    }
}

// Generate Visual Graphs on Voice/Text Request
function handleGraphRequest(cmd) {
    let chartType = 'line';
    if (cmd.includes('bar')) chartType = 'bar';
    else if (cmd.includes('pie') || cmd.includes('doughnut')) chartType = 'doughnut';

    // Check if user provided custom numbers (e.g., "line graph 10, 25, 40, 30, 55")
    const numMatches = cmd.match(/\d+(\.\d+)?/g);
    if (numMatches && numMatches.length >= 2) {
        const values = numMatches.map(Number);
        const labels = values.map((_, idx) => `Point ${idx + 1}`);
        renderChart(chartType, `CUSTOM ${chartType.toUpperCase()} VISUALIZATION`, labels, values, 'User Dataset');
        speak(`Rendering your custom ${chartType} graph with ${values.length} data points on the holographic display, Sir.`);
        return;
    }

    if (cmd.includes('ai') || cmd.includes('growth') || cmd.includes('market')) {
        renderChart(chartType, 'GLOBAL AI COMPUTE INDEX (2021–2026)', ['2021', '2022', '2023', '2024', '2025', '2026'], [24, 38, 56, 74, 89, 100], 'Compute Index');
        speak(`Projecting the global AI compute ${chartType} chart on your screen now, Sir.`);
    } else if (cmd.includes('weather') || cmd.includes('temperature')) {
        renderChart(chartType, '24-HOUR THERMAL PROJECTION (°C)', ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'], [14, 19, 25, 27, 22, 17], 'Temp °C');
        speak(`Displaying the thermal projection ${chartType} graph, Sir.`);
    } else {
        const randomData = Array.from({ length: 6 }, () => Math.floor(Math.random() * 40) + 60);
        renderChart(chartType, 'ARC REACTOR & NEURAL TELEMETRY', ['T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'NOW'], randomData, 'Efficiency %');
        speak(`Generating a real-time ${chartType} graph on your visual projector, Sir.`);
    }
}

// Command Brain
function processCommand(raw) {
    const clean = raw.trim();
    const cmd = clean.toLowerCase();
    if (!cmd) return;

    logTerminal(`USER: ${clean}`);

    if (cmd === 'stop' || cmd === 'stand down' || cmd === 'sleep' || cmd === 'bye jarvis') {
        isAwake = false;
        speak("Standing by, Sir. Say Hey JARVIS whenever you need me.");
        return;
    }

    if (cmd.includes('graph') || cmd.includes('chart') || cmd.includes('plot') || cmd.includes('visual')) {
        handleGraphRequest(cmd);
    } else if (cmd.includes('time')) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        speak(`The current time is ${now}, Sir.`);
    } else if (cmd.includes('date') || cmd.includes('day')) {
        const today = new Date().toDateString();
        speak(`Today is ${today}, Sir.`);
    } else if (cmd.includes('status') || cmd.includes('diagnostic')) {
        renderChart('line', 'DIAGNOSTIC CORE SWEEP', ['CPU', 'NET', 'VOICE', 'HUD', 'CORE', 'SYNC'], [98, 100, 99, 100, 97, 100], 'System Health %');
        speak("All systems are online and connected to the internet, Sir. Diagnostic graph rendered.");
    } else if (cmd.startsWith('calculate ')) {
        const expr = cmd.replace('calculate ', '').replace(/[^0-9+\-*/().]/g, '');
        try {
            const ans = Function(`"use strict"; return (${expr})`)();
            speak(`The result is ${ans}, Sir.`);
        } catch {
            speak("I could not compute that equation, Sir.");
        }
    } else {
        // Default: Use Live Internet Search for any real-world query or conversation topic
        searchInternet(clean);
    }
}

// Wake-Word & Continuous Voice Recognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
        recognitionRunning = true;
    };

    recognition.onresult = (event) => {
        let interim = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const text = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalTranscript += text;
            else interim += text;
        }

        const liveText = (finalTranscript || interim).trim();
        if (liveText) liveTranscript.innerText = `"${liveText}"`;

        const lowerLive = liveText.toLowerCase();

        // Wake word trigger: "Hey JARVIS"
        if (!isAwake && (lowerLive.includes('hey jarvis') || lowerLive.includes('jarvis'))) {
            const afterWake = lowerLive.split('jarvis')[1]?.trim();
            if (finalTranscript && afterWake && afterWake.length > 2) {
                isAwake = true;
                processCommand(afterWake);
            } else if (finalTranscript || lowerLive.endsWith('jarvis')) {
                isAwake = true;
                updateUIState();
                speak("Yes, Sir. What should I do?");
            }
            return;
        }

        // Active Conversation Mode
        if (isAwake && finalTranscript) {
            const cleanedCmd = finalTranscript.replace(/hey jarvis|jarvis/gi, '').trim();
            if (cleanedCmd) processCommand(cleanedCmd);
        }
    };

    recognition.onerror = (event) => {
        recognitionRunning = false;
        if (event.error === 'not-allowed') {
            logTerminal("Microphone blocked. Please allow mic permission in browser.");
            isPoweredOn = false;
            updateUIState();
        }
    };

    recognition.onend = () => {
        recognitionRunning = false;
        if (isPoweredOn && !isSpeaking) {
            setTimeout(startListeningLoop, 120);
        }
    };
}

function startListeningLoop() {
    if (!recognition || !isPoweredOn || isSpeaking || recognitionRunning) return;
    try { recognition.start(); } catch (e) {}
}

// Power ON / OFF
powerBtn.addEventListener('click', () => {
    isPoweredOn = !isPoweredOn;

    if (isPoweredOn) {
        powerBtn.innerText = "⏻ POWER OFF";
        powerBtn.classList.add('active');
        sysBadge.innerText = "● SYSTEM: ONLINE";
        voiceBtn.disabled = false;
        cmdInput.disabled = false;
        sendBtn.disabled = false;
        isAwake = false;
        renderChart('line', 'ARC REACTOR TELEMETRY', ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'], [88, 92, 95, 99, 97, 100], 'Core Output %');
        updateUIState();
        speak("Systems online and connected to the internet, Sir. Say Hey JARVIS to begin.");
    } else {
        if (synth) synth.cancel();
        if (recognition) { try { recognition.abort(); } catch (e) {} }
        isAwake = false;
        isSpeaking = false;
        powerBtn.innerText = "⚡ POWER ON";
        powerBtn.classList.remove('active');
        sysBadge.innerText = "● SYSTEM: OFFLINE";
        voiceBtn.disabled = true;
        cmdInput.disabled = true;
        sendBtn.disabled = true;
        liveTranscript.innerText = 'Say "Hey JARVIS" once powered on';
        updateUIState();
        logTerminal("System powered down.");
    }
});

// Manual Tap to Start Conversation
function manualWake() {
    if (!isPoweredOn) return;
    isAwake = true;
    updateUIState();
    speak("Yes, Sir. What should I do?");
}

voiceBtn.addEventListener('click', manualWake);
arcReactor.addEventListener('click', manualWake);

// Quick Chips
document.querySelectorAll('.chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (!isPoweredOn) powerBtn.click();
        isAwake = true;
        updateUIState();
        processCommand(btn.getAttribute('data-cmd'));
    });
});

// Text Send
sendBtn.addEventListener('click', () => {
    if (!cmdInput.value.trim()) return;
    isAwake = true;
    processCommand(cmdInput.value);
    cmdInput.value = '';
});

cmdInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && cmdInput.value.trim()) {
        isAwake = true;
        processCommand(cmdInput.value);
        cmdInput.value = '';
    }
});

