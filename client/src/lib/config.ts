export const serverUrl =
  import.meta.env.VITE_SERVER_URL ||
  `${window.location.protocol}//${window.location.hostname}:${import.meta.env.VITE_SERVER_PORT || "3001"}`;

export const maxTextLength = 100_000;
