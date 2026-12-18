import driverUstaImg from '../assets/portraits/driver_usta.webp';
import driverGencImg from '../assets/portraits/driver_genc.webp';
import driverKasketImg from '../assets/portraits/driver_kasket.webp';
import driverAblaImg from '../assets/portraits/driver_abla.webp';
import driverGozlukImg from '../assets/portraits/driver_gozluk.webp';
import driverDayiImg from '../assets/portraits/driver_dayi.webp';
import driverModernImg from '../assets/portraits/driver_modern.webp';
import driverPremiumKizilayImg from '../assets/portraits/driver_premium_kizilay.webp';
import driverPremiumUlusImg from '../assets/portraits/driver_premium_ulus.webp';
import policeOfficerImg from '../assets/portraits/police_officer.webp';
import { CareerMode, PortraitMood, PortraitSpec } from '../types/game';

export const DRIVER_TAXI_PORTRAIT: PortraitSpec = {
  imageUrl: driverUstaImg,
  skin: '#e8b58c',
  hairColor: '#251d18',
  hairStyle: 'wavy',
  shirtColor: '#1e3a5f',
  accentColor: '#94a3b8',
  hat: 'none',
  glasses: 'none',
  facialHair: 'mustache',
  accessory: 'none',
  age: 'adult',
  gender: 'm',
  bgColor: '#f3d8a8',
  noseStyle: 'normal',
  jawStyle: 'normal',
};

export const DRIVER_TAG_PORTRAIT: PortraitSpec = {
  imageUrl: driverGencImg,
  skin: '#f0c4a0',
  hairColor: '#1f1b18',
  hairStyle: 'short',
  shirtColor: '#334155',
  accentColor: '#f8fafc',
  hat: 'none',
  glasses: 'none',
  facialHair: 'none',
  accessory: 'none',
  age: 'young',
  gender: 'm',
  bgColor: '#2c4257',
  noseStyle: 'normal',
  jawStyle: 'thin',
};

export const POLICE_OFFICER_PORTRAIT: PortraitSpec = {
  imageUrl: policeOfficerImg,
  skin: '#e5b48e',
  hairColor: '#221c18',
  hairStyle: 'short',
  shirtColor: '#152c52',
  accentColor: '#38bdf8',
  hat: 'cap',
  glasses: 'none',
  facialHair: 'stubble',
  accessory: 'badge',
  age: 'adult',
  gender: 'm',
  bgColor: '#dbeafe',
  noseStyle: 'normal',
  jawStyle: 'square',
};

export interface DriverPortraitPreset {
  id: string;
  label: string;
  spec: PortraitSpec;
}

export const DRIVER_PORTRAIT_PRESETS: DriverPortraitPreset[] = [
  {
    id: 'driver_usta',
    label: 'Ankaralı Usta',
    spec: DRIVER_TAXI_PORTRAIT,
  },
  {
    id: 'driver_genc',
    label: 'Modern TAG Kaptanı',
    spec: DRIVER_TAG_PORTRAIT,
  },
  {
    id: 'driver_kasket',
    label: 'Kızılaylı Reis',
    spec: {
      imageUrl: driverKasketImg,
      skin: '#e3aa7e',
      hairColor: '#362a23',
      hairStyle: 'short',
      shirtColor: '#4d5d3b',
      accentColor: '#ede4d2',
      hat: 'cap',
      glasses: 'none',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#4b3b2c',
      noseStyle: 'big',
      jawStyle: 'square',
    },
  },
  {
    id: 'driver_abla',
    label: 'Ankara Ablası',
    spec: {
      imageUrl: driverAblaImg,
      skin: '#efc19c',
      hairColor: '#472a1d',
      hairStyle: 'wavy',
      shirtColor: '#7c322c',
      accentColor: '#f5ead6',
      hat: 'none',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'necklace',
      age: 'adult',
      gender: 'f',
      bgColor: '#f3d0a4',
      noseStyle: 'button',
      jawStyle: 'round',
    },
  },
  {
    id: 'driver_gozluk',
    label: 'Gözlüklü Şoför',
    spec: {
      imageUrl: driverGozlukImg,
      skin: '#e8b087',
      hairColor: '#2e221b',
      hairStyle: 'curly',
      shirtColor: '#2c5443',
      accentColor: '#e2d5bf',
      hat: 'none',
      glasses: 'round',
      facialHair: 'beard',
      accessory: 'none',
      age: 'young',
      gender: 'm',
      bgColor: '#364552',
      noseStyle: 'normal',
      jawStyle: 'normal',
    },
  },
  {
    id: 'driver_dayi',
    label: 'Emektar Dayı',
    spec: {
      imageUrl: driverDayiImg,
      skin: '#e2a77c',
      hairColor: '#989da6',
      hairStyle: 'receding',
      shirtColor: '#7c4c29',
      accentColor: '#ebd08a',
      hat: 'flatcap',
      glasses: 'square',
      facialHair: 'handlebar',
      accessory: 'scarf_yellow',
      age: 'senior',
      gender: 'm',
      bgColor: '#b56f4c',
      noseStyle: 'hook',
      jawStyle: 'square',
    },
  },
  {
    id: 'driver_modern',
    label: 'Genç Sürücü',
    spec: {
      imageUrl: driverModernImg,
      skin: '#f0c4a0',
      hairColor: '#231b18',
      hairStyle: 'ponytail',
      shirtColor: '#3d7284',
      accentColor: '#f8fafc',
      hat: 'none',
      glasses: 'sunglasses',
      facialHair: 'none',
      accessory: 'none',
      age: 'young',
      gender: 'f',
      bgColor: '#484968',
      noseStyle: 'button',
      jawStyle: 'thin',
    },
  },
  { id: 'driver_premium_kizilay', label: 'Kızılay Akşamı', spec: {
    ...DRIVER_TAG_PORTRAIT, gender: 'f', age: 'adult', hairStyle: 'wavy', imageUrl: driverPremiumKizilayImg,
  } },
  { id: 'driver_premium_ulus', label: 'Ulus Klasiği', spec: {
    ...DRIVER_TAXI_PORTRAIT, hairStyle: 'curly', facialHair: 'beard', imageUrl: driverPremiumUlusImg,
  } },
];

export function getDriverPortrait(career: CareerMode, portraitId?: string): PortraitSpec {
  if (portraitId) {
    const found = DRIVER_PORTRAIT_PRESETS.find((p) => p.id === portraitId);
    if (found) {
      return found.spec;
    }
  }
  return career === 'taxi' ? DRIVER_TAXI_PORTRAIT : DRIVER_TAG_PORTRAIT;
}

export function renderComicPortraitHtml(spec: PortraitSpec, mood: PortraitMood = 'neutral', alt = ''): string {
  const safeAlt = alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<img class="comic-portrait-img mood-${mood}" src="${spec.imageUrl}" alt="${safeAlt}" decoding="async" draggable="false" />`;
}
