import { useColorScheme } from 'react-native';

const light = {
  background: '#f3f5f4', card: '#ffffff', text: '#14201d', secondary: '#55635f', placeholder: '#98a3a0', separator: '#d9dfdd',
  accent: '#1f6658', accentText: '#ffffff', soon: '#9a4a12', avatar: '#d8e5e1', destructive: '#b3261e',
};
const dark: typeof light = {
  background: '#0e1312', card: '#1a2120', text: '#f1f5f4', secondary: '#a4b2ae', placeholder: '#697571', separator: '#2e3836',
  accent: '#7cc9b8', accentText: '#08211c', soon: '#f2a873', avatar: '#2b3d39', destructive: '#ff8a80',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
