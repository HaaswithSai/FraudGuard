const axios = require('axios');

/**
 * Geolocation and Velocity math utilities for FraudGuard
 */

// Mock database mapping IP address ranges to geographic coordinates for stable simulation
const IP_GEO_MAP = [
  { prefix: '104.244.', city: 'New York', country: 'US', lat: 40.7128, lon: -74.0060 },
  { prefix: '82.120.', city: 'Paris', country: 'FR', lat: 48.8566, lon: 2.3522 },
  { prefix: '185.220.', city: 'Moscow', country: 'RU', lat: 55.7558, lon: 37.6173 },
  { prefix: '82.165.1.', city: 'London', country: 'GB', lat: 51.5074, lon: -0.1278 },
  { prefix: '118.27.0.', city: 'Tokyo', country: 'JP', lat: 35.6762, lon: 139.6503 },
  { prefix: '120.151.0.', city: 'Sydney', country: 'AU', lat: -33.8688, lon: 151.2093 },
  { prefix: '8.8.8.', city: 'Mountain View', country: 'US', lat: 37.3861, lon: -122.0839 },
  { prefix: '192.168.', city: 'New York', country: 'US', lat: 40.7128, lon: -74.0060 },
  { prefix: '127.0.0.', city: 'New York', country: 'US', lat: 40.7128, lon: -74.0060 },
  { prefix: '::1', city: 'New York', country: 'US', lat: 40.7128, lon: -74.0060 }
];

// Fallback pool of global tech hubs for randomized dynamic simulations of unfamiliar IPs
const GLOBAL_HUBS = [
  { city: 'London', country: 'GB', lat: 51.5074, lon: -0.1278 },
  { city: 'Tokyo', country: 'JP', lat: 35.6762, lon: 139.6503 },
  { city: 'Sydney', country: 'AU', lat: -33.8688, lon: 151.2093 },
  { city: 'Cape Town', country: 'ZA', lat: -33.9249, lon: 18.4241 },
  { city: 'Mumbai', country: 'IN', lat: 19.0760, lon: 72.8777 },
  { city: 'São Paulo', country: 'BR', lat: -23.5505, lon: -46.6333 }
];

/**
 * Resolve an IP address to geographical details (city, country, coordinates)
 * @param {string} ip - IP Address
 * @returns {Promise<object>} Location object
 */
async function resolveIP(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return {
      city: 'New York',
      country: 'US',
      lat: 40.7128,
      lon: -74.0060,
      ip: ip || '127.0.0.1'
    };
  }

  // Attempt to resolve real coordinates via IP-API REST service
  try {
    const response = await axios.get(`http://ip-api.com/json/${ip}`, { timeout: 2000 });
    if (response.data && response.data.status === 'success') {
      return {
        city: response.data.city || 'Unknown',
        country: response.data.countryCode || 'Unknown',
        lat: parseFloat(response.data.lat),
        lon: parseFloat(response.data.lon),
        ip: ip
      };
    }
  } catch (error) {
    console.warn(`[Geo API Warning] Failed resolving IP ${ip} via ip-api, falling back: ${error.message}`);
  }

  const matched = IP_GEO_MAP.find(entry => ip.startsWith(entry.prefix) || ip === entry.prefix);
  if (matched) {
    return {
      city: matched.city,
      country: matched.country,
      lat: matched.lat,
      lon: matched.lon,
      ip: ip
    };
  }

  // Fallback to deterministic routing based on IP string character codes to stay consistent
  let charSum = 0;
  for (let i = 0; i < ip.length; i++) charSum += ip.charCodeAt(i);
  const hub = GLOBAL_HUBS[charSum % GLOBAL_HUBS.length];

  return {
    city: hub.city,
    country: hub.country,
    lat: hub.lat,
    lon: hub.lon,
    ip: ip
  };
}

/**
 * Haversine formula to calculate distance between two lat/lon coordinates in kilometers
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of Earth in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
}

/**
 * Compute Geo-Velocity stats between current and previous logins
 * @param {object} lastEvent - Mongoose LoginEvent document of last successful login
 * @param {string} currentIp - IP of current attempt
 * @param {Date} currentTimestamp - Date object of current attempt
 * @returns {object} Calculated travel statistics
 */
async function calculateGeoVelocity(lastEvent, currentIp, currentTimestamp) {
  const loc2 = await resolveIP(currentIp);
  loc2.time = new Date(currentTimestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  // If there's no historical login event, calculate velocity relative to a standard NYC baseline
  if (!lastEvent) {
    // Standard mock historical starting point: NYC
    const loc1 = await resolveIP('104.244.42.1'); // NYC
    loc1.time = new Date(new Date(currentTimestamp).getTime() - 3600000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const distance = calculateDistance(loc1.lat, loc1.lon, loc2.lat, loc2.lon);
    const timeDelta = 60; // Assume 1 hour gap to establish velocity for mock first login
    const speed = distance / (timeDelta / 60);
    const isImpossible = speed > 800 && distance > 100;

    return {
      loc1,
      loc2,
      distance: Math.round(distance),
      timeDelta,
      speed: Math.round(speed),
      isImpossible
    };
  }

  const loc1 = {
    city: lastEvent.loc2?.city || 'New York',
    country: lastEvent.loc2?.country || 'US',
    lat: lastEvent.loc2?.lat || 40.7128,
    lon: lastEvent.loc2?.lon || -74.0060,
    ip: lastEvent.ip || '104.244.42.1',
    time: new Date(lastEvent.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  };

  // Distance computation in km
  const distance = calculateDistance(loc1.lat, loc1.lon, loc2.lat, loc2.lon);

  // Time delta calculation in minutes
  const t1 = new Date(lastEvent.timestamp).getTime();
  const t2 = new Date(currentTimestamp).getTime();
  const timeDeltaMs = Math.abs(t2 - t1);
  const timeDelta = Math.max(Math.round(timeDeltaMs / 60000), 1); // minimum of 1 minute delta to prevent divide-by-zero

  // Speed calculation in km/h
  const hours = timeDelta / 60;
  const speed = distance / hours;

  // Impossible travel classification: 
  // Speed exceeding typical commercial flight speed (800 km/h) over substantial distance (> 100km)
  const isImpossible = speed > 800 && distance > 100;

  return {
    loc1,
    loc2,
    distance: Math.round(distance),
    timeDelta,
    speed: Math.round(speed),
    isImpossible
  };
}

module.exports = {
  resolveIP,
  calculateDistance,
  calculateGeoVelocity
};
