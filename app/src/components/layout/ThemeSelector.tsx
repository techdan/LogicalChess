"use client";

import { useTheme } from "@/context/ThemeContext";

export function ThemeSelector() {
    const { colorTheme, setThemeColor } = useTheme();

    return (
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-700/50 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
                type="button"
                onClick={() => setThemeColor("orange")}
                className={`w-5 h-5 rounded-full ring-2 ring-offset-1 ring-offset-white dark:ring-offset-gray-800 transition-all cursor-pointer ${colorTheme === "orange"
                        ? "bg-orange-500 ring-orange-500 scale-100"
                        : "bg-orange-300 ring-transparent scale-90 hover:scale-95"
                    }`}
                aria-label="Select Orange Theme"
                title="Orange Theme"
            />
            <button
                type="button"
                onClick={() => setThemeColor("indigo")}
                className={`w-5 h-5 rounded-full ring-2 ring-offset-1 ring-offset-white dark:ring-offset-gray-800 transition-all cursor-pointer ${colorTheme === "indigo"
                        ? "bg-indigo-500 ring-indigo-500 scale-100"
                        : "bg-indigo-300 ring-transparent scale-90 hover:scale-95"
                    }`}
                aria-label="Select Indigo Theme"
                title="Indigo Theme"
            />
        </div>
    );
}
