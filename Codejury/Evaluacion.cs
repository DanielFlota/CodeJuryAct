using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace CodeJury
{
    public class Evaluacion
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string? Id { get; set; }
        
        public string? ProyectoNombre { get; set; } // Opcional, snapshot del nombre

        // --- RELACIONES ---
        [BsonRepresentation(BsonType.ObjectId)]
        public string? ProyectoId { get; set; } // Vinculación principal

        [BsonRepresentation(BsonType.ObjectId)]
        public string? EvaluadorId { get; set; }

        [BsonRepresentation(BsonType.ObjectId)]
        public string? EvaluadoId { get; set; } // Redundante si está en Proyecto, pero útil

        // --- CRITERIOS DE EVALUACIÓN DETALLADOS ---
        public CriterioEvaluacion? CalidadCodigo { get; set; } = new CriterioEvaluacion();
        public CriterioEvaluacion? Funcionalidad { get; set; } = new CriterioEvaluacion();
        public CriterioEvaluacion? UxUi { get; set; } = new CriterioEvaluacion();
        
        // --- AUDITORÍA E INTEGRIDAD ---
        public double TiempoInspeccionSegundos { get; set; } // Para detectar spam/evaluaciones rápidas
        public string? VersionProyectoEvaluada { get; set; } // Para saber qué versión vio el juez

        // --- ESTADO ---
        public bool Finalizado { get; set; } = false; 
        public DateTime Fecha { get; set; } = DateTime.UtcNow;
    }
}
