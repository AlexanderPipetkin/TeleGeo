const STORAGE_KEY = 'geo_points';
const AUTO_PRESET = 'islands#blueIcon';
const MANUAL_PRESET = 'islands#redDotIcon';

let points = [];
let watcherId = null;
let isTracking = false;

let trackBtn, sendGeoBtn, clearBtn, exportBtn, pointsList, toast;

function loadPoints() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            points = JSON.parse(stored);
        } catch (e) {
            points = [];
        }
    }
    renderPoints();
}

function savePoints() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(points));
}

function addPoint(lat, lon, preset) {
    const point = {
        timestamp: new Date().toISOString(),
        latitude: lat,
        longitude: lon,
        preset: preset
    };
    points.push(point);
    savePoints();
    renderPoints();
    console.log('Точка добавлена:', point);
}

function deletePointWithAnimation(index, element) {
    if (!element) return;
    element.classList.add('fade-out');
    setTimeout(() => {
        if (index >= 0 && index < points.length) {
            points.splice(index, 1);
            savePoints();
            renderPoints();
        }
    }, 300);
}

function clearAllPoints() {
    if (points.length === 0) return;
    if (confirm('Удалить все точки?')) {
        points = [];
        savePoints();
        renderPoints();
    }
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 1500);
    }).catch(err => {
        alert('Не удалось скопировать: ' + err);
    });
}

function renderPoints() {
    if (!pointsList) return;

    if (points.length === 0) {
        pointsList.innerHTML = '<li class="point-item" style="justify-content:center;">Нет сохранённых точек</li>';
        return;
    }

    const sorted = [...points].reverse();
    pointsList.innerHTML = sorted.map((p, idx) => {
        const originalIndex = points.length - 1 - idx;
        const date = new Date(p.timestamp);
        const timeStr = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const lat = p.latitude.toFixed(6);
        const lon = p.longitude.toFixed(6);
        const presetClass = p.preset === AUTO_PRESET ? 'preset-blue' : 'preset-red';
        return `
            <li class="point-item" data-index="${originalIndex}">
                <span class="point-time">${timeStr}</span>
                <span class="point-coords" data-lat="${p.latitude}" data-lon="${p.longitude}">${lat}, ${lon}</span>
                <span class="point-preset ${presetClass}" title="${p.preset}"></span>
                <span class="delete-point" data-index="${originalIndex}" title="Удалить">✕</span>
            </li>
        `;
    }).join('');

    document.querySelectorAll('.delete-point').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const index = parseInt(btn.dataset.index, 10);
            const listItem = btn.closest('.point-item');
            deletePointWithAnimation(index, listItem);
        });
    });

    document.querySelectorAll('.point-coords').forEach(span => {
        span.addEventListener('click', (e) => {
            e.stopPropagation();
            const lat = span.dataset.lat;
            const lon = span.dataset.lon;
            if (lat && lon) {
                copyToClipboard(`${lat}, ${lon}`);
            }
        });
    });
}

function getCurrentPosition(options = {}) {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation не поддерживается'));
        } else {
            navigator.geolocation.getCurrentPosition(resolve, reject, options);
        }
    });
}

function onPositionSuccess(pos) {
    addPoint(pos.coords.latitude, pos.coords.longitude, AUTO_PRESET);
}

function onPositionError(err) {
    console.warn('Watch position error:', err.message);
}

function startTracking() {
    if (isTracking) return;
    if (!navigator.geolocation) {
        alert('Geolocation не поддерживается');
        return;
    }
    watcherId = navigator.geolocation.watchPosition(
        onPositionSuccess,
        onPositionError,
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
    isTracking = true;
    trackBtn.textContent = 'Стоп запись';
    trackBtn.dataset.state = 'stop';
    console.log('Tracking started');
}

function stopTracking() {
    if (watcherId !== null) {
        navigator.geolocation.clearWatch(watcherId);
        watcherId = null;
    }
    isTracking = false;
    trackBtn.textContent = 'Старт запись';
    trackBtn.dataset.state = 'start';
    console.log('Tracking stopped');
}

function toggleTracking() {
    if (isTracking) {
        stopTracking();
    } else {
        startTracking();
    }
}

async function init() {
    sendGeoBtn = document.getElementById('send-geo-btn');
    trackBtn = document.getElementById('track-btn');
    clearBtn = document.getElementById('clear-points-btn');
    exportBtn = document.getElementById('export-btn');
    pointsList = document.getElementById('points-list');
    toast = document.getElementById('toast');

    loadPoints();

    try {
        await getCurrentPosition({ timeout: 10000 });
        startTracking();
    } catch (err) {
        console.log('Не удалось получить геопозицию при старте:', err.message);
    }

    sendGeoBtn.addEventListener('click', async () => {
        try {
            const pos = await getCurrentPosition(
                { 
                    enableHighAccuracy: true, 
                    timeout: 10000, 
                    maximumAge: 0,
                    minimumInterval: 9000
                }
            );
            addPoint(pos.coords.latitude, pos.coords.longitude, MANUAL_PRESET);
        } catch (err) {
            alert('Ошибка получения геопозиции: ' + err.message);
        }
    });

    trackBtn.addEventListener('click', toggleTracking);

    clearBtn.addEventListener('click', clearAllPoints);

    exportBtn.addEventListener('click', exportToXLSX);
}

function exportToXLSX() {
    if (points.length === 0) {
        alert('Нет данных для экспорта');
        return;
    }

    const data = points.map((p) => ({
        Широта: p.latitude,
        Долгота: p.longitude,
        Описание: new Date(p.timestamp).toLocaleString('ru-RU'),
        Подпись: '',
        'Номер метки': '',
        preset: p.preset
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data, { header: ['Широта', 'Долгота', 'Описание', 'Подпись', 'Номер метки', 'preset'] });
    ws['!cols'] = [
        { wch: 12 },
        { wch: 12 },
        { wch: 20 },
        { wch: 10 },
        { wch: 12 },
        { wch: 20 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Точки');
    const fileName = `geo_${new Date().toISOString().slice(0,19).replace(/:/g, '-')}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

init();