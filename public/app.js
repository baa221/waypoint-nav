let currentPos = null;
let targetLoc = null;
let deviceHeading = 0;

const gpsStatusEl = document.getElementById('gps-status');
const curLatEl = document.getElementById('cur-lat');
const curLngEl = document.getElementById('cur-lng');
const curAccEl = document.getElementById('cur-acc');
const saveBtn = document.getElementById('save-btn');
const saveForm = document.getElementById('save-form');
const locationsList = document.getElementById('locations-list');

const navPanel = document.getElementById('nav-panel');
const targetNameEl = document.getElementById('target-name');
const compassArrow = document.getElementById('compass-arrow');
const distDisplay = document.getElementById('dist-display');
const bearingDisplay = document.getElementById('bearing-display');
const arrivalBanner = document.getElementById('arrival-banner');
const stopNavBtn = document.getElementById('stop-nav-btn');
const compassPermBtn = document.getElementById('compass-perm-btn');

function startGPS() {
  if (!('geolocation' in navigator)) {
    gpsStatusEl.textContent = 'GPS Not Supported';
    return;
  }

  navigator.geolocation.watchPosition(
    (pos) => {
      currentPos = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        acc: pos.coords.accuracy
      };

      gpsStatusEl.textContent = `GPS Active (±${Math.round(currentPos.acc)}m)`;
      gpsStatusEl.classList.add('active');

      curLatEl.textContent = currentPos.lat.toFixed(6);
      curLngEl.textContent = currentPos.lng.toFixed(6);
      curAccEl.textContent = `${Math.round(currentPos.acc)} m`;
      saveBtn.disabled = false;

      if (targetLoc) {
        updateNavigation();
      }
    },
    (err) => {
      gpsStatusEl.textContent = `GPS Error: ${err.message}`;
      gpsStatusEl.classList.remove('active');
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000
    }
  );
}

function initCompass() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    compassPermBtn.classList.remove('hidden');
    compassPermBtn.onclick = async () => {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res === 'granted') {
          compassPermBtn.classList.add('hidden');
          window.addEventListener('deviceorientation', handleOrientation, true);
        }
      } catch (e) {
        alert('Compass permission denied.');
      }
    };
  } else {
    window.addEventListener('deviceorientationabsolute', handleOrientation, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
  }
}

function handleOrientation(event) {
  let heading = null;
  if (event.webkitCompassHeading !== undefined) {
    heading = event.webkitCompassHeading;
  } else if (event.alpha !== null) {
    heading = 360 - event.alpha;
  }

  if (heading !== null) {
    deviceHeading = heading;
    if (targetLoc && currentPos) {
      updateNavigation();
    }
  }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calculateBearing(lat1, lon1, lat2, lon2) {
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;

  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

function updateNavigation() {
  if (!currentPos || !targetLoc) return;

  const dist = calculateDistance(currentPos.lat, currentPos.lng, targetLoc.latitude, targetLoc.longitude);
  const targetBearing = calculateBearing(currentPos.lat, currentPos.lng, targetLoc.latitude, targetLoc.longitude);
  const arrowAngle = (targetBearing - deviceHeading + 360) % 360;

  compassArrow.style.transform = `rotate(${arrowAngle}deg)`;
  bearingDisplay.textContent = `${Math.round(targetBearing)}°`;

  if (dist >= 1000) {
    distDisplay.textContent = `${(dist / 1000).toFixed(2)} km`;
  } else {
    distDisplay.textContent = `${Math.round(dist)} m`;
  }

  if (dist <= 5) {
    arrivalBanner.classList.remove('hidden');
  } else {
    arrivalBanner.classList.add('hidden');
  }
}

async function loadLocations() {
  try {
    const res = await fetch('/api/locations');
    const data = await res.json();
    renderLocations(data);
  } catch (err) {
    locationsList.innerHTML = '<li class="empty-msg">Failed to load locations.</li>';
  }
}

function renderLocations(locations) {
  if (!locations.length) {
    locationsList.innerHTML = '<li class="empty-msg">No waypoints saved yet.</li>';
    return;
  }

  locationsList.innerHTML = '';
  locations.forEach((loc) => {
    const li = document.createElement('li');
    li.className = 'loc-item';
    li.innerHTML = `
      <div class="loc-info">
        <h3>${escapeHtml(loc.name)}</h3>
        <p>${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)} ${loc.notes ? '• ' + escapeHtml(loc.notes) : ''}</p>
      </div>
      <div class="loc-actions">
        <button class="btn-go" data-id="${loc.id}">Go</button>
        <button class="btn-del" data-id="${loc.id}">✕</button>
      </div>
    `;

    li.querySelector('.btn-go').onclick = () => {
      targetLoc = loc;
      targetNameEl.textContent = loc.name;
      navPanel.classList.remove('hidden');
      updateNavigation();
    };

    li.querySelector('.btn-del').onclick = async () => {
      if (confirm(`Delete "${loc.name}"?`)) {
        await fetch(`/api/locations/${loc.id}`, { method: 'DELETE' });
        if (targetLoc && targetLoc.id === loc.id) {
          targetLoc = null;
          navPanel.classList.add('hidden');
        }
        loadLocations();
      }
    };

    locationsList.appendChild(li);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));
}

saveForm.onsubmit = async (e) => {
  e.preventDefault();
  if (!currentPos) return;

  const name = document.getElementById('loc-name').value.trim();
  const notes = document.getElementById('loc-notes').value.trim();
  if (!name) return;

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  try {
    const res = await fetch('/api/locations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        notes,
        latitude: currentPos.lat,
        longitude: currentPos.lng,
        accuracy: currentPos.acc
      })
    });

    if (res.ok) {
      saveForm.reset();
      await loadLocations();
    }
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Current Pin';
  }
};

stopNavBtn.onclick = () => {
  targetLoc = null;
  navPanel.classList.add('hidden');
};

startGPS();
initCompass();
loadLocations();

