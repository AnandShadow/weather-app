import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Fuse from 'fuse.js';

interface WeatherData {
  main: {
    temp: number;
    humidity: number;
    feels_like: number;
  };
  weather: Array<{
    main: string;
    description: string;
    icon: string;
  }>;
  name: string;
}

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

const popularCities = [
  'London', 'New York', 'Tokyo', 'Paris', 'Dubai',
  'Singapore', 'Barcelona', 'Rome', 'Sydney', 'Hong Kong',
  'Mumbai', 'Toronto', 'Berlin', 'Madrid', 'Moscow',
  'Shanghai', 'Seoul', 'Bangkok', 'Amsterdam', 'Istanbul'
];

const fuse = new Fuse(popularCities, {
  threshold: 0.4,
  distance: 100
});

const Weather = () => {
  const [city, setCity] = useState('');
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [weatherClass, setWeatherClass] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY;
  console.log('API Key loaded:', API_KEY ? 'Key exists' : 'Key is missing');

  useEffect(() => {
    // Log environment variables on component mount
    console.log('Environment variables:', import.meta.env);
  }, []);

  const extractCityFromText = (text: string) => {
    const lowercaseText = text.toLowerCase();
    // Common patterns for weather queries
    const patterns = [
      /weather (?:in|at|of) ([\w\s]+)/i,
      /weather (?:for) ([\w\s]+)/i,
      /(?:what's|what is) (?:the weather in|the weather at) ([\w\s]+)/i,
      /(?:how's|how is) (?:the weather in|the weather at) ([\w\s]+)/i,
      /([\w\s]+) weather/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    // If no pattern matches, return the text as is (might be just a city name)
    return text.trim();
  };

  const getWeatherClass = (weatherMain: string) => {
    const weatherTypes: { [key: string]: string } = {
      'Clear': 'weather-clear',
      'Clouds': 'weather-cloudy',
      'Rain': 'weather-rainy',
      'Snow': 'weather-snowy',
      'Thunderstorm': 'weather-storm',
      'Drizzle': 'weather-rainy',
      'Mist': 'weather-mist',
      'Fog': 'weather-mist',
    };
    return weatherTypes[weatherMain] || 'weather-default';
  };

  const getSuggestions = (query: string) => {
    const results = fuse.search(query);
    return results.slice(0, 3).map(result => result.item);
  };

  const fetchWeather = async (searchCity: string) => {
    setLoading(true);
    setError('');
    setSuggestions([]);
    
    if (!API_KEY) {
      console.error('API key is missing');
      setError('API key is missing. Please check your .env file.');
      setLoading(false);
      return;
    }

    const url = `https://api.openweathermap.org/data/2.5/weather?q=${searchCity}&appid=${API_KEY}&units=metric`;
    console.log('Fetching weather from:', url.replace(API_KEY, 'API_KEY')); // Log URL without exposing API key
    
    try {
      const response = await axios.get<WeatherData>(url);
      console.log('Weather data received:', response.data);
      setWeatherData(response.data);
      setWeatherClass(getWeatherClass(response.data.weather[0].main));
      setCity('');
    } catch (err: any) {
      console.error('Weather API Error:', err.response ? {
        status: err.response.status,
        data: err.response.data,
        headers: err.response.headers
      } : err.message);
      const citySuggestions = getSuggestions(searchCity);
      setWeatherData(null);
      setWeatherClass('');
      
      if (err.response?.status === 404) {
        setError(
          citySuggestions.length > 0
            ? `City not found. Did you mean: ${citySuggestions.join(', ')}?`
            : 'City not found. Please check the spelling and try again.'
        );
      } else if (err.response?.status === 401) {
        setError('API key error. Please check your configuration.');
      } else if (err.code === 'ERR_NETWORK') {
        setError('Network error. Please check your internet connection.');
      } else {
        setError('An error occurred. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setCity(value);
    if (value.length > 2) {
      const newSuggestions = getSuggestions(value);
      setSuggestions(newSuggestions);
    } else {
      setSuggestions([]);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setCity(suggestion);
    setSuggestions([]);
    fetchWeather(suggestion);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (city.trim()) {
      fetchWeather(city);
    }
  };

  const startListening = () => {
    setIsListening(true);
    setError('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Sorry, your browser doesn't support speech recognition.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      setTranscript(text);
      const extractedCity = extractCityFromText(text);
      if (extractedCity) {
        fetchWeather(extractedCity);
      }
    };

    recognition.onerror = () => {
      setError("Sorry, I didn't catch that. Please try again.");
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  return (
    <div className={`weather-container ${weatherClass}`}>
      <h1>Weather App</h1>
      <div className="search-container">
        <div className="input-container">
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              value={city}
              onChange={handleInputChange}
              placeholder="Enter city name or click microphone to speak"
              required
              autoComplete="off"
            />
            <button type="submit" disabled={loading || isListening}>
              {loading ? 'Searching...' : 'Search'}
            </button>
          </form>
          {suggestions.length > 0 && !loading && (
            <div className="suggestions">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  className="suggestion-item"
                  onClick={() => handleSuggestionClick(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
        <button 
          className={`voice-btn ${isListening ? 'listening' : ''}`}
          onClick={startListening}
          disabled={loading || isListening}
        >
          🎤
        </button>
      </div>

      {transcript && <div className="transcript">I heard: {transcript}</div>}
      {error && <div className="error">{error}</div>}

      {weatherData && (
        <div className="weather-info">
          <h2>{weatherData.name}</h2>
          <div className="weather-details">
            <div className="weather-animation">
              <img
                src={`http://openweathermap.org/img/wn/${weatherData.weather[0].icon}@2x.png`}
                alt={weatherData.weather[0].description}
              />
            </div>
            <p className="temperature">{Math.round(weatherData.main.temp)}°C</p>
            <p className="description">{weatherData.weather[0].description}</p>
            <div className="additional-info">
              <p>Feels like: {Math.round(weatherData.main.feels_like)}°C</p>
              <p>Humidity: {weatherData.main.humidity}%</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Weather;
