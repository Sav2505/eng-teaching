import { useState, useEffect, useRef } from 'react';

export const useLocalStorage = <T,>(key: string, defaultValue: T) => {
  const [storedValue, setStoredValue] = useState<T>(defaultValue);
  const defaultValueRef = useRef(defaultValue);

  useEffect(() => {
    try {
      const item = localStorage.getItem(key);
      if (item !== null) {
        setStoredValue(JSON.parse(item) as T);
      } else {
        localStorage.setItem(key, JSON.stringify(defaultValueRef.current));
      }
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      setStoredValue(defaultValueRef.current);
    }
  }, [key]);

  const setValue = (value: T) => {
    localStorage.setItem(key, JSON.stringify(value));
    setStoredValue(value);
  };

  const removeValue = () => {
    try {
      localStorage.removeItem(key);
      setStoredValue(defaultValueRef.current);
    } catch (error) {
      console.error(`Error removing localStorage key "${key}":`, error);
    }
  };

  return { storedValue, setValue, removeValue };
};
