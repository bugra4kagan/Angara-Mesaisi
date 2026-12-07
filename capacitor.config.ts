// Capacitor configuration for future offline Android / iOS mobile deployment
const config = {
  appId: 'com.baskenttaksi.ankara',
  appName: 'Angara Mesaisi',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#14161c',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#f7c925',
    },
  },
};

export default config;
