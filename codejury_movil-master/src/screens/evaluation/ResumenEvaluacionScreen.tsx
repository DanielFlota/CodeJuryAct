import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polygon, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';
import { Button } from '../../components/common';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../types';
import { evaluationsService, projectsService } from '../../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ResumenEvaluacionScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'ResumenEvaluacion'>;
    route: RouteProp<RootStackParamList, 'ResumenEvaluacion'>;
};

// Removed mock results. We will create a local interface based on the structure needed.
interface CriterionResult {
    name: string;
    shortName: string;
    score: number;
    maxScore: number;
    justification?: string;
}

// Radar chart component
const CHART_SIZE = SCREEN_WIDTH - spacing.lg * 4;
const CHART_CENTER = CHART_SIZE / 2;
const CHART_RADIUS = CHART_SIZE / 2 - 30;

const RadarChart: React.FC<{ data: CriterionResult[] }> = ({ data }) => {
    const numAxes = data.length || 1; // prevent divided by zero
    const angleStep = (2 * Math.PI) / numAxes;

    const getPoint = (index: number, value: number, maxValue: number) => {
        const angle = index * angleStep - Math.PI / 2;
        const radius = (value / maxValue) * CHART_RADIUS;
        return {
            x: CHART_CENTER + radius * Math.cos(angle),
            y: CHART_CENTER + radius * Math.sin(angle),
        };
    };

    // Grid lines
    const gridLevels = [0.2, 0.4, 0.6, 0.8, 1.0];

    const gridPolygons = gridLevels.map((level) => {
        const points = data.map((_, i) => {
            const angle = i * angleStep - Math.PI / 2;
            const radius = level * CHART_RADIUS;
            return `${CHART_CENTER + radius * Math.cos(angle)},${CHART_CENTER + radius * Math.sin(angle)}`;
        }).join(' ');
        return points;
    });

    // Data polygon
    const dataPoints = data.map((item, i) => {
        const point = getPoint(i, item.score, item.maxScore);
        return `${point.x},${point.y}`;
    }).join(' ');

    // Axis labels
    const labelPoints = data.map((item, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const labelRadius = CHART_RADIUS + 20;
        return {
            x: CHART_CENTER + labelRadius * Math.cos(angle),
            y: CHART_CENTER + labelRadius * Math.sin(angle),
            label: item.shortName,
            score: item.score,
        };
    });

    return (
        <Svg width={CHART_SIZE} height={CHART_SIZE}>
            {/* Grid polygons */}
            {gridPolygons.map((points, i) => (
                <Polygon
                    key={`grid-${i}`}
                    points={points}
                    fill="none"
                    stroke={colors.inputBorder}
                    strokeWidth={1}
                    opacity={0.5}
                />
            ))}

            {/* Axis lines */}
            {data.map((_, i) => {
                const angle = i * angleStep - Math.PI / 2;
                const endX = CHART_CENTER + CHART_RADIUS * Math.cos(angle);
                const endY = CHART_CENTER + CHART_RADIUS * Math.sin(angle);
                return (
                    <Line
                        key={`axis-${i}`}
                        x1={CHART_CENTER}
                        y1={CHART_CENTER}
                        x2={endX}
                        y2={endY}
                        stroke={colors.inputBorder}
                        strokeWidth={1}
                        opacity={0.5}
                    />
                );
            })}

            {/* Data polygon */}
            <Polygon
                points={dataPoints}
                fill={colors.primary}
                fillOpacity={0.2}
                stroke={colors.primary}
                strokeWidth={2}
            />

            {/* Data points */}
            {data.map((item, i) => {
                const point = getPoint(i, item.score, item.maxScore);
                return (
                    <Circle
                        key={`point-${i}`}
                        cx={point.x}
                        cy={point.y}
                        r={4}
                        fill={colors.primary}
                    />
                );
            })}

            {/* Labels */}
            {labelPoints.map((point, i) => (
                <G key={`label-${i}`}>
                    <SvgText
                        x={point.x}
                        y={point.y - 6}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight="600"
                        fill={colors.textPrimary}
                    >
                        {point.label}
                    </SvgText>
                    <SvgText
                        x={point.x}
                        y={point.y + 8}
                        textAnchor="middle"
                        fontSize={10}
                        fill={colors.primary}
                    >
                        {point.score}
                    </SvgText>
                </G>
            ))}
        </Svg>
    );
};

const getScoreColor = (score: number): string => {
    if (score >= 9) return colors.completed;
    if (score >= 7) return colors.primary;
    if (score >= 5) return colors.pending;
    return colors.error;
};

export const ResumenEvaluacionScreen: React.FC<ResumenEvaluacionScreenProps> = ({ navigation, route }) => {
    const { evaluationId, user } = route.params;

    const [loading, setLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [evaluation, setEvaluation] = useState<any>(null);

    useEffect(() => {
        const fetchDatos = async () => {
            try {
                // evaluationId es en realidad el projectId (ver Dashboard screens)
                const projData = await projectsService.getById(evaluationId);
                setProject(projData);

                if (user) {
                    // Vista del EVALUADOR: busca su evaluación específica
                    const userEvals = await evaluationsService.getByEvaluadorId(user.id);
                    const specificEval = userEvals.find((e: any) => e.proyectoId === evaluationId);
                    if (specificEval) setEvaluation(specificEval);
                } else {
                    // ✅ Vista del EVALUADO: busca TODAS las evaluaciones del proyecto
                    const proyectoEvals = await evaluationsService.getByProyectoId(evaluationId);
                    if (proyectoEvals && proyectoEvals.length > 0) {
                        if (proyectoEvals.length === 1) {
                            setEvaluation(proyectoEvals[0]);
                        } else {
                            // Promedio de todas las evaluaciones
                            const avgCod  = proyectoEvals.reduce((s: number, e: any) => s + (e.calidadCodigo?.puntaje || 0), 0) / proyectoEvals.length;
                            const avgFunc = proyectoEvals.reduce((s: number, e: any) => s + (e.funcionalidad?.puntaje  || 0), 0) / proyectoEvals.length;
                            const avgUx   = proyectoEvals.reduce((s: number, e: any) => s + (e.uxUi?.puntaje          || 0), 0) / proyectoEvals.length;
                            setEvaluation({
                                ...proyectoEvals[0],
                                calidadCodigo: { puntaje: avgCod,  justificacion: proyectoEvals.map((e: any) => e.calidadCodigo?.justificacion).filter(Boolean).join('\n---\n') },
                                funcionalidad:  { puntaje: avgFunc, justificacion: proyectoEvals.map((e: any) => e.funcionalidad?.justificacion).filter(Boolean).join('\n---\n') },
                                uxUi:           { puntaje: avgUx,   justificacion: proyectoEvals.map((e: any) => e.uxUi?.justificacion).filter(Boolean).join('\n---\n') },
                            });
                        }
                    }
                }
            } catch (error) {
                console.error("Error obteniendo datos del proyecto", error);
                Alert.alert("Error", "No se pudo cargar la información de la evaluación.");
            } finally {
                setLoading(false);
            }
        };

        fetchDatos();
    }, [evaluationId, user]);

    const handleGoBack = () => {
        navigation.popToTop();
    };

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ marginTop: spacing.md, color: colors.textSecondary }}>Cargando evaluación...</Text>
            </SafeAreaView>
        );
    }

    const resultados = project?.evaluacionResultados;
    let fallbackScore = project?.calificacionFinal || 0;

    // Use specific evaluation if we found it, otherwise fallback to project averages
    const scoreCalidadCodigo = evaluation?.calidadCodigo?.puntaje || resultados?.calidadCodigoPromedio || 0;
    const scoreFuncionalidad = evaluation?.funcionalidad?.puntaje || resultados?.funcionalidadPromedio || 0;
    const scoreUxUi = evaluation?.uxUi?.puntaje || resultados?.uxUiPromedio || 0;

    let finalScore = evaluation ? ((scoreCalidadCodigo + scoreFuncionalidad + scoreUxUi) / 3) : fallbackScore;
    if (finalScore === 0 && fallbackScore > 0) finalScore = fallbackScore; // Keep project's fallback if local is 0

    const criteriaData: CriterionResult[] = [
        {
            name: 'Calidad Código', shortName: 'COD',
            score: parseFloat(scoreCalidadCodigo.toFixed(1)), maxScore: 10,
            justification: evaluation?.calidadCodigo?.justificacion
        },
        {
            name: 'Funcionalidad', shortName: 'FUN',
            score: parseFloat(scoreFuncionalidad.toFixed(1)), maxScore: 10,
            justification: evaluation?.funcionalidad?.justificacion
        },
        {
            name: 'UX/UI', shortName: 'UX/UI',
            score: parseFloat(scoreUxUi.toFixed(1)), maxScore: 10,
            justification: evaluation?.uxUi?.justificacion
        },
    ];

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Text style={styles.backIcon}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Resumen de Evaluación</Text>
                <View style={styles.syncBadge}>
                    <Text style={styles.syncIcon}>✓</Text>
                </View>
            </View>

            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Student & Project */}
                <View style={styles.studentCard}>
                    <View style={styles.studentAvatar}>
                        <Text style={styles.avatarEmoji}>👨‍💻</Text>
                    </View>
                    <View style={styles.studentInfo}>
                        <Text style={styles.studentName}>Autor (ID: {project?.autorId?.slice(-4) || 'N/A'})</Text>
                        <Text style={styles.projectName}>{project?.nombre || 'Proyecto Desconocido'}</Text>
                    </View>
                </View>

                {/* Final Score */}
                <View style={styles.scoreCard}>
                    <Text style={styles.scoreLabel}>CALIFICACIÓN FINAL</Text>
                    <View style={styles.scoreCircle}>
                        <Text style={[styles.scoreValue, { color: getScoreColor(finalScore) }]}>
                            {finalScore.toFixed(1)}
                        </Text>
                        <Text style={styles.scoreMax}>/ 10</Text>
                    </View>
                    <View style={styles.scoreBar}>
                        <View style={[styles.scoreBarFill, {
                            width: `${finalScore * 10}%`,
                            backgroundColor: getScoreColor(finalScore),
                        }]} />
                    </View>
                </View>

                {/* Radar Chart */}
                <View style={styles.chartCard}>
                    <Text style={styles.chartTitle}>Perfil de Evaluación</Text>
                    <View style={styles.chartContainer}>
                        <RadarChart data={criteriaData} />
                    </View>
                </View>

                {/* Criteria Breakdown */}
                <View style={styles.breakdownCard}>
                    <Text style={styles.breakdownTitle}>Desglose por Criterio</Text>
                    {criteriaData.map((criterion, index) => (
                        <View key={index} style={styles.criterionRow}>
                            <View style={styles.criterionInfo}>
                                <Text style={styles.criterionName}>{criterion.name}</Text>
                                <Text style={[styles.criterionScore, { color: getScoreColor(criterion.score) }]}>
                                    {criterion.score}/{criterion.maxScore}
                                </Text>
                            </View>
                            <View style={styles.criterionBar}>
                                <View style={[styles.criterionBarFill, {
                                    width: `${(criterion.score / criterion.maxScore) * 100}%`,
                                    backgroundColor: getScoreColor(criterion.score),
                                }]} />
                            </View>
                            {criterion.justification && (
                                <View style={styles.commentContainer}>
                                    <Text style={styles.commentTitle}>Comentarios del Evaluador:</Text>
                                    <Text style={styles.commentText}>{criterion.justification}</Text>
                                </View>
                            )}
                        </View>
                    ))}
                </View>

                {/* Meta Info */}
                <View style={styles.metaCard}>
                    <View style={styles.metaRow}>
                        <Text style={styles.metaLabel}>Total de Evaluaciones</Text>
                        <Text style={styles.metaValue}>{resultados?.totalEvaluaciones || 0}</Text>
                    </View>
                    <View style={styles.metaSeparator} />
                    <View style={styles.metaRow}>
                        <Text style={styles.metaLabel}>Estado del Proyecto</Text>
                        <View style={styles.syncStatusBadge}>
                            <Text style={styles.syncStatusIcon}>✅</Text>
                            <Text style={styles.syncStatusText}>{project?.estado?.toUpperCase() || 'DESCONOCIDO'}</Text>
                        </View>
                    </View>
                </View>

                {/* Actions */}
                <Button
                    title="Volver al Dashboard"
                    onPress={handleGoBack}
                    size="lg"
                    style={styles.backToDashboard}
                />
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.inputBorder,
    },
    backButton: {
        padding: spacing.xs,
    },
    backIcon: {
        fontSize: 24,
        color: colors.textPrimary,
    },
    headerTitle: {
        flex: 1,
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginLeft: spacing.sm,
    },
    syncBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.completedBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    syncIcon: {
        fontSize: 16,
        color: colors.completed,
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: spacing.xxl * 2,
    },
    studentCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    studentAvatar: {
        width: 56,
        height: 56,
        borderRadius: borderRadius.md,
        backgroundColor: colors.inProgressBg,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    avatarEmoji: {
        fontSize: 28,
    },
    studentInfo: {
        flex: 1,
    },
    studentName: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    projectName: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginTop: spacing.xs,
    },
    scoreCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.lg,
        marginBottom: spacing.md,
        alignItems: 'center',
        ...shadows.md,
    },
    scoreLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        fontWeight: fontWeight.medium,
        marginBottom: spacing.md,
    },
    scoreCircle: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: spacing.md,
    },
    scoreValue: {
        fontSize: 56,
        fontWeight: fontWeight.bold,
    },
    scoreMax: {
        fontSize: fontSize.xl,
        color: colors.textSecondary,
        marginLeft: spacing.xs,
    },
    scoreBar: {
        width: '100%',
        height: 8,
        backgroundColor: colors.inputBorder,
        borderRadius: 4,
    },
    scoreBarFill: {
        height: 8,
        borderRadius: 4,
    },
    chartCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
        marginBottom: spacing.md,
        alignItems: 'center',
        ...shadows.md,
    },
    chartTitle: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
        alignSelf: 'flex-start',
    },
    chartContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    breakdownCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
        marginBottom: spacing.md,
        ...shadows.md,
    },
    breakdownTitle: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    criterionRow: {
        marginBottom: spacing.md,
    },
    criterionInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing.xs,
    },
    criterionName: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        fontWeight: fontWeight.medium,
    },
    criterionScore: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
    },
    criterionBar: {
        height: 6,
        backgroundColor: colors.inputBorder,
        borderRadius: 3,
    },
    criterionBarFill: {
        height: 6,
        borderRadius: 3,
    },
    commentContainer: {
        marginTop: spacing.sm,
        padding: spacing.sm,
        backgroundColor: colors.background,
        borderRadius: borderRadius.md,
        borderWidth: 1,
        borderColor: colors.inputBorder,
    },
    commentTitle: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.textSecondary,
        marginBottom: 2,
    },
    commentText: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        fontStyle: 'italic',
        lineHeight: 20,
    },
    metaCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
        marginBottom: spacing.lg,
        ...shadows.sm,
    },
    metaRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    metaLabel: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    metaValue: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        fontWeight: fontWeight.medium,
    },
    metaSeparator: {
        height: 1,
        backgroundColor: colors.inputBorder,
        marginVertical: spacing.sm,
    },
    syncStatusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    syncStatusIcon: {
        fontSize: 14,
        marginRight: spacing.xs,
    },
    syncStatusText: {
        fontSize: fontSize.sm,
        color: colors.completed,
        fontWeight: fontWeight.medium,
    },
    backToDashboard: {
        marginTop: spacing.sm,
    },
});

export default ResumenEvaluacionScreen;
