"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeColor = "indigo" | "orange";

interface ThemeContextType {
    colorTheme: ThemeColor;
    setThemeColor: (theme: ThemeColor) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [colorTheme, setColorTheme] = useState<ThemeColor>(() => {
        if (typeof window === "undefined") {
            return "orange";
        }

        const savedTheme = localStorage.getItem("color-theme") as ThemeColor | null;
        return savedTheme === "indigo" || savedTheme === "orange" ? savedTheme : "orange";
    });

    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.dataset.colorTheme = colorTheme;
        }
    }, [colorTheme]);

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
