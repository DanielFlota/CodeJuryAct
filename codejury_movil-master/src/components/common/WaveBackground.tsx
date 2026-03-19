import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Dimensions, Animated, Easing } from 'react-native';
import Svg, { Path, Defs, Pattern, Rect, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../../theme';

import { wp, hp } from '../../utils/responsive';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const { width, height } = Dimensions.get('window');

interface WaveBackgroundProps {
    heightPercent?: number; // 0 to 100
}

export const WaveBackground: React.FC<WaveBackgroundProps> = ({ heightPercent = 60 }) => {
    // Valor animado que irá de 0 a 1 y regresará
    const waveAnimation = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Bucle infinito "respirando" (subiendo y bajando la ola)
        Animated.loop(
            Animated.sequence([
                Animated.timing(waveAnimation, {
                    toValue: 1,
                    duration: 4000,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(waveAnimation, {
                    toValue: 0,
                    duration: 4000,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                })
            ])
        ).start();
    }, [waveAnimation]);

    // Calcular coordenadas base
    const baseHeight = (heightPercent / 100) * height;

    const cp1Y = baseHeight - (0.05 * height);
    const cp2Y = baseHeight + (0.08 * height);

    // Animaremos el contenedor SVG entero para que suba y baje sutilmente
    const translateY = waveAnimation.interpolate({
        inputRange: [0, 1],
        outputRange: [0, hp(2.5)] // Moverá toda la ola proporcionalmente hacia arriba y abajo
    });

    return (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]}>
            {/* The SVG viewBox is configured to naturally scale to any device preserving aspect ratios */}
            <Svg height="100%" width="100%" preserveAspectRatio="none" viewBox={`0 0 ${width} ${height}`}>
                <Defs>
                    {/* Topographic Pattern Definition */}
                    <Pattern id="topograhic" patternUnits="userSpaceOnUse" width={wp(30)} height={wp(30)}>
                        {/* A simplified topographic-like pattern using curvy paths proportionally sized */}
                        <Path
                            d={`M0 ${hp(2.5)} Q ${wp(6.5)} ${hp(0.5)}, ${wp(13)} ${hp(2.5)} T ${wp(26)} ${hp(2.5)} M0 ${hp(5)} Q ${wp(8)} ${hp(2)}, ${wp(16)} ${hp(5)} T ${wp(26)} ${hp(5)} M0 ${hp(7.5)} Q ${wp(9)} ${hp(3)}, ${wp(18.5)} ${hp(7.5)} T ${wp(26)} ${hp(7.5)} M0 ${hp(10)} Q ${wp(10.5)} ${hp(4.5)}, ${wp(21)} ${hp(10)} T ${wp(26)} ${hp(10)}`}
                            stroke={colors.white}
                            strokeWidth={1}
                            strokeOpacity="0.1"
                            fill="none"
                        />
                        <Path
                            d={`M${hp(-2.5)} ${hp(1.5)} Q ${wp(4)} ${hp(-0.5)}, ${wp(10.5)} ${hp(1.5)} T ${wp(24)} ${hp(1.5)} M${hp(-2.5)} ${hp(4)} Q ${wp(5.5)} ${hp(0.5)}, ${wp(13)} ${hp(4)} T ${wp(24)} ${hp(4)} M${hp(-2.5)} ${hp(6.5)} Q ${wp(6.5)} ${hp(2)}, ${wp(16)} ${hp(6.5)} T ${wp(24)} ${hp(6.5)} M${hp(-2.5)} ${hp(9)} Q ${wp(8)} ${hp(3)}, ${wp(18.5)} ${hp(9)} T ${wp(24)} ${hp(9)}`}
                            stroke={colors.white}
                            strokeWidth={1}
                            strokeOpacity="0.1"
                            fill="none"
                        />
                        <Path
                            d={`M${hp(2.5)} ${hp(4)} Q ${wp(14.5)} ${hp(2)}, ${wp(21)} ${hp(4)} T ${wp(32)} ${hp(4)} M${hp(2.5)} ${hp(6.5)} Q ${wp(16)} ${hp(3)}, ${wp(24)} ${hp(6.5)} T ${wp(32)} ${hp(6.5)} M${hp(2.5)} ${hp(9)} Q ${wp(17.5)} ${hp(4.5)}, ${wp(26)} ${hp(9)} T ${wp(32)} ${hp(9)}`}
                            stroke={colors.white}
                            strokeWidth={1}
                            strokeOpacity="0.1"
                            fill="none"
                        />
                    </Pattern>

                    <LinearGradient id="waveGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0%" stopColor={colors.primaryLight} />
                        <Stop offset="100%" stopColor={colors.primary} />
                    </LinearGradient>
                </Defs>

                {/* Fondo animado principal */}
                <Path
                    d={`M0,0 L${width},0 L${width},${baseHeight} C${width * 0.8},${cp1Y} ${width * 0.2},${cp2Y} 0,${baseHeight} Z`}
                    fill="url(#waveGradient)"
                />

                {/* Patrón superpuesto sobre la misma curva */}
                <Path
                    d={`M0,0 L${width},0 L${width},${baseHeight} C${width * 0.8},${cp1Y} ${width * 0.2},${cp2Y} 0,${baseHeight} Z`}
                    fill="url(#topograhic)"
                />
            </Svg>
        </Animated.View>
    );
};
