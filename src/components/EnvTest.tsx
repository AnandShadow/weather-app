import { useEffect } from 'react';

const EnvTest = () => {
  useEffect(() => {
    console.log('All environment variables:', import.meta.env);
    console.log('API Key:', import.meta.env.VITE_OPENWEATHER_API_KEY);
  }, []);

  return null;
};

export default EnvTest;
