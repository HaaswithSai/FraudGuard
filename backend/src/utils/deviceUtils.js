/**
 * Device Fingerprinting similarity checker for FraudGuard
 */

/**
 * Calculates a similarity ratio (0.0 to 1.0) between the current login device fingerprint
 * and the user's last recorded successful login device fingerprint.
 * 
 * @param {object} lastEvent - Mongoose LoginEvent document of last successful login
 * @param {object} currentDevice - Current attempt device info (type, browser, os, platform, resolution)
 * @returns {number} Float value from 0.0 (totally different) to 1.0 (exact match)
 */
function calculateDeviceSimilarity(lastEvent, currentDevice) {
  // Standard mock baseline device to compare against if no history exists (e.g. fresh database seeder)
  const prev = (lastEvent && lastEvent.device) ? lastEvent.device : {
    type: 'Desktop',
    browser: 'Chrome',
    os: 'Windows',
    platform: 'Win32',
    resolution: '1920x1080'
  };

  const curr = currentDevice || {};

  // Fields to match fingerprint similarity
  const fields = ['type', 'browser', 'os', 'platform', 'resolution'];
  let matches = 0;
  let totalCompared = 0;

  fields.forEach(field => {
    // Standardize comparison by trimming and lowercasing strings
    const prevVal = String(prev[field] || '').trim().toLowerCase();
    const currVal = String(curr[field] || '').trim().toLowerCase();

    if (prevVal && currVal) {
      totalCompared++;
      if (prevVal === currVal) {
        matches++;
      }
    }
  });

  if (totalCompared === 0) return 1.0;

  const score = matches / totalCompared;
  return parseFloat(score.toFixed(2));
}

module.exports = {
  calculateDeviceSimilarity
};
