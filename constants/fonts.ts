import { ClimateCrisis_400Regular } from '@expo-google-fonts/climate-crisis';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

/** Everything the app loads at startup (see app/_layout.tsx). */
export const FONT_SOURCES = {
  ClimateCrisis_400Regular,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
};

/**
 * Font families. Custom fonts need one family per weight (fontWeight doesn't
 * pick between them on Android), so use these instead of fontWeight.
 */
export const FONTS = {
  /** Loud display face for branding: the logo and big headlines. */
  brand: 'ClimateCrisis_400Regular',
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;
