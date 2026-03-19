import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    Image,
    Alert,
    Dimensions,
} from 'react-native';
import { authService } from '../../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
// @ts-ignore
import { Feather } from '@expo/vector-icons';
import { TextInput } from 'react-native';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../theme';
import { Button } from '../../components/common';
import { WaveBackground } from '../../components/common/WaveBackground';
import { wp, hp, rf } from '../../utils/responsive';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types';

type LoginScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    useEffect(() => {
        const loadCredentials = async () => {
            try {
                const savedRemember = await AsyncStorage.getItem('@remember');
                if (savedRemember === 'true') {
                    const savedUser = await AsyncStorage.getItem('@username');
                    const savedPass = await AsyncStorage.getItem('@password');
                    if (savedUser) setUsername(savedUser);
                    if (savedPass) setPassword(savedPass);
                    setRememberMe(true);
                }
            } catch (error) {
                console.error('Failed to load credentials', error);
            }
        };
        loadCredentials();
    }, []);

    const handleLogin = async () => {
        if (!username || !password) {
            Alert.alert('Error', 'Por favor ingresa usuario y contraseña');
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(username.trim())) {
            Alert.alert('Error', 'Por favor ingresa un correo electrónico válido');
            return;
        }

        setLoading(true);
        try {
            if (rememberMe) {
                await AsyncStorage.setItem('@remember', 'true');
                await AsyncStorage.setItem('@username', username.trim());
                await AsyncStorage.setItem('@password', password);
            } else {
                await AsyncStorage.removeItem('@remember');
                await AsyncStorage.removeItem('@username');
                await AsyncStorage.removeItem('@password');
            }

            const response = await authService.login(username.trim(), password);
            console.log('Login success:', response);

            // Navigate based on role
            // The API returns "Evaluador" or "Evaluado" (PascalCase likely, or whatever the API sends)
            // But my type definition says 'Evaluador' | 'Evaluado'
            // I should handle case sensitivity if needed.
            const role = response.role || response.Role;
            const userData = response.user || response.User;

            // ✅ FIX: usar reset() en vez de replace() para eliminar TODA la historia
            // de navegación (Welcome + Login). Así el botón físico de regreso NO
            // puede regresar al login — la única forma es el botón "Cerrar Sesión".
            if (role === 'Evaluador') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'DashboardEvaluador', params: { user: userData } }],
                });
            } else if (role === 'Evaluado') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'DashboardEvaluado', params: { user: userData } }],
                });
            } else if (role === 'Administrador' || role === 'administrador') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'DashboardAdmin' }],
                });
            } else {
                Alert.alert('Error', 'Rol de usuario desconocido: ' + role);
            }
        } catch (error: any) {
            console.error(error);
            Alert.alert('Error de inicio de sesión', error.message || 'Credenciales inválidas');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Organic Background occupying top 30% */}
            <WaveBackground heightPercent={30} />

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Header Text overlaying the wave */}
                    <View style={styles.headerTextContainer}>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.welcomeTitle} maxFontSizeMultiplier={1.2}>Iniciar sesión</Text>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.welcomeSubtitle} maxFontSizeMultiplier={1.2}>Inicia sesión en tu cuenta</Text>
                    </View>

                    {/* Logo Section */}
                    <View style={styles.logoContainer}>
                        <View style={styles.logoIconContainer}>
                            <Text style={styles.logoIconText} maxFontSizeMultiplier={1}>⚖</Text>
                        </View>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.logoText} maxFontSizeMultiplier={1.2}>CodeJury</Text>
                    </View>

                    {/* The Correct React Native implementation for the minimalistic inputs */}
                    <View style={styles.formContainer}>

                        {/* Email Field */}
                        <View style={styles.fieldGroup}>
                            <View style={styles.fieldContent}>
                                <Text style={styles.fieldLabel} maxFontSizeMultiplier={1.2}>Correo Electrónico</Text>
                                <TextInput
                                    style={styles.fieldInput}
                                    placeholder="usuario@gmail.com"
                                    placeholderTextColor={colors.placeholder}
                                    value={username}
                                    onChangeText={setUsername}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    maxFontSizeMultiplier={1.2}
                                />
                            </View>
                        </View>

                        {/* Password Field */}
                        <View style={[styles.fieldGroup, { marginTop: spacing.xl }]}>
                            <View style={styles.fieldContent}>
                                <Text style={styles.fieldLabel} maxFontSizeMultiplier={1.2}>Contraseña</Text>
                                <TextInput
                                    style={styles.fieldInput}
                                    placeholder="••••••••"
                                    placeholderTextColor={colors.placeholder}
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry
                                    maxFontSizeMultiplier={1.2}
                                />
                            </View>
                        </View>

                        <View style={styles.formActions}>
                            <TouchableOpacity 
                                style={styles.rememberMe}
                                onPress={() => setRememberMe(!rememberMe)}
                            >
                                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                                    {rememberMe && <Feather name="check" size={12} color={colors.white} />}
                                </View>
                                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.rememberText} maxFontSizeMultiplier={1.2}>Recordar contraseña</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.forgotPassword}>
                                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.forgotPasswordText} maxFontSizeMultiplier={1.2}>¿Olvidaste tu contraseña?</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Login Button */}
                    <Button
                        title="Entrar"
                        onPress={handleLogin}
                        loading={loading}
                        size="lg"
                        style={styles.loginButton}
                    />

                    {/* Register Link */}
                    <View style={styles.registerContainer}>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.registerText}>¿No tienes cuenta? </Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.registerLink}>Regístrate aquí</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    keyboardView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xxl * 2,
        paddingBottom: spacing.xxl,
    },
    headerTextContainer: {
        marginBottom: spacing.xl,
    },
    welcomeTitle: {
        fontSize: 36,
        fontWeight: fontWeight.bold,
        color: colors.white,
        marginBottom: spacing.xs,
        width: '100%',
    },
    welcomeSubtitle: {
        fontSize: fontSize.md,
        color: colors.white,
        opacity: 0.9,
    },
    logoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xl,
        marginTop: spacing.md,
    },
    logoIconContainer: {
        width: 44,
        height: 44,
        borderRadius: borderRadius.md,
        backgroundColor: colors.primaryLight + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.sm,
    },
    logoIconText: {
        fontSize: 22,
        color: colors.primary,
    },
    logoText: {
        fontSize: fontSize.xxl,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        letterSpacing: -0.5,
    },
    formContainer: {
        backgroundColor: colors.white,
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 5,
        marginBottom: spacing.xl,
    },
    fieldGroup: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        borderBottomWidth: 1,
        borderBottomColor: colors.primary + '40', // very light brand color for border
        paddingBottom: spacing.xs,
    },
    fieldIconWrapper: {
        width: 32,
        alignItems: 'flex-start',
        paddingBottom: spacing.xs,
    },
    fieldEmoji: {
        fontSize: 20,
    },
    fieldContent: {
        flex: 1,
    },
    fieldLabel: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.textSecondary,
        marginBottom: 2,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    fieldInput: {
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        padding: 0,
        margin: 0,
        height: 36,
        fontWeight: fontWeight.medium,
    },
    formActions: {
        flexDirection: 'column',
        marginTop: spacing.lg,
        gap: spacing.sm,
    },
    rememberMe: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    checkbox: {
        width: 18,
        height: 18,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: colors.primary,
        marginRight: spacing.sm,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: colors.primary,
    },
    rememberText: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    forgotPassword: {
        alignSelf: 'flex-end',
    },
    forgotPasswordText: {
        fontSize: fontSize.sm,
        color: colors.primary,
        fontWeight: fontWeight.semibold,
    },
    loginButton: {
        marginBottom: spacing.xl,
        borderRadius: borderRadius.full,
        marginHorizontal: spacing.xl,
    },
    registerContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 'auto',
        marginBottom: spacing.md,
    },
    registerText: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
    },
    registerLink: {
        fontSize: fontSize.md,
        color: colors.primary,
        fontWeight: fontWeight.bold,
    },
    // Adding dummy form elements to avoid rn-tsx compilation crash from earlier bad replacements
    form: { display: 'none' },
    inputContainer: { display: 'none' },
    inputIcon: {},
    inputWrapper: {},
    inputLabel: {},
    textInputWrapper: {},
    fakeTextInput: {},
    inputText: {},
    inputPlaceholder: {},
    minimalInputGroup: { display: 'none' },
    minimalInputIconBox: {},
    minimalInputIcon: {},
    minimalInputField: {},
    minimalInputLabel: {},
    inputRow: {},
    htmlInputBypass: {}
});

export default LoginScreen;
