import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Alert,
    Platform,
    Modal,
    ActivityIndicator,
    Animated,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';
import { Button } from '../../components/common';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../types';
import { projectsService, evaluationsService } from '../../services/api';
import { WebView } from 'react-native-webview';
import { Video, ResizeMode } from 'expo-av';

type EvaluacionScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Evaluacion'>;
    route: RouteProp<RootStackParamList, 'Evaluacion'>;
};

interface Criterion {
    id: string;
    prop: string;
    name: string;
    description: string;
    score: number;
    justification: string;
}

const initialCriteria: Criterion[] = [
    {
        id: '1',
        prop: 'CalidadCodigo',
        name: 'Calidad del Código',
        description: 'Evalúa la limpieza, eficiencia, modularidad y apego a los estándares definidos en clase.',
        score: 5,
        justification: '',
    },
    {
        id: '2',
        prop: 'Funcionalidad',
        name: 'Funcionalidad',
        description: '¿El sistema cumple con todos los requisitos funcionales especificados en la propuesta?',
        score: 5,
        justification: '',
    },
    {
        id: '3',
        prop: 'UxUi',
        name: 'UX/UI Design',
        description: 'Evaluación de la experiencia de usuario, usabilidad móvil y consistencia visual.',
        score: 5,
        justification: '',
    },
    {
        id: '4',
        prop: 'Innovacion',
        name: 'Innovación',
        description: '¿El proyecto presenta una solución novedosa, creativa o diferenciadora frente a soluciones existentes?',
        score: 5,
        justification: '',
    },
    {
        id: '5',
        prop: 'Documentacion',
        name: 'Documentación',
        description: '¿El informe/documentación entregada es claro, completo y profesional? ¿Explica bien el diseño y la arquitectura?',
        score: 5,
        justification: '',
    },
];

const getScoreGradientColor = (score: number): string => {
    if (score >= 9) return '#10B981'; // Green (9-10)
    if (score >= 5) return '#F59E0B'; // Amber/Yellow (5-8)
    return '#EF4444'; // Red (1-4)
};

const isExtremeScore = (score: number): boolean => {
    return score <= 4 || score >= 9;
};

const CriterionCard = ({ criterion, updateScore, updateJustification }: { criterion: Criterion, updateScore: (id: string, s: number) => void, updateJustification: (id: string, t: string) => void }) => {
    const scoreColor = getScoreGradientColor(criterion.score);
    const isExtreme = isExtremeScore(criterion.score);
    const needsJustification = isExtreme && !criterion.justification.trim();

    const warningAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (needsJustification) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(warningAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
                    Animated.timing(warningAnim, { toValue: 0, duration: 600, useNativeDriver: false })
                ])
            ).start();
        } else {
            warningAnim.stopAnimation();
            warningAnim.setValue(0);
        }
    }, [needsJustification]);

    const animatedBorderColor = warningAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['#E2E8F0', '#EF4444']
    });

    const animatedBgColor = warningAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['#FFFFFF', '#FEF2F2'] // Soft red background on warning
    });

    return (
        <View style={styles.criterionCard}>
            <View style={styles.criterionHeader}>
                <Text style={styles.criterionName}>{criterion.name}</Text>
                <View style={[styles.scoreBadge, { backgroundColor: scoreColor }]}>
                    <Text style={styles.scoreBadgeText}>{criterion.score}</Text>
                </View>
            </View>

            <Text style={styles.criterionDescription}>{criterion.description}</Text>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scoreSelectorContainer}
                bounces={true}
            >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((scoreValue) => {
                    const btnColor = getScoreGradientColor(scoreValue);
                    const isSelected = criterion.score === scoreValue;
                    return (
                        <TouchableOpacity
                            key={scoreValue}
                            activeOpacity={0.6}
                            style={[
                                styles.scoreButtonCircular,
                                isSelected ? { backgroundColor: btnColor, borderColor: btnColor } : { borderColor: '#E2E8F0', backgroundColor: '#FFF' }
                            ]}
                            onPress={() => updateScore(criterion.id, scoreValue)}
                        >
                            <Text style={[
                                styles.scoreButtonTextCircular,
                                isSelected ? { color: '#FFF' } : { color: colors.textSecondary }
                            ]}>
                                {scoreValue}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <View style={styles.justificationSection}>
                <Text style={styles.justificationLabel}>
                    Justificación {isExtreme ? '*' : '(Opcional)'}
                </Text>

                <Animated.View style={[
                    styles.justificationInputContainer,
                    {
                        borderColor: animatedBorderColor,
                        backgroundColor: animatedBgColor,
                        borderWidth: 1.5
                    }
                ]}>
                    <TextInput
                        style={styles.justificationInput}
                        placeholder={isExtreme
                            ? '¡Obligatorio! Explica el motivo de esta calificación...'
                            : 'Agregar comentarios constructivos...'
                        }
                        placeholderTextColor={colors.placeholder}
                        value={criterion.justification}
                        onChangeText={(text) => updateJustification(criterion.id, text)}
                        multiline
                        numberOfLines={3}
                        textAlignVertical="top"
                    />
                </Animated.View>
                {needsJustification && (
                    <Animated.View style={{ opacity: warningAnim }}>
                        <View style={styles.warningContainer}>
                            <Text style={styles.warningIcon}>⚠️</Text>
                            <Text style={styles.warningText}>
                                Justificación obligatoria (puntuación extrema: {criterion.score})
                            </Text>
                        </View>
                    </Animated.View>
                )}
            </View>
        </View>
    );
};


export const EvaluacionScreen: React.FC<EvaluacionScreenProps> = ({ navigation, route }) => {
    const { projectId, user } = route.params;
    const [criteria, setCriteria] = useState<Criterion[]>(initialCriteria);
    const [project, setProject] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [openingUrl, setOpeningUrl] = useState<string | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const openingRef = useRef(false);

    useEffect(() => {
        const fetchProject = async () => {
            try {
                const data = await projectsService.getById(projectId);
                setProject(data);
            } catch (error) {
                console.error('Error fetching project:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchProject();
    }, [projectId]);

    const handleOpenUrl = (url: string) => {
        if (openingRef.current) return;
        openingRef.current = true;

        try {
            let finalUrl = url;
            if (url.toLowerCase().endsWith('.pdf')) {
                finalUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
            }

            setOpeningUrl(finalUrl);
            setModalVisible(true);
        } catch (error) {
            console.error('Error opening URL:', error);
            Alert.alert('Error', 'Hubo un problema al intentar abrir el archivo.');
        } finally {
            openingRef.current = false;
        }
    };

    const updateScore = (id: string, score: number) => {
        setCriteria(prev =>
            prev.map(c => (c.id === id ? { ...c, score } : c))
        );
    };

    const updateJustification = (id: string, justification: string) => {
        setCriteria(prev =>
            prev.map(c => (c.id === id ? { ...c, justification } : c))
        );
    };

    const isYouTube = (url: string) => url.includes('youtube.com') || url.includes('youtu.be');

    /** Check if URL points directly to a playable video file (MP4/MOV/WebM) */
    const isDirectVideoFile = (url: string): boolean => {
        const lower = url.toLowerCase();
        // Direct video file extensions
        if (lower.match(/\.(mp4|mov|webm|m4v)(\?|$)/)) return true;
        // Our own API download endpoint serves direct video streams
        if (lower.includes('/api/proyectos/download/')) return true;
        // Cloudinary video URLs (res.cloudinary.com/*/video/*)
        if (lower.includes('res.cloudinary.com') && lower.includes('/video/')) return true;
        return false;
    };

    /** Convert external video URLs to embeddable format for WebView */
    const getEmbeddableUrl = (url: string): string => {
        // Google Drive: /file/d/FILE_ID/view → /file/d/FILE_ID/preview
        if (url.includes('drive.google.com')) {
            // Extract file ID from various Drive URL formats
            const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
            if (match) {
                return `https://drive.google.com/file/d/${match[1]}/preview`;
            }
            // Open format: ?id=FILE_ID
            const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
            if (idMatch) {
                return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
            }
        }
        // YouTube: watch?v=ID → embed/ID
        if (url.includes('youtube.com') && url.includes('watch?v=')) {
            return url.replace('watch?v=', 'embed/');
        }
        if (url.includes('youtu.be/')) {
            const id = url.split('youtu.be/')[1]?.split(/[?#]/)[0];
            if (id) return `https://www.youtube.com/embed/${id}`;
        }
        // Vimeo: vimeo.com/ID → player.vimeo.com/video/ID
        if (url.includes('vimeo.com') && !url.includes('player.vimeo.com')) {
            const match = url.match(/vimeo\.com\/(\d+)/);
            if (match) {
                return `https://player.vimeo.com/video/${match[1]}`;
            }
        }
        // Fallback: return as-is
        return url;
    };

    const handleFinish = async () => {
        const invalidCriteria = criteria.filter(
            c => isExtremeScore(c.score) && !c.justification.trim()
        );

        if (invalidCriteria.length > 0) {
            Alert.alert('Atención', 'Por favor agrega justificación para las notas extremas.');
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                ProyectoId: projectId,
                EvaluadorId: user.id,
                CalidadCodigoPuntaje: criteria.find(c => c.prop === 'CalidadCodigo')?.score || 0,
                CalidadCodigoJustificacion: criteria.find(c => c.prop === 'CalidadCodigo')?.justification || '',
                FuncionalidadPuntaje: criteria.find(c => c.prop === 'Funcionalidad')?.score || 0,
                FuncionalidadJustificacion: criteria.find(c => c.prop === 'Funcionalidad')?.justification || '',
                UxUiPuntaje: criteria.find(c => c.prop === 'UxUi')?.score || 0,
                UxUiJustificacion: criteria.find(c => c.prop === 'UxUi')?.justification || '',
                InnovacionPuntaje: criteria.find(c => c.prop === 'Innovacion')?.score || 0,
                InnovacionJustificacion: criteria.find(c => c.prop === 'Innovacion')?.justification || '',
                DocumentacionPuntaje: criteria.find(c => c.prop === 'Documentacion')?.score || 0,
                DocumentacionJustificacion: criteria.find(c => c.prop === 'Documentacion')?.justification || '',
            };

            await evaluationsService.submit(payload);

            Alert.alert(
                'Éxito',
                'Evaluación enviada correctamente',
                [{ text: 'OK', onPress: () => navigation.replace('DashboardEvaluador', { user: user }) }]
            );

        } catch (error) {
            console.error('Error submitting evaluation:', error);
            Alert.alert('Error', 'No se pudo enviar la evaluación');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Text style={styles.backIcon}>←</Text>
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        Calificando: {loading ? '...' : (project?.nombre || 'Proyecto')}
                    </Text>
                </View>
            </View>

            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Video En Grande Section */}
                {project && project.videoUrl && (
                    <View style={styles.videoEnGrandeSection}>
                        <Text style={styles.videoEnGrandeTitle}>Video Demostrativo</Text>
                        <View style={styles.largeVideoContainer}>
                            {isDirectVideoFile(project.videoUrl) ? (
                                <Video
                                    source={{ uri: project.videoUrl }}
                                    style={styles.largeVideoPlayer}
                                    useNativeControls
                                    resizeMode={ResizeMode.CONTAIN}
                                />
                            ) : (
                                <WebView
                                    source={{ uri: getEmbeddableUrl(project.videoUrl) }}
                                    style={styles.largeVideoPlayer}
                                    javaScriptEnabled={true}
                                    domStorageEnabled={true}
                                    allowsFullscreenVideo={true}
                                    allowsInlineMediaPlayback={true}
                                />
                            )}
                        </View>
                    </View>
                )}
                {/* Project Context Summary */}
                {project && (
                    <View style={styles.summaryCard}>
                        {project.logoUrl && (
                            <Image 
                                source={{ uri: project.logoUrl }} 
                                style={styles.summaryLogo} 
                                resizeMode="contain" 
                            />
                        )}
                        <Text style={styles.summaryTitle} numberOfLines={2}>{project.nombre}</Text>
                        {project.categoria && (
                            <View style={styles.categoryBadge}>
                                <Text style={styles.categoryBadgeText}>{project.categoria}</Text>
                            </View>
                        )}
                        <Text style={styles.summaryDesc}>{project.descripcion}</Text>
                        
                        {(() => {
                            const teamData = project.equipo || project.Equipo;
                            let teamList: string[] = [];
                            if (Array.isArray(teamData)) {
                                teamList = teamData.filter(x => x && x.trim() !== '');
                            } else if (typeof teamData === 'string') {
                                teamList = teamData.split(',').filter(x => x && x.trim() !== '');
                            }
                            
                            if (teamList.length > 0) {
                                return (
                                    <View style={styles.summaryTeam}>
                                        <Text style={styles.summaryTeamLabel}>Equipo ({teamList.length}):</Text>
                                        <View style={styles.summaryTeamChips}>
                                            {teamList.map((member: string, index: number) => (
                                                <View key={index} style={styles.summaryChip}>
                                                    <Text style={styles.summaryChipText}>👤 {member.trim()}</Text>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                );
                            } else {
                                return (
                                    <View style={styles.summaryTeam}>
                                        <Text style={styles.summaryTeamLabel}>Equipo:</Text>
                                        <Text style={styles.summaryDesc}>Desarrollador Individual</Text>
                                    </View>
                                );
                            }
                        })()}
                    </View>
                )}

                {/* Evidence Quick Access Header */}
                {project && project.informeUrl && (
                    <View style={styles.quickAccessSection}>
                        <Text style={styles.quickAccessTitle}>Archivos Adjuntos (Quick Access)</Text>
                        <View style={styles.quickAccessRow}>
                            <TouchableOpacity
                                style={[styles.quickAccessCard, openingUrl === project.informeUrl && styles.disabledCard]}
                                onPress={() => handleOpenUrl(project.informeUrl)}
                                disabled={openingUrl === project.informeUrl}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.qaIconContainer, { backgroundColor: '#E0E7FF' }]}>
                                    <Text style={styles.qaIcon}>📄</Text>
                                </View>
                                <View style={styles.qaInfo}>
                                    <Text style={styles.qaTextName} numberOfLines={1} ellipsizeMode="tail">Informe .PDF</Text>
                                    <Text style={styles.qaTextAction} numberOfLines={1}>Hacer clic para ver</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                <View style={styles.rubricHeader}>
                    <Text style={styles.rubricTitle}>Criterios de Evaluación</Text>
                    <Text style={styles.rubricSubtitle}>Del 1 al 10 en cada categoría</Text>
                </View>

                {/* Live Average Bar */}
                {(() => {
                    const avg = criteria.reduce((sum, c) => sum + c.score, 0) / criteria.length;
                    const pct = (avg / 10) * 100;
                    const barColor = avg >= 9 ? '#10B981' : avg >= 5 ? '#F59E0B' : '#EF4444';
                    return (
                        <View style={styles.avgBarContainer}>
                            <View style={styles.avgBarHeader}>
                                <Text style={styles.avgBarLabel}>Promedio en Tiempo Real</Text>
                                <Text style={[styles.avgBarScore, { color: barColor }]}>{avg.toFixed(1)} / 10</Text>
                            </View>
                            <View style={styles.avgBarTrack}>
                                <View style={[styles.avgBarFill, { width: `${pct}%` as any, backgroundColor: barColor }]} />
                            </View>
                        </View>
                    );
                })()}

                {criteria.map((criterion) => (
                    <CriterionCard
                        key={criterion.id}
                        criterion={criterion}
                        updateScore={updateScore}
                        updateJustification={updateJustification}
                    />
                ))}

                <Button
                    title={submitting ? "Procesando..." : "Enviar Evaluación"}
                    onPress={handleFinish}
                    size="lg"
                    style={styles.finishButton}
                    disabled={submitting || loading}
                />
            </ScrollView>

            <Modal
                animationType="slide"
                transparent={false}
                visible={modalVisible}
                onRequestClose={() => {
                    setModalVisible(false);
                    setOpeningUrl(null);
                }}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
                    <View style={styles.modalHeader}>
                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => {
                                setModalVisible(false);
                                setOpeningUrl(null);
                            }}
                        >
                            <Text style={styles.closeButtonText}>Cerrar Visor</Text>
                        </TouchableOpacity>
                        <Text style={styles.modalTitle} numberOfLines={1}>
                            Archivo Adjunto
                        </Text>
                        <View style={{ width: 80 }} />
                    </View>
                    {openingUrl && (
                        <WebView
                            source={{ uri: openingUrl }}
                            style={{ flex: 1 }}
                            startInLoadingState={true}
                            renderLoading={() => (
                                <ActivityIndicator
                                    color={colors.primary}
                                    size="large"
                                    style={styles.webViewLoader}
                                />
                            )}
                        />
                    )}
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA', // Clean Drive-like background
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        backgroundColor: colors.white,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        ...shadows.sm,
        elevation: 2,
    },
    backButton: {
        padding: spacing.xs,
        marginRight: spacing.sm,
    },
    backIcon: {
        fontSize: 24,
        color: colors.textPrimary,
    },
    headerTitleContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: fontSize.md,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: spacing.xxl * 2,
    },
    // Project Summary Card
    summaryCard: {
        backgroundColor: colors.white,
        borderRadius: 16,
        padding: spacing.lg,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        ...shadows.sm,
    },
    summaryLogo: {
        width: '100%',
        height: 100,
        borderRadius: 8,
        backgroundColor: '#F8FAFC',
        marginBottom: spacing.md,
    },
    summaryTitle: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    categoryBadge: {
        alignSelf: 'flex-start',
        backgroundColor: '#EEF2FF',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        marginBottom: spacing.sm,
    },
    categoryBadgeText: {
        color: '#4F46E5',
        fontSize: 12,
        fontWeight: 'bold',
    },
    summaryDesc: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
        marginBottom: spacing.md,
    },
    summaryTeam: {
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        paddingTop: spacing.sm,
    },
    summaryTeamLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    summaryTeamChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    summaryChip: {
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    summaryChipText: {
        fontSize: 12,
        color: colors.textSecondary,
    },
    quickAccessSection: {
        marginBottom: spacing.xl,
    },
    quickAccessTitle: {
        fontSize: fontSize.sm,
        fontWeight: '700',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: spacing.md,
    },
    quickAccessRow: {
        flexDirection: 'row',
        gap: spacing.sm, // Smaller gap
        justifyContent: 'center',
    },
    quickAccessCard: {
        flex: 1,
        maxWidth: '49%', // For safety symmetry
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.white,
        padding: spacing.sm,
        paddingRight: spacing.xs,
        borderRadius: 12, // Square-ish like original drive access
        borderWidth: 1,
        borderColor: '#E2E8F0',
        ...shadows.sm,
        elevation: 2,
    },
    disabledCard: {
        opacity: 0.6,
    },
    qaIconContainer: {
        width: 36, // Scaled down to let text breathe
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.xs,
    },
    qaIcon: {
        fontSize: 18,
    },
    qaInfo: {
        flex: 1,
        justifyContent: 'center',
        overflow: 'hidden',
    },
    qaTextName: {
        fontSize: 13, // Force slightly smaller
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    qaTextAction: {
        fontSize: 10,
        color: colors.textSecondary,
        marginTop: 1,
    },
    rubricHeader: {
        marginBottom: spacing.lg,
    },
    videoEnGrandeSection: {
        marginBottom: spacing.xl,
    },
    videoEnGrandeTitle: {
        fontSize: fontSize.sm,
        fontWeight: '700',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: spacing.md,
    },
    largeVideoContainer: {
        width: '100%',
        aspectRatio: 16 / 9,
        backgroundColor: '#000',
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    largeVideoPlayer: {
        width: '100%',
        height: '100%',
    },
    rubricTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    rubricSubtitle: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginTop: 4,
    },
    criterionCard: {
        backgroundColor: colors.white,
        borderRadius: 16,
        padding: spacing.lg,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        ...shadows.md,
        elevation: 3,
    },
    criterionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    criterionName: {
        fontSize: fontSize.lg,
        fontWeight: 'bold',
        color: colors.textPrimary,
        flex: 1,
        marginRight: spacing.sm,
    },
    scoreBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreBadgeText: {
        fontSize: fontSize.md,
        fontWeight: 'bold',
        color: colors.white,
    },
    criterionDescription: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.lg,
        lineHeight: 20,
    },
    scoreSelectorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8, // Separation without breaking layout
        paddingVertical: 4,
        paddingHorizontal: 4,
    },
    scoreButtonCircular: {
        width: 38, // Optimized for 5+ rows or scrolls
        height: 38,
        borderRadius: 19,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreButtonTextCircular: {
        fontSize: 15,
        fontWeight: 'bold',
    },
    justificationSection: {
        marginTop: spacing.md,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    justificationLabel: {
        fontSize: fontSize.sm,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    justificationInputContainer: {
        borderRadius: 12,
        overflow: 'hidden',
    },
    justificationInput: {
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.md, // Correct padding internal bounds
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        minHeight: 100, // Mejor área táctil para escribir
        textAlignVertical: 'top', // Android behavior fix
    },
    warningContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: spacing.sm,
        backgroundColor: '#FEF2F2',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    warningIcon: {
        fontSize: 14,
        marginRight: 6,
    },
    warningText: {
        fontSize: 12,
        color: '#EF4444',
        fontWeight: '600',
    },
    finishButton: {
        marginTop: spacing.md,
        borderRadius: 16,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        backgroundColor: colors.white,
    },
    closeButton: {
        width: 80, // Extended hit area
    },
    closeButtonText: {
        color: colors.primary,
        fontSize: fontSize.md,
        fontWeight: 'bold',
    },
    modalTitle: {
        color: colors.textPrimary,
        fontSize: fontSize.md,
        fontWeight: 'bold',
        flex: 1,
        textAlign: 'center',
    },
    webViewLoader: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        marginLeft: -18,
        marginTop: -18,
    },
    // ── Live Average Bar ──────────────────────────────
    avgBarContainer: {
        backgroundColor: colors.white,
        borderRadius: 14,
        padding: spacing.md,
        marginBottom: spacing.lg,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        ...shadows.sm,
        elevation: 2,
    },
    avgBarHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    avgBarLabel: {
        fontSize: fontSize.sm,
        fontWeight: '700',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    avgBarScore: {
        fontSize: 22,
        fontWeight: 'bold',
    },
    avgBarTrack: {
        height: 10,
        backgroundColor: '#F1F5F9',
        borderRadius: 5,
        overflow: 'hidden',
    },
    avgBarFill: {
        height: 10,
        borderRadius: 5,
    },
});

export default EvaluacionScreen;
