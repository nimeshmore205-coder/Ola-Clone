// Ola-Inspired Color Palette
const colors = {
  // Primary Ola Green
  primary: "#1C8C3C",
  primaryLight: "#2AA84A",
  primaryDark: "#0F5F2A",
  primaryGradientStart: "#1C8C3C",
  primaryGradientEnd: "#0F5F2A",

  // Accent - Ola Yellow
  accent: "#F5A623",
  accentLight: "#FFD166",

  // Backgrounds
  bg: "#FFFFFF",
  bgLight: "#F8F9FA",
  bgCard: "#FFFFFF",
  bgOverlay: "rgba(0, 0, 0, 0.55)",
  bgSheet: "#FFFFFF",

  // Text
  text: "#1A1A2E",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  textOnPrimary: "#FFFFFF",
  textOnDark: "#FFFFFF",

  // Status
  success: "#4CAF50",
  danger: "#E53935",
  warning: "#FF9800",
  info: "#2196F3",
  online: "#4CAF50",
  offline: "#9CA3AF",

  // Borders
  border: "#E5E7EB",
  borderLight: "#F0F0F0",

  // Shadows
  shadow: "#000000",
  shadowLight: "rgba(0, 0, 0, 0.08)",

  // Map Polyline
  routeColor: "#1C8C3C",
  routeColorSecondary: "#2196F3",

  // Input
  inputBg: "#F5F5F5",
  inputBorder: "#E0E0E0",
  inputFocusBorder: "#1C8C3C",
  placeholder: "#9CA3AF",
};

// Typography
export const fonts = {
  regular: "System",
  medium: "System",
  bold: "System",
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 26,
    hero: 34,
  },
};

// Spacing
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
};

// Border Radius
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

// Shadows
export const shadows = {
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  xl: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
};

export default colors;
