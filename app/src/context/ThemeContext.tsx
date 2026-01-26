"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeColor = "indigo" | "orange";

interface ThemeContextType {
    colorTheme: ThemeColor;
    setThemeColor: (theme: ThemeColor) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [colorTheme, setColorTheme] = useState<ThemeColor>("orange");

    useEffect(() => {
        // Check local storage or default to orange
        const savedTheme = localStorage.getItem("color-theme") as ThemeColor;
        const themeToUse = (savedTheme === "indigo" || savedTheme === "orange") ? savedTheme : "orange";

        setColorTheme(themeToUse);
        if (typeof document !== 'undefined') {
            document.documentElement.dataset.colorTheme = themeToUse;
        }
    }, []);

    const setThemeColor = (theme: ThemeColor) => {
        setColorTheme(theme);
        localStorage.setItem("color-theme", theme);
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
