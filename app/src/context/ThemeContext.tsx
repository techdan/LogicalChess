"use client";

import React, { createContext, useContext, useEffect, useSyncExternalStore } from "react";

export type ThemeColor = "indigo" | "orange";
const STORAGE_KEY = "color-theme";
const STORAGE_EVENT = "color-theme-change";

interface ThemeContextType {
    colorTheme: ThemeColor;
    setThemeColor: (theme: ThemeColor) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

function readColorThemeSnapshot(): ThemeColor {
    if (typeof window === "undefined") {
        return "orange";
    }

    const savedTheme = localStorage.getItem(STORAGE_KEY) as ThemeColor | null;
    return savedTheme === "indigo" || savedTheme === "orange" ? savedTheme : "orange";
}

function subscribeToColorTheme(callback: () => void) {
    if (typeof window === "undefined") {
        return () => undefined;
    }

    const handleChange = () => callback();

    window.addEventListener("storage", handleChange);
    window.addEventListener(STORAGE_EVENT, handleChange);

    return () => {
        window.removeEventListener("storage", handleChange);
        window.removeEventListener(STORAGE_EVENT, handleChange);
    };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const colorTheme = useSyncExternalStore(subscribeToColorTheme, readColorThemeSnapshot, (): ThemeColor => "orange");

    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.dataset.colorTheme = colorTheme;
        }
    }, [colorTheme]);

    const setThemeColor = (theme: ThemeColor) => {
        localStorage.setItem(STORAGE_KEY, theme);
        window.dispatchEvent(new Event(STORAGE_EVENT));
        if (typeof document !== 'undefined') {
            document.documentElement.dataset.colorTheme = theme;
        }
    };

    return (
        <ThemeContext.Provider value={{ colorTheme, setThemeColor }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }
    return context;
}
