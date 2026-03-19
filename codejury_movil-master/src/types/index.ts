// User types
export type UserRole = 'Evaluador' | 'Evaluado' | 'administrador';

export interface User {
    id: string;
    nombre: string;
    correo: string;
    password?: string;
    // Evaluado specific
    especialidad?: string;
    // Administrador/Evaluador specific
    departamento?: string;
}

export interface LoginResponse {
    role: UserRole;
    user: User;
}

// Project types
export type ProjectStatus = 'entregado' | 'en_revision' | 'calificado' | 'pendiente' | 'en_progreso' | 'completado';

export interface TeamMember {
    id: string;
    name: string;
    avatar?: string;
}

export interface Evidence {
    id: string;
    type: 'document' | 'image' | 'video' | 'link';
    name: string;
    url?: string;
    size?: string;
    isOfflineAvailable?: boolean;
}

export interface Project {
    id: string;
    name: string;
    description: string;
    team: TeamMember[];
    avatar?: string;
    status: ProjectStatus;
    progress: number;
    lastUpdated: string;
    evidences: Evidence[];
    finalScore?: number;
    videoUrl?: string;
    informeUrl?: string;
    repositorioUrl?: string;
    categoria?: string;
    videoPreviewUrl?: string;
    logoUrl?: string;
}

// Evaluation types
export interface RubricCriterion {
    id: string;
    name: string;
    description: string;
    score: number;
    justification: string;
    isJustificationRequired: boolean;
}

export interface RubricDimension {
    id: string;
    name: string;
    criteria: RubricCriterion[];
}

export interface Evaluation {
    id: string;
    projectId: string;
    evaluatorId: string;
    status: 'draft' | 'pending_sync' | 'synced';
    dimensions: RubricDimension[];
    finalScore: number;
    createdAt: string;
    syncedAt?: string;
}

// Navigation types
export type RootStackParamList = {
    // Auth
    Welcome: undefined;
    Login: undefined;
    Register: undefined;
    // Evaluador screens
    DashboardEvaluador: { user: User };
    Evaluacion: { projectId: string; user: User };
    RevisionArchivos: { projectId: string; evidenceIndex: number };
    ResumenEvaluacion: { evaluationId: string; user?: User };
    // Evaluado screens
    DashboardEvaluado: { user: User };
    CargaDocumentos: { projectId: string; userId?: string };
    ConfirmacionCarga: { filesCount: number; totalSize: string };
    ProjectDetails: { projectId: string };
    // Admin screens
    DashboardAdmin: undefined;
};
