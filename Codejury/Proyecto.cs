using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace CodeJury
{
    [BsonIgnoreExtraElements]
    public class Proyecto
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string? Id { get; set; }
        
        public string? Nombre { get; set; }
        public string? Descripcion { get; set; }
        
        [BsonRepresentation(BsonType.ObjectId)]
        public string? AutorId { get; set; } // Referencia al Evaluado
        
        // --- CONTROL DE VERSIONES Y ESTADO ---
        public string VersionActual { get; set; } = "1.0";
        public string? Estado { get; set; } // "En Desarrollo", "Finalizado"

        // --- APROBACIÓN DEL PROYECTO ---
        // Valores: "Pendiente", "Activo", "Rechazado"
        // Proyectos nuevos se crean como "Pendiente", existentes sin campo = "Activo"
        public string? EstadoAprobacion { get; set; } = "Pendiente";
        public string? MotivoRechazo { get; set; }

        // --- EVIDENCIAS CENTRALIZADAS (El dueño las sube aquí) ---
        // IDs de archivos en GridFS
        [BsonRepresentation(BsonType.ObjectId)]
        public List<string> EvidenciasVideoIds { get; set; } = new List<string>();
        
        [BsonRepresentation(BsonType.ObjectId)]
        public List<string> EvidenciasInformeIds { get; set; } = new List<string>();
        
        [BsonRepresentation(BsonType.ObjectId)]
        public List<string> EvidenciasLogoIds { get; set; } = new List<string>();
        
        [BsonRepresentation(BsonType.ObjectId)]
        public List<string> EvidenciasVideoPreviewIds { get; set; } = new List<string>();

        public string? VideoUrlOriginal { get; set; }
        public string? VideoPreviewUrlOriginal { get; set; }
        public string? InformeUrlOriginal { get; set; }
        public string? LogoUrlOriginal { get; set; }
        
        public string? RepositorioUrl { get; set; }
        public string? Categoria { get; set; }
        public List<string> Equipo { get; set; } = new List<string>();
        public List<string> Tecnologias { get; set; } = new List<string>();

        // --- OPTIMIZACIÓN RADAR CHART (Pre-cálculos) ---
        // Se actualizan cada vez que llega una nueva evaluación
        public double PromedioCalidadCodigo { get; set; } = 0;
        public double PromedioFuncionalidad { get; set; } = 0;
        public double PromedioUxUi { get; set; } = 0;
        public int TotalEvaluaciones { get; set; } = 0;

        public DateTime FechaCreacion { get; set; } = DateTime.UtcNow;
    }
}

