import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
// @ts-ignore
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../../types';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../theme';
import { wp, hp, rf } from '../../utils/responsive';

type WelcomeScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Welcome'>;
};

// Íconos contorneados (estilo Feather) en lugar de emojis coloridos
const patternIcons = ['edit-2', 'check-square', 'pie-chart', 'search', 'file-text', 'clipboard', 'bar-chart-2'];

const { width, height } = Dimensions.get('window');

// Componente para animar cada ícono individualmente
const AnimatedIcon = ({ name, size, initialX, initialY, rotation, randomSeed }: any) => {
    // Valores animados para el movimiento en X y Y
    const translateX = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Duración aleatoria basada en la semilla para que cada icono flote a distinta velocidad
        const durationX = 8000 + (randomSeed * 10000); 
        const durationY = 9000 + (randomSeed * 12000); 
        
        // Distancia del movimiento (que floten hasta 60px alrededor de su origen)
        const moveDistance = 40 + (randomSeed * 40);

        // Bucle infinito en X (izquierda-derecha)
        Animated.loop(
            Animated.sequence([
                Animated.timing(translateX, {
                    toValue: moveDistance * (randomSeed > 0.5 ? 1 : -1),
                    duration: durationX,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(translateX, {
                    toValue: moveDistance * (randomSeed > 0.5 ? -1 : 1),
                    duration: durationX * 1.2,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(translateX, {
                    toValue: 0,
                    duration: durationX,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                })
            ])
        ).start();

        // Bucle infinito en Y (arriba-abajo)
        Animated.loop(
            Animated.sequence([
                Animated.timing(translateY, {
                    toValue: moveDistance * (randomSeed < 0.5 ? 1 : -1),
                    duration: durationY,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(translateY, {
                    toValue: moveDistance * (randomSeed < 0.5 ? -1 : 1),
                    duration: durationY * 1.1,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(translateY, {
                    toValue: 0,
                    duration: durationY,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                })
            ])
        ).start();
    }, []);

    return (
        <Animated.View
            style={[
                styles.patternIcon,
                { 
                    left: initialX, 
                    top: initialY,
                    transform: [
                        { rotate: rotation },
                        { translateX: translateX },
                        { translateY: translateY }
                    ] 
                }
            ]}
        >
            <Feather name={name} size={size} color={colors.white} />
        </Animated.View>
    );
};

const FloatingPattern = () => {
    // Generar una constelación de íconos esparcidos, desordenados y en MOVIMIENTO
    const patternElements = [];
    const cols = 5;
    const rows = Math.ceil(height / 80) + 2; // Suficientes filas para cubrir pantallas grandes

    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            const randomIconName = patternIcons[(i + j) % patternIcons.length] as keyof typeof Feather.glyphMap;
            
            // Usamos matemática seudo-aleatoria con i, j para mantener el diseño constante entre renders
            const pseudoRandom1 = Math.abs((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1);
            const pseudoRandom2 = Math.abs((Math.cos(i * 4.898 + j * 12.233) * 23421.531) % 1);
            const pseudoRandom3 = Math.abs((Math.sin(i * 3.14 + j * 2.71) * 12345.67) % 1);
            
            const baseX = j * (width / cols);
            const baseY = i * 80 - 40; // Empezar un poco antes de la pantalla superior
            
            // Desvíos caóticos iniciales en X y Y
            const xOffset = baseX + (pseudoRandom1 * 80 - 40); 
            const yOffset = baseY + (pseudoRandom2 * 80 - 40); 
            
            // Rotación estática inicial desordenada (0 a 360 grados)
            const rotation = `${Math.floor(pseudoRandom3 * 360)}deg`; 
            
            // Tamaño variable para dar profundidad (entre 16 y 36)
            const size = 16 + (pseudoRandom1 * 20); 

            patternElements.push(
                <AnimatedIcon
                    key={`pattern-${i}-${j}`}
                    name={randomIconName}
                    size={size}
                    initialX={xOffset}
                    initialY={yOffset}
                    rotation={rotation}
                    randomSeed={pseudoRandom1} // Usamos esto para darle movimiento único
                />
            );
        }
    }

    return (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
            {patternElements}
        </View>
    );
};

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ navigation }) => {
    return (
        <SafeAreaView style={styles.container}>
            {/* Patrón de Fondo Estilo WhatsApp */}
            <FloatingPattern />

            <View style={styles.content}>
                
                {/* 1. Sección Central - Brand & Logo */}
                <View style={styles.centerSection}>
                    <View style={styles.logoBadge}>
                        <Text style={styles.logoIcon}>⚖</Text>
                    </View>
                    <Text style={styles.appName} adjustsFontSizeToFit numberOfLines={1}>CodeJury</Text>
                    <Text style={styles.slogan}>
                        La tecnología no evoluciona sola,{'\n'}lo hace bajo tu lupa.
                    </Text>
                </View>

                {/* 2. Sección Inferior - Acciones */}
                <View style={styles.bottomSection}>
                            
                    {/* Botón Único: Comenzar */}
                    <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => navigation.navigate('Login')}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.primaryButtonText}>Comenzar</Text>
                    </TouchableOpacity>

                </View>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        // Usamos el color principal firme como fondo de toda la pantalla (Flat Design)
        backgroundColor: colors.primary, 
        position: 'relative',
    },
    patternIcon: {
        position: 'absolute',
        opacity: 0.35, // Aumentado significativamente de 0.12 a 0.35 para que resalte mucho más
        color: colors.white, 
    },
    content: {
        flex: 1,
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xxl * 2,
        paddingBottom: spacing.xxl,
    },
    // ---- CENTER BRANDING ----
    centerSection: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
    },
    logoBadge: {
        width: 120,
        height: 120,
        backgroundColor: colors.white,
        borderRadius: 42,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 6,
        marginBottom: spacing.xl,
    },
    logoIcon: {
        fontSize: 60,
        color: colors.primary,
    },
    appName: {
        fontSize: 48,
        fontWeight: fontWeight.bold,
        color: colors.white,
        letterSpacing: 1,
        marginBottom: spacing.sm,
        width: '100%',
        textAlign: 'center',
        // Sombra fuerte para despegar el texto del fondo
        textShadowColor: 'rgba(0, 0, 0, 0.4)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 6,
    },
    slogan: {
        fontSize: fontSize.md,
        color: colors.white,
        opacity: 1, // Subimos opacidad para que resalte más
        textAlign: 'center',
        maxWidth: width * 0.8,
        lineHeight: 24,
        marginBottom: spacing.xl,
        // Sombra para despegar el texto especial del fondo
        textShadowColor: 'rgba(0, 0, 0, 0.4)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 6,
    },
    // ---- BOTTOM BUTTONS ----
    bottomSection: {
        width: '100%',
        paddingBottom: spacing.md,
    },
    primaryButton: {
        backgroundColor: colors.white, // Color blanco para contrastar más con el fondo primary
        width: '100%',
        paddingVertical: spacing.lg,
        borderRadius: 100, // Pill shape
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 5,
    },
    primaryButtonText: {
        color: colors.primary, // Texto en color primario para que se vea genial sobre el botón blanco
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        letterSpacing: 0.5,
    },
});

export default WelcomeScreen;
