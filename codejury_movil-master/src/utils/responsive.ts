import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width, height } = Dimensions.get('window');

/**
 * Calculates a percentage of the screen width.
 * Example: wp(50) = 50% of screen width.
 */
export const wp = (percentage: number) => {
    const value = (percentage * width) / 100;
    return Math.round(value);
};

/**
 * Calculates a percentage of the screen height.
 * Example: hp(50) = 50% of screen height.
 */
export const hp = (percentage: number) => {
    const value = (percentage * height) / 100;
    return Math.round(value);
};

/**
 * A stricter font scaler that clamps font sizes so they never explode
 * even if the user has Accessibility > Huge Text enabled on Android.
 */
export const rf = (fontSize: number) => {
    // Normalizamos basándonos en un estándar más generoso o restringido 
    // pero sin permitir que el OS rompa la capa visual.
    const standardWidth = 375;
    const scaleFactor = width / standardWidth;
    
    // Scale constrained to max 1.2x growth
    const newSize = fontSize * Math.min(scaleFactor, 1.2);
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

export const screenDimensions = { width, height };
