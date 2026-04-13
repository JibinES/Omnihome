/**
 * Weather Service
 * Fetches real weather data from Open-Meteo API (free, no API key needed)
 */

export interface WeatherData {
  temperature: number;
  humidity: number;
  location: string;
  condition: string;
  lastUpdated: number;
}

// Force location to Coimbatore (set to true to always use Coimbatore)
const FORCE_COIMBATORE = true;

/**
 * Get user's approximate location using IP geolocation (free)
 */
async function getLocation(): Promise<{ latitude: number; longitude: number; city: string }> {
  // Force Coimbatore location (Karunya University, Tamil Nadu)
  if (FORCE_COIMBATORE) {
    return {
      latitude: 11.0168,
      longitude: 76.9558,
      city: 'Coimbatore',
    };
  }

  try {
    const response = await fetch('https://ipapi.co/json/');
    const data = await response.json();
    return {
      latitude: data.latitude,
      longitude: data.longitude,
      city: data.city || 'Unknown',
    };
  } catch (error) {
    console.error('[Weather] Failed to get location, using default (Coimbatore):', error);
    // Default to Coimbatore, Tamil Nadu (Karunya University)
    return {
      latitude: 11.0168,
      longitude: 76.9558,
      city: 'Coimbatore',
    };
  }
}

/**
 * Fetch current weather from Open-Meteo API
 */
export async function fetchWeather(): Promise<WeatherData> {
  try {
    // Get user location
    const location = await getLocation();

    // Fetch weather from Open-Meteo
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

    const response = await fetch(url);
    const data = await response.json();

    const current = data.current;

    // Map weather codes to conditions
    const weatherCode = current.weather_code;
    let condition = 'Clear';
    if (weatherCode >= 61 && weatherCode <= 67) condition = 'Rainy';
    else if (weatherCode >= 71 && weatherCode <= 77) condition = 'Snowy';
    else if (weatherCode >= 80 && weatherCode <= 99) condition = 'Stormy';
    else if (weatherCode >= 51 && weatherCode <= 57) condition = 'Drizzle';
    else if (weatherCode >= 1 && weatherCode <= 3) condition = 'Cloudy';
    else if (weatherCode === 45 || weatherCode === 48) condition = 'Foggy';

    return {
      temperature: Math.round(current.temperature_2m),
      humidity: Math.round(current.relative_humidity_2m),
      location: location.city,
      condition,
      lastUpdated: Date.now(),
    };
  } catch (error) {
    console.error('[Weather] Failed to fetch weather:', error);

    // Return fallback data
    return {
      temperature: 25,
      humidity: 60,
      location: 'Unknown',
      condition: 'Clear',
      lastUpdated: Date.now(),
    };
  }
}

/**
 * Start periodic weather updates
 * Updates every 10 minutes (Open-Meteo rate limit friendly)
 */
export function startWeatherUpdates(callback: (weather: WeatherData) => void): () => void {
  console.log('[Weather] Starting weather updates...');

  // Fetch immediately
  fetchWeather().then(callback);

  // Then fetch every 10 minutes
  const interval = setInterval(() => {
    fetchWeather().then(callback);
  }, 10 * 60 * 1000); // 10 minutes

  // Return cleanup function
  return () => {
    console.log('[Weather] Stopping weather updates');
    clearInterval(interval);
  };
}
