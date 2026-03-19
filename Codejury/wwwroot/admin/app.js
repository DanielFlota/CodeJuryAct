/* ═══════════════════════════════════════════
   CodeJury Admin Panel — App Logic
   ═══════════════════════════════════════════ */

// ── Configuration ──
const API_BASE = '/api';
const AUTO_REFRESH_INTERVAL_MS = 30000; // 30 segundos

// ── State ──
let allProjects = [];
let currentFilter = 'all';
let searchQuery = '';
let rejectingProjectId = null;
let deletingProjectId = null;
let autoRefreshTimer = null;

// ── DOM Elements ──
const elements = {
    projectsGrid: document.getElementById('projects-grid'),
    emptyState: document.getElementById('empty-state'),
    loadingState: document.getElementById('loading-state'),
    searchInput: document.getElementById('search-input'),
    refreshBtn: document.getElementById('refresh-btn'),
    sectionTitle: document.getElementById('section-title'),
    menuToggle: document.getElementById('menu-toggle'),
    sidebar: document.getElementById('sidebar'),

    // Stats
    statTotal: document.getElementById('stat-total'),
    statPending: document.getElementById('stat-pending'),
    statApproved: document.getElementById('stat-approved'),
    statRejected: document.getElementById('stat-rejected'),
    countAll: document.getElementById('count-all'),
    countPending: document.getElementById('count-pending'),
    countApproved: document.getElementById('count-approved'),
    countRejected: document.getElementById('count-rejected'),

    // Server Status
    statusDot: document.getElementById('status-dot'),
    statusText: document.getElementById('status-text'),

    // Modals
    fileViewerModal: document.getElementById('file-viewer-modal'),
    viewerTitle: document.getElementById('viewer-title'),
    viewerBody: document.getElementById('viewer-body'),
    closeViewer: document.getElementById('close-viewer'),

    rejectModal: document.getElementById('reject-modal'),
    rejectProjectName: document.getElementById('reject-project-name'),
    rejectReason: document.getElementById('reject-reason'),
    cancelReject: document.getElementById('cancel-reject'),
    closeReject: document.getElementById('close-reject'),
    confirmReject: document.getElementById('confirm-reject'),

    deleteModal: document.getElementById('delete-modal'),
    deleteProjectName: document.getElementById('delete-project-name'),
    cancelDelete: document.getElementById('cancel-delete'),
    closeDelete: document.getElementById('close-delete'),
    confirmDelete: document.getElementById('confirm-delete'),

    toastContainer: document.getElementById('toast-container'),
};

// ── API Functions ──

async function fetchProjects() {
    try {
        showLoading(true);
        const response = await fetch(`${API_BASE}/Proyectos`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        allProjects = await response.json();
        updateServerStatus(true);
        updateStats();
        renderProjects();
    } catch (error) {
        console.error('Error fetching projects:', error);
        updateServerStatus(false);
        showToast('Error al conectar con el servidor', 'error');
    } finally {
        showLoading(false);
    }
}

async function approveProject(id) {
    try {
        const response = await fetch(`${API_BASE}/Proyectos/${id}/aprobar`, {
            method: 'PATCH',
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        showToast('✅ Proyecto aprobado exitosamente', 'success');
        await fetchProjects();
    } catch (error) {
        console.error('Error approving project:', error);
        showToast('Error al aprobar el proyecto', 'error');
    }
}

async function rejectProject(id, motivo) {
    try {
        const response = await fetch(`${API_BASE}/Proyectos/${id}/rechazar`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ motivo }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        showToast('Proyecto rechazado', 'info');
        await fetchProjects();
    } catch (error) {
        console.error('Error rejecting project:', error);
        showToast('Error al rechazar el proyecto', 'error');
    }
}

async function deleteProject(id) {
    try {
        const response = await fetch(`${API_BASE}/Proyectos/${id}`, {
            method: 'DELETE',
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        showToast('🗑️ Proyecto eliminado permanentemente', 'info');
        await fetchProjects();
    } catch (error) {
        console.error('Error deleting project:', error);
        showToast('Error al eliminar el proyecto', 'error');
    }
}

// ── Rendering ──

function renderProjects() {
    const filtered = getFilteredProjects();

    if (filtered.length === 0) {
        elements.projectsGrid.innerHTML = '';
        elements.emptyState.style.display = 'block';
        return;
    }

    elements.emptyState.style.display = 'none';
    elements.projectsGrid.innerHTML = filtered
        .map((project, index) => renderProjectCard(project, index))
        .join('');
}

function renderProjectCard(project, index) {
    const estado = (project.estadoAprobacion || 'Activo').toLowerCase();
    const estadoLabel = project.estadoAprobacion || 'Activo';
    const initial = (project.nombre || 'P').charAt(0).toUpperCase();
    const fecha = project.fechaCreacion
        ? new Date(project.fechaCreacion).toLocaleDateString('es-MX', {
            day: 'numeric', month: 'short', year: 'numeric'
        })
        : 'Sin fecha';

    const hasVideo = project.videoUrl;
    const hasInforme = project.informeUrl;

    const isPending = estado === 'pendiente';

    let rejectionHtml = '';
    if (estado === 'rechazado' && project.motivoRechazo) {
        rejectionHtml = `
            <div class="card-rejection">
                <div class="rejection-label">Motivo de rechazo</div>
                <div class="rejection-text">${escapeHtml(project.motivoRechazo)}</div>
            </div>
        `;
    }

    return `
        <div class="project-card" style="animation-delay: ${index * 0.05}s">
            <div class="card-top">
                <div class="card-avatar">${initial}</div>
                <div class="card-info">
                    <div class="card-name">${escapeHtml(project.nombre || 'Sin nombre')}</div>
                    <div class="card-description">${escapeHtml(project.descripcion || 'Sin descripción')}</div>
                </div>
                <span class="card-status ${estado}">${estadoLabel}</span>
            </div>

            <div class="card-meta">
                <div class="meta-item">
                    <span class="meta-icon">📅</span>
                    <span>${fecha}</span>
                </div>
                <div class="meta-item">
                    <span class="meta-icon">📊</span>
                    <span>Estado: ${project.estado || 'N/A'}</span>
                </div>
                ${project.totalEvaluaciones > 0 ? `
                <div class="meta-item">
                    <span class="meta-icon">⭐</span>
                    <span>${project.totalEvaluaciones} evaluaciones</span>
                </div>` : ''}
            </div>

            ${(project.equipo && project.equipo.length > 0) ? `
            <div class="card-team">
                <span class="meta-icon">👥</span>
                <span class="team-label">Equipo:</span>
                <div class="team-chips">
                    ${project.equipo.map(m => `<span class="team-chip">${escapeHtml(m)}</span>`).join('')}
                </div>
            </div>
            ` : ''}

            ${(project.tecnologias && project.tecnologias.length > 0) ? `
            <div class="card-team">
                <span class="meta-icon">⚙️</span>
                <span class="team-label">Tecnologías:</span>
                <div class="team-chips">
                    ${project.tecnologias.map(t => `<span class="tech-chip">${escapeHtml(t)}</span>`).join('')}
                </div>
            </div>
            ` : ''}

            ${rejectionHtml}

            <div class="card-files">
                ${hasVideo ? (
                    project.videoUrl.includes('/download/') 
                    ? `<button class="file-btn" onclick="openFileViewer('${escapeAttr(project.videoUrl)}', 'video', '${escapeAttr(project.nombre)} — Video')">
                        <span class="file-btn-icon">🎬</span>
                        Ver Video
                    </button>`
                    : `<button class="file-btn" onclick="window.open('${escapeAttr(project.videoUrl)}', '_blank')">
                        <span class="file-btn-icon">🔗</span>
                        Ver Enlace Externo
                    </button>`
                ) : ''}
                ${hasInforme ? `
                    <button class="file-btn" onclick="openFileViewer('${escapeAttr(project.informeUrl)}', 'document', '${escapeAttr(project.nombre)} — Informe')">
                        <span class="file-btn-icon">📄</span>
                        Ver Informe
                    </button>
                ` : ''}
                ${!hasVideo && !hasInforme ? `
                    <span class="meta-item"><span class="meta-icon">📎</span> Sin archivos adjuntos</span>
                ` : ''}
            </div>

            <div class="card-actions">
                ${isPending ? `
                    <button class="btn btn-approve" onclick="handleApprove('${project.id}')">
                        ✅ Aprobar
                    </button>
                    <button class="btn btn-reject" onclick="handleReject('${project.id}', '${escapeAttr(project.nombre)}')">
                        ❌ Rechazar
                    </button>
                ` : estado === 'rechazado' ? `
                    <button class="btn btn-approve" onclick="handleApprove('${project.id}')">
                        ✅ Re-aprobar
                    </button>
                ` : `
                    <button class="btn btn-reject" onclick="handleReject('${project.id}', '${escapeAttr(project.nombre)}')">
                        ❌ Rechazar
                    </button>
                `}
                <button class="btn btn-delete" onclick="handleDelete('${project.id}', '${escapeAttr(project.nombre)}')" title="Eliminar">
                    🗑️
                </button>
            </div>
        </div>
    `;
}

// ── Filtering ──

function getFilteredProjects() {
    return allProjects
        .filter(p => {
            if (currentFilter === 'all') return true;
            // ✅ FIX: Normalizar ambos lados a lowercase para que el filtro del sidebar funcione
            const estado = (p.estadoAprobacion || 'Activo').toLowerCase();
            return estado === currentFilter.toLowerCase();
        })
        .filter(p => {
            if (!searchQuery) return true;
            const q = searchQuery.toLowerCase();
            return (
                (p.nombre || '').toLowerCase().includes(q) ||
                (p.descripcion || '').toLowerCase().includes(q)
            );
        });
}

function updateStats() {
    const total = allProjects.length;
    // ✅ FIX: Comparar en lowercase para evitar errores por mayúsculas/minúsculas
    const pending  = allProjects.filter(p => (p.estadoAprobacion || 'Activo').toLowerCase() === 'pendiente').length;
    const approved = allProjects.filter(p => (p.estadoAprobacion || 'Activo').toLowerCase() === 'activo').length;
    const rejected = allProjects.filter(p => (p.estadoAprobacion || 'Activo').toLowerCase() === 'rechazado').length;

    elements.statTotal.textContent = total;
    elements.statPending.textContent = pending;
    elements.statApproved.textContent = approved;
    elements.statRejected.textContent = rejected;

    elements.countAll.textContent = total;
    elements.countPending.textContent = pending;
    elements.countApproved.textContent = approved;
    elements.countRejected.textContent = rejected;

    // Actualizar timestamp de última actualización
    updateLastRefreshTime();
}

function updateLastRefreshTime() {
    const el = document.getElementById('last-refresh-time');
    if (el) {
        const now = new Date();
        el.textContent = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
}

// ── Action Handlers ──

function handleApprove(id) {
    approveProject(id);
}

function handleReject(id, nombre) {
    rejectingProjectId = id;
    elements.rejectProjectName.textContent = `📁 ${nombre}`;
    elements.rejectReason.value = '';
    openModal(elements.rejectModal);
}

function handleDelete(id, nombre) {
    deletingProjectId = id;
    elements.deleteProjectName.textContent = `📁 ${nombre}`;
    openModal(elements.deleteModal);
}

// ── File Viewer ──

function openFileViewer(url, type, title) {
    elements.viewerTitle.textContent = title;

    if (type === 'video') {
        elements.viewerBody.innerHTML = `
            <video controls autoplay style="width: 100%; max-height: 70vh;">
                <source src="${escapeAttr(url)}" type="video/mp4">
                Tu navegador no soporta la reproducción de video.
            </video>
        `;
    } else {
        // PDF / document — show inline with iframe
        elements.viewerBody.innerHTML = `
            <iframe src="${escapeAttr(url)}" style="width: 100%; height: 70vh; border: none;"></iframe>
        `;
    }

    openModal(elements.fileViewerModal);
}

// ── Modal Helpers ──

function openModal(modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
    // Clean up viewer content to stop video playback
    if (modal === elements.fileViewerModal) {
        elements.viewerBody.innerHTML = '';
    }
}

// ── UI Helpers ──

function showLoading(show) {
    elements.loadingState.style.display = show ? 'block' : 'none';
    if (show) {
        elements.projectsGrid.innerHTML = '';
        elements.emptyState.style.display = 'none';
    }
}

function updateServerStatus(connected) {
    if (connected) {
        elements.statusDot.classList.add('connected');
        elements.statusText.textContent = 'Servidor conectado';
    } else {
        elements.statusDot.classList.remove('connected');
        elements.statusText.textContent = 'Sin conexión';
    }
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function escapeAttr(str) {
    if (!str) return '';
    return str.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ── Event Listeners ──

// Navigation filters
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        currentFilter = item.dataset.filter;

        const titles = {
            'all': 'Todos los Proyectos',
            'Pendiente': 'Proyectos Pendientes',
            'Activo': 'Proyectos Aprobados',
            'Rechazado': 'Proyectos Rechazados',
        };
        elements.sectionTitle.textContent = titles[currentFilter] || 'Proyectos';

        renderProjects();

        // Close sidebar on mobile
        elements.sidebar.classList.remove('open');
    });
});

// Search
elements.searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderProjects();
});

// Refresh
elements.refreshBtn.addEventListener('click', () => {
    elements.refreshBtn.classList.add('spinning');
    fetchProjects().finally(() => {
        setTimeout(() => elements.refreshBtn.classList.remove('spinning'), 600);
    });
});

// Menu toggle (mobile)
elements.menuToggle.addEventListener('click', () => {
    elements.sidebar.classList.toggle('open');
});

// Close modals
elements.closeViewer.addEventListener('click', () => closeModal(elements.fileViewerModal));
elements.closeReject.addEventListener('click', () => closeModal(elements.rejectModal));
elements.cancelReject.addEventListener('click', () => closeModal(elements.rejectModal));
elements.closeDelete.addEventListener('click', () => closeModal(elements.deleteModal));
elements.cancelDelete.addEventListener('click', () => closeModal(elements.deleteModal));

// Confirm reject
elements.confirmReject.addEventListener('click', () => {
    if (rejectingProjectId) {
        const motivo = elements.rejectReason.value.trim() || 'Sin motivo especificado';
        rejectProject(rejectingProjectId, motivo);
        closeModal(elements.rejectModal);
        rejectingProjectId = null;
    }
});

// Confirm delete
elements.confirmDelete.addEventListener('click', () => {
    if (deletingProjectId) {
        deleteProject(deletingProjectId);
        closeModal(elements.deleteModal);
        deletingProjectId = null;
    }
});

// Close modals on overlay click
[elements.fileViewerModal, elements.rejectModal, elements.deleteModal].forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
    });
});

// Keyboard shortcut: Escape to close modals
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        [elements.fileViewerModal, elements.rejectModal, elements.deleteModal].forEach(closeModal);
    }
});

// ── Initialize ──
fetchProjects();

// ── Auto-Refresh cada 30 segundos ──
autoRefreshTimer = setInterval(() => {
    // Refrescar silenciosamente sin animación del botón
    fetchProjects();
}, AUTO_REFRESH_INTERVAL_MS);
