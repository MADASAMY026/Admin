/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        maroon: {
          DEFAULT: "#7b0323",
          hover: "#5e021a",
          soft: "#fdf0f2",
          border: "#f3cdd4",
        },
        verified: {
          DEFAULT: "#0a8754",
          hover: "#086f45",
          soft: "#e8f8f0",
          border: "#a7e3c6",
        },
        brandAmber: {
          DEFAULT: "#c26a0a",
          soft: "#fff5e6",
          border: "#f7d9a8",
        },
        trackerBlue: {
          DEFAULT: "#2563eb",
          hover: "#1d4ed8",
          soft: "#eff6ff",
          border: "#93c5fd",
        },
        canvas: {
          head: "#f6f7fa",
          tracker: "#f4f7fb",
        },
      },
    },
  },
  plugins: [],
};
